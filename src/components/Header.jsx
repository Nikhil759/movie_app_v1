import { useEffect, useMemo, useRef, useState } from 'react'
import './Header.css'
import { getCastForMovie, getCachedDirectorImage, getCachedPersonImage } from '../services/tmdb'
function Header({ stats, movies, csvName, onSwitchFile, onReturnHome, theme, toggleTheme }) {
  const fileInputRef = useRef()
  const [topActor, setTopActor] = useState(null)
  const [actorImage, setActorImage] = useState(null)
  const [directorImage, setDirectorImage] = useState(null)
  const [fetchingCast, setFetchingCast] = useState(false)
  const totalMovies = stats.total || 0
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
      <nav className="navbar">
        <div className="navbar-left">
          <span className="logo">CINELOG</span>
          <span className="logo-dot"></span>
        </div>
        <div className="navbar-right">
          {csvName && <span className="file-pill">{csvName}</span>}
          <button
            className="navbar-action switch-file-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 4v6h-6" /><path d="M1 20v-6h6" />
              <path d="M3.51 9a9 9 0 0114.85-3.36L23 10" />
              <path d="M20.49 15a9 9 0 01-14.85 3.36L1 14" />
            </svg>
            Switch File
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files[0]
              if (file && onSwitchFile) onSwitchFile(file)
              e.target.value = ''
            }}
          />
          <button
            className="navbar-action return-home-btn"
            type="button"
            onClick={onReturnHome}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5" /><path d="M12 19l-7-7 7-7" />
            </svg>
            Return to Home
          </button>
          <button className="navbar-icon-btn theme-toggle" type="button" aria-label="Toggle theme" onClick={toggleTheme}>
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            )}
          </button>
        </div>
      </nav>
      <div className="navbar-separator"></div>

      <div className="header-stats">
        <div className="hero-section">
          <div className="hero-left">
            <h1 className="hero-headline">MY FILM RATINGS</h1>
            <p className="hero-subtitle">{totalMovies} titles logged</p>
          </div>
          <div className="hero-right">
            <span className="hero-count">{totalMovies}</span>
            <span className="hero-count-label">TITLES LOGGED</span>
          </div>
        </div>

        <div className="stat-row">
          <div className="stat-card-v2">
            <p className="stat-card-label">TOTAL TITLES</p>
            <p className="stat-card-number">{totalMovies}</p>
            <p className="stat-card-sub">Every film you&apos;ve rated</p>
          </div>

          <div className="stat-card-v2">
            <p className="stat-card-label">TOP DIRECTOR</p>
            <div className="stat-person-row">
              <div className="stat-person-left">
                <div className="stat-person-avatar">
                  {directorImage ? (
                    <img src={directorImage} alt={topDirector?.name} />
                  ) : (
                    <span>{topDirector?.name?.split(' ').map(n => n[0]).join('').substring(0, 2) || 'DR'}</span>
                  )}
                </div>
                <div className="stat-person-info">
                  <h4 className="stat-person-name">{topDirector?.name || '—'}</h4>
                </div>
              </div>
              <div className="stat-person-score-block">
                <span className="stat-person-score-num">
                  {topDirector ? topDirector.bayesianScore.toFixed(2) : '—'}
                </span>
                <span className="stat-person-score-unit">WEIGHTED /10</span>
              </div>
            </div>
            <p className="stat-card-sub">{topDirector?.totalMovies || 0} films logged</p>
          </div>

          <div className="stat-card-v2">
            <p className="stat-card-label">TOP ACTOR</p>
            <div className="stat-person-row">
              <div className="stat-person-left">
                <div className="stat-person-avatar">
                  {actorImage ? (
                    <img src={actorImage} alt={topActor?.name} />
                  ) : (
                    <span>{topActor?.name?.split(' ').map(n => n[0]).join('').substring(0, 2) || 'AC'}</span>
                  )}
                </div>
                <div className="stat-person-info">
                  <h4 className="stat-person-name">
                    {topActor?.name || (fetchingCast ? 'Loading...' : '—')}
                  </h4>
                </div>
              </div>
              <div className="stat-person-score-block">
                <span className="stat-person-score-num">
                  {topActor ? topActor.bayesianScore.toFixed(2) : (fetchingCast ? '...' : '—')}
                </span>
                <span className="stat-person-score-unit">WEIGHTED /10</span>
              </div>
            </div>
            <p className="stat-card-sub">{topActor?.totalMovies || 0} films logged</p>
          </div>
        </div>

        {/* Rating spectrum hidden for now */}
      </div>
    </header>
  )
}

export default Header
