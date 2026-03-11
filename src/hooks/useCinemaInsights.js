import { useState, useEffect } from 'react'
import { getProfile, saveTasteSummary } from '../services/userProfile'

const CACHE_VERSION = 3 // bump when insight logic changes to force regeneration

function readCache(raw) {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed.v === CACHE_VERSION && Array.isArray(parsed.insights)) {
      return parsed.insights
    }
  } catch { /* old text format or malformed — ignore */ }
  return null
}

/**
 * Manages the Cinema Insights lifecycle:
 *  • initialInsights — pre-loaded from a public profile (no API call)
 *  • userId present  — checks Supabase cache first, falls back to /api/insights
 *  • guest           — always generates, never caches
 *
 * Re-runs when `movies` reference changes (new CSV uploaded),
 * because updateMovies() already clears taste_summary in Supabase.
 */
export function useCinemaInsights({ movies, userId, initialInsights = null }) {
  const [insights, setInsights] = useState(initialInsights ?? [])
  const [loading,  setLoading]  = useState(false)

  useEffect(() => {
    if (initialInsights?.length) {
      setInsights(initialInsights)
      return
    }

    if (!movies?.length) return

    let cancelled = false

    const run = async () => {
      setLoading(true)
      setInsights([])

      // ── 1. Check Supabase cache ─────────────────────────────────────────
      if (userId) {
        try {
          const profile = await getProfile(userId)
          if (cancelled) return
          const cached = readCache(profile?.taste_summary)
          if (cached) {
            setInsights(cached)
            setLoading(false)
            return
          }
        } catch { /* non-fatal */ }
      }

      // ── 2. Generate via /api/insights ───────────────────────────────────
      try {
        const res = await fetch('/api/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ movies })
        })

        if (!res.ok) throw new Error(`API ${res.status}`)
        if (cancelled) return

        const { insights: generated } = await res.json()
        setInsights(generated ?? [])

        // ── 3. Cache in Supabase ──────────────────────────────────────────
        if (userId && generated?.length) {
          saveTasteSummary(
            userId,
            JSON.stringify({ v: CACHE_VERSION, insights: generated })
          ).catch(() => {})
        }
      } catch (err) {
        if (!cancelled) console.error('[CineLog] Insights failed:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    run()
    return () => { cancelled = true }
  // movies reference changes only on new CSV — intentional single dependency
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movies, userId, initialInsights])

  return { insights, loading }
}
