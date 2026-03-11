import { useState, useEffect } from 'react'
import { getProfile, saveTasteSummary } from '../services/userProfile'

/**
 * Manages the Taste Portrait lifecycle:
 *  • If `initialSummary` is provided (e.g. public profile page), uses it directly.
 *  • Otherwise checks the Supabase cache for logged-in users.
 *  • Falls back to calling /api/taste-summary to generate a fresh one.
 *  • Caches the result back to Supabase when a userId is present.
 *
 * Re-runs whenever `movies` reference changes (i.e. a new CSV was uploaded),
 * because updateMovies() clears taste_summary in Supabase before this fires.
 */
export function useTasteSummary({ movies, userId, initialSummary = null }) {
  const [summary, setSummary] = useState(initialSummary)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Display-only mode: pre-fetched summary from a public profile
    if (initialSummary) {
      setSummary(initialSummary)
      return
    }

    if (!movies?.length) return

    let cancelled = false

    const run = async () => {
      setLoading(true)
      setSummary(null)

      // ── 1. Check Supabase cache ───────────────────────────────────────────
      if (userId) {
        try {
          const profile = await getProfile(userId)
          if (cancelled) return
          if (profile?.taste_summary) {
            setSummary(profile.taste_summary)
            setLoading(false)
            return
          }
        } catch {
          // Cache miss is non-fatal; fall through to generation
        }
      }

      // ── 2. Generate via API ───────────────────────────────────────────────
      try {
        const res = await fetch('/api/taste-summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ movies })
        })

        if (!res.ok) throw new Error(`API ${res.status}`)
        if (cancelled) return

        const { summary: generated } = await res.json()
        setSummary(generated)

        // ── 3. Persist to Supabase cache ──────────────────────────────────
        if (userId && generated) {
          saveTasteSummary(userId, generated).catch(() => {})
        }
      } catch (err) {
        if (!cancelled) console.error('[CineLog] Taste summary failed:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    run()
    return () => { cancelled = true }
  // movies reference changes only when a new CSV is loaded — intentional
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movies, userId, initialSummary])

  return { summary, loading }
}
