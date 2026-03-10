#!/usr/bin/env node
/**
 * prePopulate.js
 *
 * Run this ONCE before deploying (or after updating your CSV) to pre-fetch all
 * TMDB data, upload images to Supabase Storage, and write local JSON mapping files.
 *
 * Usage:
 *   node scripts/prePopulate.js
 *
 * Requires in .env:
 *   TMDB_API_KEY       — TMDB v3 API key
 *   SUPABASE_URL       — https://your-project.supabase.co
 *   SUPABASE_SERVICE_KEY — service_role key (full storage access)
 *
 * Output (written to public/data/):
 *   posters.json  — { imdbId: "https://...supabase.co/.../posters/imdbId.jpg" }
 *   cast.json     — { imdbId: [{ name, character, tmdbId, imagePath }] }
 *   people.json   — { "Person Name": "https://...supabase.co/.../people/tmdbId.jpg" }
 *
 * The script is fully resumable — existing Supabase URLs in the JSON files are
 * skipped, so you can stop and restart safely.
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import Papa from 'papaparse'
import dotenv from 'dotenv'
import fetch from 'node-fetch'
import { createClient } from '@supabase/supabase-js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

dotenv.config({ path: path.join(ROOT, '.env') })

// ── Validate env ──────────────────────────────────────────────────────────────

const API_KEY         = process.env.TMDB_API_KEY
const SUPABASE_URL    = process.env.SUPABASE_URL
const SUPABASE_KEY    = process.env.SUPABASE_SERVICE_KEY

const missing = [
  !API_KEY      && 'TMDB_API_KEY',
  !SUPABASE_URL && 'SUPABASE_URL',
  !SUPABASE_KEY && 'SUPABASE_SERVICE_KEY'
].filter(Boolean)

if (missing.length) {
  console.error(`\nERROR: Missing env vars: ${missing.join(', ')}`)
  console.error('Add them to your .env file and try again.\n')
  process.exit(1)
}

// ── Config ────────────────────────────────────────────────────────────────────

const TMDB_BASE   = 'https://api.themoviedb.org/3'
const IMG_BASE    = 'https://image.tmdb.org/t/p/w500'
const BUCKET      = 'movie-data'
const DATA_DIR    = path.join(ROOT, 'public/data')

// ~3 requests/sec — comfortably under TMDB's 40/10s limit
const API_DELAY_MS = 350

fs.mkdirSync(DATA_DIR, { recursive: true })

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

// ── Helpers ───────────────────────────────────────────────────────────────────

const delay = ms => new Promise(r => setTimeout(r, ms))

function isLocalPath(url) {
  return url && url.startsWith('/')
}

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

/**
 * Fetch image from TMDB and upload to Supabase Storage.
 * Returns the public URL, or null on failure.
 * Skips upload if the file already exists in the bucket.
 */
async function uploadImage(tmdbPath, storagePath) {
  if (!tmdbPath) return null

  // Check if already uploaded
  const { data: existing } = await supabase.storage
    .from(BUCKET)
    .list(path.dirname(storagePath), {
      search: path.basename(storagePath)
    })

  if (existing?.length) {
    const { data: { publicUrl } } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(storagePath)
    return publicUrl
  }

  // Fetch image bytes from TMDB
  let imageBuffer
  try {
    const res = await fetch(`${IMG_BASE}${tmdbPath}`)
    if (!res.ok) return null
    const arrayBuffer = await res.arrayBuffer()
    imageBuffer = Buffer.from(arrayBuffer)
  } catch {
    return null
  }

  // Upload to Supabase
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, imageBuffer, {
      contentType: 'image/jpeg',
      upsert: false
    })

  if (error && error.statusCode !== '409') {
    // 409 = already exists (race condition), that's fine
    console.warn(`  ⚠ Upload failed for ${storagePath}: ${error.message}`)
    return null
  }

  const { data: { publicUrl } } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(storagePath)

  return publicUrl
}

// ── TMDB API wrappers ─────────────────────────────────────────────────────────

async function findTmdbRef(imdbId) {
  const data = await tmdbGet(`/find/${imdbId}?external_source=imdb_id`)
  await delay(API_DELAY_MS)
  if (!data) return null
  if (data.movie_results?.length) return { id: data.movie_results[0].id, type: 'movie' }
  if (data.tv_results?.length)    return { id: data.tv_results[0].id,    type: 'tv'    }
  return null
}

async function fetchPosterPath(tmdbRef) {
  const ep = tmdbRef.type === 'tv'
    ? `/tv/${tmdbRef.id}/images`
    : `/movie/${tmdbRef.id}/images`
  const data = await tmdbGet(ep)
  await delay(API_DELAY_MS)
  if (!data) return null
  return data.posters?.[0]?.file_path || data.backdrops?.[0]?.file_path || null
}

async function fetchCast(tmdbRef) {
  const ep = tmdbRef.type === 'tv'
    ? `/tv/${tmdbRef.id}/aggregate_credits?language=en-US`
    : `/movie/${tmdbRef.id}/credits?language=en-US`
  const data = await tmdbGet(ep)
  await delay(API_DELAY_MS)
  if (!data) return []
  return (data.cast || [])
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, 5)
    .map(m => ({
      name:        m.name,
      character:   m.character || m.roles?.[0]?.character || '',
      tmdbId:      m.id,
      profilePath: m.profile_path || null
    }))
}

async function fetchPersonId(name) {
  const data = await tmdbGet(`/search/person?query=${encodeURIComponent(name)}`)
  await delay(API_DELAY_MS)
  return data?.results?.[0]?.id || null
}

async function fetchPersonProfilePath(personId) {
  const data = await tmdbGet(`/person/${personId}/images`)
  await delay(API_DELAY_MS)
  return data?.profiles?.[0]?.file_path || null
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const csvText = fs.readFileSync(path.join(ROOT, 'movie_ratings.csv'), 'utf-8')
  const { data: rows } = Papa.parse(csvText, { header: true, skipEmptyLines: true })
  const movies = rows.filter(r => r.Const)

  console.log(`\n📽  Found ${movies.length} movies in CSV`)
  console.log(`☁  Uploading to Supabase bucket: "${BUCKET}"`)
  console.log('Loading any existing progress...\n')

  // Load existing data — skip entries that already have Supabase URLs
  const rawPosters = loadJson('posters.json') || {}
  const rawCast    = loadJson('cast.json')    || {}
  const rawPeople  = loadJson('people.json')  || {}

  // Filter out any stale local paths from a previous local run
  const postersMap = Object.fromEntries(Object.entries(rawPosters).filter(([, v]) => !isLocalPath(v)))
  const castMap    = Object.fromEntries(Object.entries(rawCast).filter(([, v]) => Array.isArray(v)))
  const peopleMap  = Object.fromEntries(Object.entries(rawPeople).filter(([, v]) => !isLocalPath(v)))

  const stalePosters = Object.keys(rawPosters).length - Object.keys(postersMap).length
  const stalePeople  = Object.keys(rawPeople).length  - Object.keys(peopleMap).length
  if (stalePosters + stalePeople > 0) {
    console.log(`⚠  Discarded ${stalePosters + stalePeople} stale local-path entries — will re-upload to Supabase\n`)
  }

  const saveProgress = () => {
    saveJson('posters.json', postersMap)
    saveJson('cast.json',    castMap)
    saveJson('people.json',  peopleMap)
  }

  // Unique directors
  const allDirectors = new Set()
  movies.forEach(m => {
    if (m.Directors) {
      m.Directors.split(',').map(d => d.trim()).filter(Boolean).forEach(d => allDirectors.add(d))
    }
  })

  // ── Phase 1: Movies (posters + cast) ───────────────────────────────────────
  console.log('── Phase 1: Movies ──────────────────────────────────────────')
  let moviesDone = 0

  for (let i = 0; i < movies.length; i++) {
    const movie  = movies[i]
    const imdbId = movie.Const

    if (postersMap[imdbId] && castMap[imdbId]) {
      moviesDone++
      continue
    }

    console.log(`[${i + 1}/${movies.length}] ${movie.Title} (${imdbId})`)

    const tmdbRef = await findTmdbRef(imdbId)
    if (!tmdbRef) {
      console.warn('  ↳ not found on TMDB, skipping')
      castMap[imdbId] = castMap[imdbId] || []
      continue
    }

    // — Poster —
    if (!postersMap[imdbId]) {
      const posterPath = await fetchPosterPath(tmdbRef)
      if (posterPath) {
        const url = await uploadImage(posterPath, `posters/${imdbId}.jpg`)
        if (url) {
          postersMap[imdbId] = url
          console.log('  ↳ poster ✓')
        }
      } else {
        console.warn('  ↳ no poster available')
      }
    }

    // — Cast —
    if (!castMap[imdbId]) {
      const rawCastList = await fetchCast(tmdbRef)
      const castWithImages = []

      for (const member of rawCastList) {
        let imagePath = peopleMap[member.name] || null

        if (!imagePath && member.profilePath) {
          const url = await uploadImage(member.profilePath, `people/${member.tmdbId}.jpg`)
          if (url) {
            imagePath = url
            peopleMap[member.name] = url
          }
        }

        castWithImages.push({
          name:      member.name,
          character: member.character,
          tmdbId:    member.tmdbId,
          imagePath
        })
      }

      castMap[imdbId] = castWithImages
      console.log(`  ↳ cast: ${rawCastList.length} members`)
    }

    moviesDone++

    if (moviesDone % 10 === 0) {
      saveProgress()
      console.log(`  (progress saved — ${moviesDone}/${movies.length} movies done)`)
    }
  }

  saveProgress()
  console.log(`\n✓ Phase 1 complete: ${moviesDone} movies processed\n`)

  // ── Phase 2: Directors ────────────────────────────────────────────────────
  console.log('── Phase 2: Directors ───────────────────────────────────────')
  const directorList = Array.from(allDirectors)
  let dirsDone = 0

  for (let i = 0; i < directorList.length; i++) {
    const name = directorList[i]

    if (peopleMap[name]) {
      dirsDone++
      continue
    }

    console.log(`[${i + 1}/${directorList.length}] ${name}`)

    const personId = await fetchPersonId(name)
    if (!personId) {
      console.warn('  ↳ not found on TMDB')
      peopleMap[name] = null
      continue
    }

    const profilePath = await fetchPersonProfilePath(personId)
    if (!profilePath) {
      console.warn('  ↳ no photo available')
      peopleMap[name] = null
      continue
    }

    const url = await uploadImage(profilePath, `people/${personId}.jpg`)
    if (url) {
      peopleMap[name] = url
      console.log('  ↳ photo ✓')
    }

    dirsDone++

    if (dirsDone % 10 === 0) {
      saveProgress()
    }
  }

  saveProgress()
  console.log(`\n✓ Phase 2 complete: ${dirsDone} directors processed`)

  // ── Summary ───────────────────────────────────────────────────────────────
  const posterCount = Object.values(postersMap).filter(Boolean).length
  const castCount   = Object.values(castMap).filter(v => v?.length).length
  const peopleCount = Object.values(peopleMap).filter(Boolean).length

  console.log('\n─────────────────────────────────────────────────────────────')
  console.log('✅ All done!')
  console.log(`   Posters uploaded:    ${posterCount} / ${movies.length}`)
  console.log(`   Cast entries saved:  ${castCount} / ${movies.length}`)
  console.log(`   People uploaded:     ${peopleCount}`)
  console.log('\n   JSON files written to public/data/')
  console.log(`   Images stored in Supabase bucket: "${BUCKET}"`)
  console.log('─────────────────────────────────────────────────────────────\n')
}

main().catch(err => {
  console.error('\nFatal error:', err)
  process.exit(1)
})
