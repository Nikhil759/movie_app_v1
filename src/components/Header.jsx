import { useEffect, useMemo, useState } from 'react'
import './Header.css'
import { getCastForMovie, getCachedDirectorImage, getCachedPersonImage } from '../services/tmdb'

function Header({ stats, movies, ownerName }) {
  const [showDistribution, setShowDistribution] = useState(false)
  const [topActor, setTopActor] = useState(null)
  const [actorImage, setActorImage] = useState(null)
  const [directorImage, setDirectorImage] = useState(null)
  const [fetchingCast, setFetchingCast] = useState(false)
  const totalMovies = stats.total || 0
  const ratingOrder = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
  const maxCount = useMemo(() => {
    if (!stats.byRating) return 0
    const counts = Object.values(stats.byRating)
    if (!counts.length) return 0
    return Math.max(...counts)
  }, [stats.byRating])

  const bayesianM = 5

  const ratedMovies = useMemo(
    () => movies.filter(movie => (movie['Your Rating'] || 0) > 0),
    [movies]
  )

  const { globalAverageRating, topDirector } = useMemo(() => {
    if (!ratedMovies.length) {
      return { globalAverageRating: 0, topDirector: null }
    }
    const statsMap = {}
    ratedMovies.forEach(movie => {
      const directors = movie.Directors
      const rating = movie['Your Rating'] || 0
      if (!directors) return
      directors.split(',').map(d => d.trim()).filter(Boolean).forEach(name => {
        if (!statsMap[name]) {
          statsMap[name] = {
            name,
            ratings: [],
            totalMovies: 0
          }
        }
        statsMap[name].ratings.push(rating)
        statsMap[name].totalMovies += 1
      })
    })
    const globalAverage = ratedMovies.reduce(
      (sum, movie) => sum + (movie['Your Rating'] || 0),
      0
    ) / ratedMovies.length

    const sorted = Object.values(statsMap)
      .map(entry => {
        const sum = entry.ratings.reduce((a, b) => a + b, 0)
        const averageRating = entry.ratings.length ? sum / entry.ratings.length : 0
        const bayesianScore = (bayesianM * globalAverage + entry.totalMovies * averageRating) / (bayesianM + entry.totalMovies)
        return {
          ...entry,
          averageRating,
          bayesianScore
        }
      })
      .sort((a, b) => {
        if (b.bayesianScore !== a.bayesianScore) return b.bayesianScore - a.bayesianScore
        if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating
        return b.totalMovies - a.totalMovies
      })

    return {
      globalAverageRating: Number(globalAverage.toFixed(2)) || 0,
      topDirector: sorted[0] || null
    }
  }, [ratedMovies])

  useEffect(() => {
    let isMounted = true
    if (!ratedMovies.length) {
      setTopActor(null)
      setFetchingCast(false)
      return
    }

    const aggregateActors = async () => {
      setFetchingCast(true)
      const actorStats = {}
      for (const movie of ratedMovies) {
        const imdbId = movie.Const || movie.imdbId || movie.id
        if (!imdbId) continue
        const cast = await getCastForMovie(imdbId)
        if (!isMounted) return
        cast.slice(0, 5).forEach(member => {
          if (!member.name) return
          if (!actorStats[member.name]) {
            actorStats[member.name] = {
              name: member.name,
              ratings: [],
              totalMovies: 0
            }
          }
          actorStats[member.name].ratings.push(movie['Your Rating'] || 0)
          actorStats[member.name].totalMovies += 1
        })
      }

      const actors = Object.values(actorStats)
        .map(actor => {
          const sum = actor.ratings.reduce((a, b) => a + b, 0)
          const averageRating = actor.ratings.length ? sum / actor.ratings.length : 0
          const bayesianScore = (bayesianM * globalAverageRating + actor.totalMovies * averageRating) / (bayesianM + actor.totalMovies)
          return {
            ...actor,
            averageRating,
            bayesianScore
          }
        })
        .sort((a, b) => {
          if (b.bayesianScore !== a.bayesianScore) return b.bayesianScore - a.bayesianScore
          if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating
          return b.totalMovies - a.totalMovies
        })

      if (isMounted) {
        setTopActor(actors[0] || null)
        setFetchingCast(false)
      }
    }

    aggregateActors()

    return () => {
      isMounted = false
    }
  }, [ratedMovies, globalAverageRating])

  useEffect(() => {
    if (!topDirector?.name) {
      setDirectorImage(null)
      return
    }
    let active = true
    getCachedDirectorImage(topDirector.name).then((url) => {
      if (active && url) setDirectorImage(url)
    })
    return () => {
      active = false
    }
  }, [topDirector?.name])

  useEffect(() => {
    if (!topActor?.name) {
      setActorImage(null)
      return
    }
    let active = true
    getCachedPersonImage(topActor.name).then((url) => {
      if (active && url) setActorImage(url)
    })
    return () => {
      active = false
    }
  }, [topActor?.name])

  return (
    <header className="header">
      <div className="hero-card compact">
        <div className="hero-text">
          <p className="eyebrow">Cinematic logbook</p>
          <h1>{ownerName ? `${ownerName}'s ratings` : 'My Movie Ratings'}</h1>
          <p className="subtitle">
            Curated highlights across {totalMovies} logged titles
          </p>
        </div>

        <p className="swipe-hint">Swipe for more →</p>
        <div className="stat-panel compact">
          <div className="stat-card compact">
            <p className="stat-title">Total titles</p>
            <p className="stat-value">{totalMovies}</p>
            <p className="stat-foot">Every film you&apos;ve rated</p>
          </div>
          <div className="person-card">
            <div className="person-header">
              <div className="person-avatar">
                {directorImage ? (
                  <img src={directorImage} alt={topDirector?.name} />
                ) : (
                  <span>{topDirector?.name?.split(' ').map(n => n[0]).join('').substring(0, 2) || 'DR'}</span>
                )}
              </div>
              <div>
                <p className="person-label">Top director</p>
                <h4>{topDirector?.name || '—'}</h4>
              </div>
            </div>
            <p className="person-score">
              {topDirector ? `${topDirector.bayesianScore.toFixed(2)}/10 weighted` : 'No data yet'}
            </p>
            <p className="person-foot">
              Based on {topDirector?.totalMovies || 0} films
            </p>
          </div>
          <div className="person-card">
            <div className="person-header">
              <div className="person-avatar">
                {actorImage ? (
                  <img src={actorImage} alt={topActor?.name} />
                ) : (
                  <span>{topActor?.name?.split(' ').map(n => n[0]).join('').substring(0, 2) || 'AC'}</span>
                )}
              </div>
              <div>
                <p className="person-label">Top actor</p>
                <h4>{topActor?.name || (fetchingCast ? 'Loading...' : '—')}</h4>
              </div>
            </div>
            <p className="person-score">
              {topActor
                ? `${topActor.bayesianScore.toFixed(2)}/10 weighted`
                : fetchingCast
                  ? 'Scanning your cast list...'
                  : 'No data yet'}
            </p>
            <p className="person-foot">
              Based on {topActor?.totalMovies || 0} appearances
            </p>
          </div>
        </div>
      </div>

      <div className="distribution-card compact">
        <button
          className="distribution-toggle"
          onClick={() => setShowDistribution(prev => !prev)}
          aria-expanded={showDistribution}
        >
          <span>Rating spectrum</span>
          <span className={`chevron ${showDistribution ? 'open' : ''}`}></span>
        </button>
        <div className={`distribution-panel ${showDistribution ? 'open' : ''}`}>
          <p className="distribution-note">
            Bars are normalized against your most frequent score
          </p>
          <div className="distribution-bars">
            {ratingOrder.map(rating => {
              const count = stats.byRating?.[rating] || 0
              const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0
              return (
                <div key={rating} className="distribution-row">
                  <div className="distribution-label">
                    <span className="rating-pill">{rating}</span>
                  </div>
                  <div className="distribution-bar">
                    <span
                      className="distribution-fill"
                      data-rating={rating}
                      style={{ width: `${percentage}%` }}
                    ></span>
                  </div>
                  <span className="distribution-count">{count}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </header>
  )
}

export default Header
