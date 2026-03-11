/**
 * Derives 6 specific, data-backed insight objects from a movies array.
 * Each insight has a fact (computed from data), cited film titles, and a
 * rawData payload sent to Claude so it can write a punchy one-liner.
 */
export function computeInsights(movies) {
  const rated = movies.filter(m => (m['Your Rating'] || 0) > 0)
  if (rated.length < 10) return []

  const topRated  = rated.filter(m => m['Your Rating'] >= 9)
  const overallAvg = rated.reduce((s, m) => s + m['Your Rating'], 0) / rated.length
  const insights  = []

  // ── Helper: genre stats map ────────────────────────────────────────────────
  const genreStats = {}
  rated.forEach(m => {
    ;(m.Genres?.split(', ') || []).forEach(g => {
      if (!g) return
      if (!genreStats[g]) genreStats[g] = { sum: 0, count: 0, films: [] }
      genreStats[g].sum   += m['Your Rating']
      genreStats[g].count += 1
      genreStats[g].films.push(m)
    })
  })

  // ── 1. "You have a type" — dominant genre in 9/10+ films ─────────────────
  if (topRated.length >= 3) {
    const topGenreCounts = {}
    topRated.forEach(m => {
      ;(m.Genres?.split(', ') || []).forEach(g => {
        if (g) topGenreCounts[g] = (topGenreCounts[g] || 0) + 1
      })
    })
    const [genre, count] = Object.entries(topGenreCounts)
      .sort((a, b) => b[1] - a[1])[0] ?? []

    if (genre && count >= 3) {
      const films = topRated
        .filter(m => m.Genres?.includes(genre))
        .sort((a, b) => b['Your Rating'] - a['Your Rating'])
        .slice(0, 3)
        .map(m => m.Title)

      insights.push({
        id: 'top-genre',
        emoji: '🎭',
        label: 'You have a type',
        fact: `${count} out of your ${topRated.length} films rated 9 or 10 are ${genre} — more than any other genre.`,
        films,
        rawData: { genre, count, total: topRated.length }
      })
    }
  }

  // ── 2. "Decade of your heart" — over-represented decade in top ratings ────
  const allDecade = {}
  const topDecade = {}
  rated.forEach(m => {
    if (!m.Year) return
    const d = `${Math.floor(m.Year / 10) * 10}s`
    allDecade[d] = (allDecade[d] || 0) + 1
  })
  topRated.forEach(m => {
    if (!m.Year) return
    const d = `${Math.floor(m.Year / 10) * 10}s`
    topDecade[d] = (topDecade[d] || 0) + 1
  })

  let bestDecade = null, bestRatio = 0
  Object.entries(topDecade).forEach(([d, cnt]) => {
    if (cnt < 3) return
    const tPct = cnt / topRated.length
    const aPct = (allDecade[d] || 0) / rated.length
    const ratio = aPct > 0 ? tPct / aPct : 0
    if (ratio > bestRatio) { bestRatio = ratio; bestDecade = d }
  })

  if (bestDecade) {
    const tPct = Math.round((topDecade[bestDecade] / topRated.length) * 100)
    const aPct = Math.round(((allDecade[bestDecade] || 0) / rated.length) * 100)
    const films = topRated
      .filter(m => m.Year && `${Math.floor(m.Year / 10) * 10}s` === bestDecade)
      .sort((a, b) => b['Your Rating'] - a['Your Rating'])
      .slice(0, 3)
      .map(m => m.Title)

    insights.push({
      id: 'decade',
      emoji: '📅',
      label: `Stuck in the ${bestDecade}`,
      fact: `${tPct}% of your top-rated films are from the ${bestDecade}, even though they're only ${aPct}% of your total watches.`,
      films,
      rawData: { decade: bestDecade, tPct, aPct }
    })
  }

  // ── 3. "Secret weapon genre" — high avg, low watch count ─────────────────
  const sortedCounts = Object.values(genreStats).map(v => v.count).sort((a, b) => a - b)
  const medianCount  = sortedCounts[Math.floor(sortedCounts.length / 2)] ?? 0

  let secretGenre = null, secretAvg = 0
  Object.entries(genreStats).forEach(([genre, v]) => {
    if (v.count < 3 || v.count >= medianCount) return
    const avg = v.sum / v.count
    if (avg > overallAvg + 0.4 && avg > secretAvg) {
      secretAvg  = avg
      secretGenre = { genre, avg: avg.toFixed(1), count: v.count, films: v.films }
    }
  })

  if (secretGenre) {
    const films = secretGenre.films
      .sort((a, b) => b['Your Rating'] - a['Your Rating'])
      .slice(0, 2)
      .map(m => m.Title)

    insights.push({
      id: 'secret-genre',
      emoji: '🔍',
      label: 'Your secret weapon genre',
      fact: `You've only rated ${secretGenre.count} ${secretGenre.genre} films but averaged ${secretGenre.avg}/10 on them — well above your overall ${overallAvg.toFixed(1)} average.`,
      films,
      rawData: { genre: secretGenre.genre, avg: secretGenre.avg, count: secretGenre.count, overallAvg: overallAvg.toFixed(1) }
    })
  }

  // ── 4. "Loyal to a fault" — director with most films + high avg ───────────
  const dirStats = {}
  rated.forEach(m => {
    ;(m.Directors?.split(',').map(d => d.trim()).filter(Boolean) || []).forEach(dir => {
      if (!dirStats[dir]) dirStats[dir] = { sum: 0, count: 0, films: [] }
      dirStats[dir].sum   += m['Your Rating']
      dirStats[dir].count += 1
      dirStats[dir].films.push(m)
    })
  })

  const loyalDir = Object.entries(dirStats)
    .filter(([, v]) => v.count >= 4)
    .map(([name, v]) => ({ name, avg: v.sum / v.count, count: v.count, films: v.films }))
    .sort((a, b) => (b.count * b.avg) - (a.count * a.avg))[0]

  if (loyalDir) {
    const films = loyalDir.films
      .sort((a, b) => b['Your Rating'] - a['Your Rating'])
      .slice(0, 3)
      .map(m => m.Title)

    insights.push({
      id: 'director',
      emoji: '🎬',
      label: 'Loyal to a fault',
      fact: `You've rated ${loyalDir.count} ${loyalDir.name} films, averaging ${loyalDir.avg.toFixed(1)}/10 across all of them.`,
      films,
      rawData: { director: loyalDir.name, count: loyalDir.count, avg: loyalDir.avg.toFixed(1) }
    })
  }

  // ── 5. "You vs the crowd" — your rating vs IMDb avg ───────────────────────
  const withImdb = rated.filter(m => (m['IMDb Rating'] || 0) > 0)
  if (withImdb.length >= 10) {
    const avgDiff = withImdb.reduce((s, m) => s + (m['Your Rating'] - m['IMDb Rating']), 0) / withImdb.length

    // Most contrarian picks (largest gap, in the direction of avgDiff)
    const contrarian = [...withImdb]
      .filter(m => Math.sign(m['Your Rating'] - m['IMDb Rating']) === Math.sign(avgDiff))
      .sort((a, b) => Math.abs(b['Your Rating'] - b['IMDb Rating']) - Math.abs(a['Your Rating'] - a['IMDb Rating']))
      .slice(0, 3)

    const label = avgDiff < -0.4 ? 'Tough crowd' : avgDiff > 0.4 ? 'Generous viewer' : 'In sync with the crowd'
    const direction = avgDiff < -0.4 ? 'lower' : avgDiff > 0.4 ? 'higher' : 'in line'
    const films = contrarian.map(m => `${m.Title} (you: ${m['Your Rating']}, IMDb: ${m['IMDb Rating']})`)

    insights.push({
      id: 'vs-imdb',
      emoji: '⚡',
      label,
      fact: `You rate films ${Math.abs(avgDiff).toFixed(1)} points ${direction} than IMDb's average across your entire watchlist.`,
      films,
      rawData: { avgDiff: avgDiff.toFixed(2), direction, contrarianTitles: contrarian.map(m => m.Title) }
    })
  }

  // ── 6. "Can't get enough" — most-watched genre, top picks ────────────────
  const topByCount = Object.entries(genreStats)
    .sort((a, b) => b[1].count - a[1].count)[0]

  if (topByCount) {
    const [genre, v] = topByCount
    const films = v.films
      .sort((a, b) => b['Your Rating'] - a['Your Rating'])
      .slice(0, 3)
      .map(m => m.Title)

    insights.push({
      id: 'most-watched',
      emoji: '📽️',
      label: "Can't get enough",
      fact: `${genre} is your most-watched genre with ${v.count} films rated — averaging ${(v.sum / v.count).toFixed(1)}/10 across all of them.`,
      films,
      rawData: { genre, count: v.count, avg: (v.sum / v.count).toFixed(1) }
    })
  }

  return insights
}
