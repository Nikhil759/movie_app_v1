/**
 * Quick diagnostic — run with: node scripts/testTmdb.js
 */

import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import fetch from 'node-fetch'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

dotenv.config({ path: path.join(ROOT, '.env') })

const API_KEY = process.env.TMDB_API_KEY

console.log('\n── Key check ────────────────────────────────────────────────')
if (!API_KEY) {
  console.error('❌ TMDB_API_KEY not found in .env')
  process.exit(1)
}
console.log(`✅ API key found: ${API_KEY}`)

// Test with The Dark Knight (tt0468569)
const TEST_IMDB_ID = 'tt0468569'
console.log(`\n── API call test (IMDb ID: ${TEST_IMDB_ID}) ──────────────────`)

const url = `https://api.themoviedb.org/3/find/${TEST_IMDB_ID}?external_source=imdb_id&api_key=${API_KEY}`
console.log(`Calling: https://api.themoviedb.org/3/find/${TEST_IMDB_ID}?external_source=imdb_id&api_key=<hidden>`)

const res = await fetch(url)
console.log(`HTTP status: ${res.status} ${res.statusText}`)

const data = await res.json()

if (data.movie_results?.length) {
  console.log(`\n✅ Success! Found: "${data.movie_results[0].title}" (TMDB ID: ${data.movie_results[0].id})`)
} else if (data.status_message) {
  console.error(`\n❌ TMDB error: ${data.status_message}`)
  console.log('Full response:', JSON.stringify(data, null, 2))
} else {
  console.log('Response:', JSON.stringify(data, null, 2))
}
