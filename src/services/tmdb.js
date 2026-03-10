/**
 * TMDB data service.
 *
 * Priority order for every lookup:
 *   1. Pre-populated local JSON files (public/data/*.json) — instant, no network
 *   2. In-memory session cache — for movies already fetched this session
 *   3. Live TMDB API call — fallback for movies not in the pre-populated catalog
 *
 * Run `npm run populate` and `npm run populate:catalog` to expand JSON coverage.
 */

// ── Pre-populated data (loaded once at startup) ───────────────────────────────

let postersMap = {}
let castMap    = {}
let peopleMap  = {}

let _loadPromise = null

function ensureDataLoaded() {
  if (!_loadPromise) {
    _loadPromise = Promise.all([
      fetch('/data/posters.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
      fetch('/data/cast.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
      fetch('/data/people.json').then(r => r.ok ? r.json() : {}).catch(() => ({}))
    ]).then(([posters, cast, people]) => {
      postersMap = posters
      castMap    = cast
      peopleMap  = people
    }).catch(() => {
      console.warn('Could not load local TMDB data files. Run `npm run populate`.')
    })
  }
  return _loadPromise
}

// ── Live TMDB fallback (for movies not in pre-populated JSON) ─────────────────

const TMDB_BASE    = 'https://api.themoviedb.org/3'
const TMDB_IMG     = 'https://image.tmdb.org/t/p/w500'
const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY

// Per-session caches so we don't hit the API twice for the same movie
const _sessionPosters = new Map()
const _sessionCast    = new Map()
const _sessionPeople  = new Map()

// Simple request queue — cap concurrent TMDB calls to avoid 429s
const MAX_CONCURRENT = 6
let _active = 0
const _queue = []

function _drainQueue() {
  while (_queue.length > 0 && _active < MAX_CONCURRENT) {
    const { fn, resolve, reject } = _queue.shift()
    _active++
    fn().then(resolve).catch(reject).finally(() => { _active--; _drainQueue() })
  }
}

function _queuedFetch(url) {
  return new Promise((resolve, reject) => {
    _queue.push({ fn: () => fetch(url), resolve, reject })
    _drainQueue()
  })
}

async function _tmdbGet(endpoint) {
  if (!TMDB_API_KEY) return null
  try {
    const sep = endpoint.includes('?') ? '&' : '?'
    const res = await _queuedFetch(`${TMDB_BASE}${endpoint}${sep}api_key=${TMDB_API_KEY}`)
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

async function _findTmdbRef(imdbId) {
  const data = await _tmdbGet(`/find/${imdbId}?external_source=imdb_id`)
  if (data?.movie_results?.length) return { id: data.movie_results[0].id, type: 'movie' }
  if (data?.tv_results?.length)    return { id: data.tv_results[0].id,    type: 'tv'    }
  return null
}

async function _fetchPosterUrl(imdbId) {
  const ref = await _findTmdbRef(imdbId)
  if (!ref) return null
  const ep   = ref.type === 'tv' ? `/tv/${ref.id}/images` : `/movie/${ref.id}/images`
  const data = await _tmdbGet(ep)
  const img  = data?.posters?.[0] || data?.backdrops?.[0]
  if (!img) return null
  return `${TMDB_IMG}${img.file_path}`
}

async function _fetchCast(imdbId) {
  const ref = await _findTmdbRef(imdbId)
  if (!ref) return []
  const ep   = ref.type === 'tv'
    ? `/tv/${ref.id}/aggregate_credits?language=en-US`
    : `/movie/${ref.id}/credits?language=en-US`
  const data = await _tmdbGet(ep)
  return (data?.cast || [])
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, 5)
    .map(m => ({
      name:      m.name,
      character: m.character || m.roles?.[0]?.character || '',
      tmdbId:    m.id,
      imagePath: m.profile_path ? `${TMDB_IMG}${m.profile_path}` : null
    }))
}

async function _fetchPersonImage(name) {
  const data = await _tmdbGet(`/search/person?query=${encodeURIComponent(name)}`)
  const person = data?.results?.[0]
  if (!person) return null
  const imgs = await _tmdbGet(`/person/${person.id}/images`)
  const profile = imgs?.profiles?.[0]
  return profile ? `${TMDB_IMG}${profile.file_path}` : null
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function getCachedPoster(imdbId) {
  if (!imdbId) return null
  await ensureDataLoaded()

  if (postersMap[imdbId]) return postersMap[imdbId]
  if (_sessionPosters.has(imdbId)) return _sessionPosters.get(imdbId)

  const url = await _fetchPosterUrl(imdbId)
  _sessionPosters.set(imdbId, url)
  return url
}

export async function getCastForMovie(imdbId) {
  if (!imdbId) return []
  await ensureDataLoaded()

  if (castMap[imdbId]) return castMap[imdbId]
  if (_sessionCast.has(imdbId)) return _sessionCast.get(imdbId)

  const cast = await _fetchCast(imdbId)
  _sessionCast.set(imdbId, cast)
  return cast
}

export async function getCachedDirectorImage(name) {
  if (!name) return null
  await ensureDataLoaded()

  if (peopleMap[name]) return peopleMap[name]
  if (_sessionPeople.has(name)) return _sessionPeople.get(name)

  const url = await _fetchPersonImage(name)
  _sessionPeople.set(name, url)
  return url
}

export async function getCachedPersonImage(name) {
  return getCachedDirectorImage(name)
}
