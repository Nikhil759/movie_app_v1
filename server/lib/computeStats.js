/**
 * Derives a concise statistics object from a movies array.
 * Called server-side so only the compact stats object reaches Claude,
 * not the full movie list.
 */
export function computeStats(movies) {
  const ratedMovies = movies.filter(m => (m['Your Rating'] || 0) > 0)
  const total = movies.length
  if (!total) return null

  // ── Genre distribution ────────────────────────────────────────────────────
  const genreCount  = {}
  const genreRating = {}

  movies.forEach(m => {
    const genres = m.Genres ? m.Genres.split(', ') : []
    const rating = m['Your Rating'] || 0
    genres.forEach(g => {
      if (!g) return
      genreCount[g]  = (genreCount[g]  || 0) + 1
      if (rating > 0) {
        if (!genreRating[g]) genreRating[g] = { sum: 0, count: 0 }
        genreRating[g].sum   += rating
        genreRating[g].count += 1
      }
    })
  })

  const genreDistribution = Object.entries(genreCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([genre, count]) => ({
      genre,
      count,
      pct: Math.round((count / total) * 100)
    }))

  const avgRatingByGenre = Object.entries(genreRating)
    .filter(([, v]) => v.count >= 3)
    .map(([genre, v]) => ({
      genre,
      avg: parseFloat((v.sum / v.count).toFixed(1)),
      films: v.count
    }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 8)

  // ── Decade distribution ───────────────────────────────────────────────────
  const decadeCount = {}
  movies.forEach(m => {
    if (!m.Year) return
    const decade = `${Math.floor(m.Year / 10) * 10}s`
    decadeCount[decade] = (decadeCount[decade] || 0) + 1
  })

  const decadeDistribution = Object.entries(decadeCount)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([decade, count]) => ({ decade, count }))

  // ── Summary stats ─────────────────────────────────────────────────────────
  const highRated    = ratedMovies.filter(m => m['Your Rating'] >= 8).length
  const pctHighRated = ratedMovies.length
    ? Math.round((highRated / ratedMovies.length) * 100)
    : 0

  const avgRating = ratedMovies.length
    ? parseFloat(
        (ratedMovies.reduce((s, m) => s + m['Your Rating'], 0) / ratedMovies.length).toFixed(1)
      )
    : 0

  // Top-rated titles so Claude can cite them by name
  const topRatedFilms = ratedMovies
    .filter(m => m['Your Rating'] >= 8)
    .sort((a, b) => {
      if (b['Your Rating'] !== a['Your Rating']) return b['Your Rating'] - a['Your Rating']
      return new Date(b['Date Rated']) - new Date(a['Date Rated'])
    })
    .slice(0, 20)
    .map(m => ({
      title:  m.Title,
      year:   m.Year,
      rating: m['Your Rating'],
      genres: m.Genres
    }))

  return {
    total,
    totalRated: ratedMovies.length,
    avgRating,
    pctHighRated,
    genreDistribution,
    avgRatingByGenre,
    decadeDistribution,
    topRatedFilms
  }
}
