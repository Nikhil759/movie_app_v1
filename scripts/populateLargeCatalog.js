#!/usr/bin/env node
/**
 * populateLargeCatalog.js
 *
 * One-time script that builds a broad poster catalog covering the top ~5,000
 * most-voted movies on IMDb. Run this separately from prePopulate.js.
 *
 * Usage:
 *   node scripts/populateLargeCatalog.js
 *
 * Data sources:
 *   - IMDb Non-Commercial Datasets (https://developer.imdb.com/non-commercial-datasets/)
 *     title.ratings.tsv.gz  → vote counts per title
 *     title.basics.tsv.gz   → title type (movie vs tv, etc.)
 *   - TMDB API              → poster images
 *   - Supabase Storage      → image hosting
 *
 * Merges results into the existing public/data/posters.json so both your
 * personal list (from prePopulate.js) and the broad catalog coexist.
 *
 * Requires in .env:
 *   TMDB_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_KEY
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { gunzipSync, createGunzip } from 'zlib'
import { Readable } from 'stream'
import { createInterface } from 'readline'
import dotenv from 'dotenv'
import fetch from 'node-fetch'
import { createClient } from '@supabase/supabase-js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

dotenv.config({ path: path.join(ROOT, '.env') })

// ── Validate env ──────────────────────────────────────────────────────────────

const API_KEY      = process.env.TMDB_API_KEY
const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY

const missing = [
  !API_KEY      && 'TMDB_API_KEY',
  !SUPABASE_URL && 'SUPABASE_URL',
  !SUPABASE_KEY && 'SUPABASE_SERVICE_KEY'
].filter(Boolean)

if (missing.length) {
  console.error(`\nERROR: Missing env vars: ${missing.join(', ')}\n`)
  process.exit(1)
}

// ── Config ────────────────────────────────────────────────────────────────────

const TMDB_BASE  = 'https://api.themoviedb.org/3'
const IMG_BASE   = 'https://image.tmdb.org/t/p/w500'
const BUCKET     = 'movie-data'
const DATA_DIR   = path.join(ROOT, 'public/data')
const TARGET_COUNT  = 5000
const MIN_VOTES     = 80000   // tuned to get ~5-6k movies

// IMDb Non-Commercial Datasets — see: https://developer.imdb.com/non-commercial-datasets/
const IMDB_RATINGS_URL = 'https://datasets.imdbws.com/title.ratings.tsv.gz'
const IMDB_BASICS_URL  = 'https://datasets.imdbws.com/title.basics.tsv.gz'

const API_DELAY_MS = 350

fs.mkdirSync(DATA_DIR, { recursive: true })

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

// ── Helpers ───────────────────────────────────────────────────────────────────

const delay = ms => new Promise(r => setTimeout(r, ms))

function loadJson(filename) {
  const p = path.join(DATA_DIR, filename)
  if (fs.existsSync(p)) {
    try { return JSON.parse(fs.readFileSync(p, 'utf-8')) } catch { return null }
  }
  return null
}

function saveJson(filename, data) {
  fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(data, null, 2))
}

async function downloadBuffer(url, label) {
  console.log(`  Downloading ${label}...`)
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(
      `Failed to download ${label}: HTTP ${res.status}\n` +
      `URL: ${url}\n` +
      `Check https://developer.imdb.com/non-commercial-datasets/ for correct URLs.`
    )
  }
  return Buffer.from(await res.arrayBuffer())
}

// For small files: decompress fully into a string (ratings file ~30MB decompressed)
function decompressToString(buffer, label) {
  console.log(`  Decompressing ${label}...`)
  return gunzipSync(buffer).toString('utf-8')
}

// For large files: stream lines without loading everything into memory
function streamLines(buffer, label) {
  console.log(`  Streaming ${label} line by line...`)
  const gunzip   = createGunzip()
  const readable = Readable.from(buffer)
  return createInterface({ input: readable.pipe(gunzip), crlfDelay: Infinity })
}

async function tmdbGet(endpoint, retries = 3) {
  const sep = endpoint.includes('?') ? '&' : '?'
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${TMDB_BASE}${endpoint}${sep}api_key=${API_KEY}`)
      if (res.status === 429) {
        const wait = 10000 * attempt
        console.warn(`  ⚠ Rate limited — waiting ${wait / 1000}s...`)
        await delay(wait)
        continue
      }
      if (!res.ok) return null
      return res.json()
    } catch {
      if (attempt === retries) return null
      await delay(1000 * attempt)
    }
  }
  return null
}

async function uploadImage(tmdbPath, storagePath) {
  if (!tmdbPath) return null

  // Check if already uploaded
  const { data: existing } = await supabase.storage
    .from(BUCKET)
    .list(path.dirname(storagePath), { search: path.basename(storagePath) })

  if (existing?.length) {
    const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
    return publicUrl
  }

  let imageBuffer
  try {
    const res = await fetch(`${IMG_BASE}${tmdbPath}`)
    if (!res.ok) return null
    imageBuffer = Buffer.from(await res.arrayBuffer())
  } catch {
    return null
  }

  const { error } = await supabase.storage.from(BUCKET).upload(storagePath, imageBuffer, {
    contentType: 'image/jpeg',
    upsert: false
  })

  if (error && error.statusCode !== '409') {
    console.warn(`  ⚠ Upload failed for ${storagePath}: ${error.message}`)
    return null
  }

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
  return publicUrl
}

// ── Step 1: Get top movies from IMDb datasets ─────────────────────────────────

async function getTopImdbMovieIds() {
  console.log('\n── Step 1: Downloading IMDb datasets ────────────────────────')

  // Ratings file is small (~30MB decompressed) — load fully
  const ratingsBuffer = await downloadBuffer(IMDB_RATINGS_URL, 'title.ratings.tsv.gz')
  const ratingsText   = decompressToString(ratingsBuffer, 'title.ratings.tsv.gz')
  const ratingsLines  = ratingsText.split('\n')

  const highVoteIds = new Map() // imdbId → numVotes
  for (let i = 1; i < ratingsLines.length; i++) {
    const [tconst, , numVotes] = ratingsLines[i].split('\t')
    if (tconst && parseInt(numVotes) >= MIN_VOTES) {
      highVoteIds.set(tconst, parseInt(numVotes))
    }
  }
  console.log(`  Found ${highVoteIds.size} titles with ≥${MIN_VOTES.toLocaleString()} votes`)

  // Basics file is huge (~700MB decompressed) — stream line by line
  const basicsBuffer = await downloadBuffer(IMDB_BASICS_URL, 'title.basics.tsv.gz')
  const rl = streamLines(basicsBuffer, 'title.basics.tsv.gz')

  const movies = []
  let firstLine = true
  for await (const line of rl) {
    if (firstLine) { firstLine = false; continue } // skip header row
    const parts     = line.split('\t')
    const tconst    = parts[0]
    const titleType = parts[1]
    if (titleType === 'movie' && highVoteIds.has(tconst)) {
      movies.push({ imdbId: tconst, numVotes: highVoteIds.get(tconst) })
    }
  }

  // Sort by vote count descending, take top TARGET_COUNT
  movies.sort((a, b) => b.numVotes - a.numVotes)
  const topMovies = movies.slice(0, TARGET_COUNT)

  console.log(`  ${movies.length} qualifying movies found, taking top ${topMovies.length}`)
  if (topMovies.length > 0) {
    console.log(`  Vote range: ${topMovies[topMovies.length - 1].numVotes.toLocaleString()} – ${topMovies[0].numVotes.toLocaleString()}`)
  }

  return topMovies.map(m => m.imdbId)
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n🎬 Large Catalog Populate — targeting top ${TARGET_COUNT} movies\n`)

  const movieIds = await getTopImdbMovieIds()

  // Load existing posters to skip already-done entries
  const postersMap = loadJson('posters.json') || {}

  const alreadyDone = movieIds.filter(id => postersMap[id] && postersMap[id].startsWith('https')).length
  const toDo = movieIds.filter(id => !postersMap[id] || !postersMap[id].startsWith('https'))

  console.log(`\n── Step 2: Fetching posters ──────────────────────────────────`)
  console.log(`  ${alreadyDone} already in posters.json, ${toDo.length} to process\n`)

  let done = 0
  let skipped = 0
  let failed = 0

  for (let i = 0; i < toDo.length; i++) {
    const imdbId = toDo[i]

    process.stdout.write(`\r  [${i + 1}/${toDo.length}] ${imdbId}  `)

    // Find TMDB ID
    const findData = await tmdbGet(`/find/${imdbId}?external_source=imdb_id`)
    await delay(API_DELAY_MS)

    if (!findData?.movie_results?.length) {
      skipped++
      continue
    }

    const tmdbId = findData.movie_results[0].id

    // Get poster path
    const imagesData = await tmdbGet(`/movie/${tmdbId}/images`)
    await delay(API_DELAY_MS)

    const posterPath = imagesData?.posters?.[0]?.file_path || imagesData?.backdrops?.[0]?.file_path
    if (!posterPath) {
      skipped++
      continue
    }

    // Upload to Supabase
    const url = await uploadImage(posterPath, `posters/${imdbId}.jpg`)
    if (url) {
      postersMap[imdbId] = url
      done++
    } else {
      failed++
    }

    // Save progress every 25 movies
    if ((i + 1) % 25 === 0) {
      saveJson('posters.json', postersMap)
      process.stdout.write(`\n  (progress saved — ${done} uploaded so far)\n`)
    }
  }

  saveJson('posters.json', postersMap)

  const totalInJson = Object.values(postersMap).filter(Boolean).length
  console.log(`\n\n─────────────────────────────────────────────────────────────`)
  console.log('✅ Done!')
  console.log(`   New posters uploaded:   ${done}`)
  console.log(`   Skipped (no TMDB data): ${skipped}`)
  console.log(`   Failed uploads:         ${failed}`)
  console.log(`   Total in posters.json:  ${totalInJson}`)
  console.log('─────────────────────────────────────────────────────────────\n')
}

main().catch(err => {
  console.error('\nFatal error:', err.message)
  process.exit(1)
})
