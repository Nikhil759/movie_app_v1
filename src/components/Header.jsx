import { useEffect, useMemo, useState } from 'react'
import './Header.css'
import { getCastForMovie, getCachedDirectorImage, getCachedPersonImage } from '../services/tmdb'

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.658 14.013 17.64 11.706 17.64 9.2z"/>
    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
    <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"/>
  </svg>
)

function Header({ stats, movies, user, authLoading, signInWithGoogle, signOut, ownerName, shareUrl }) {
  const [showDistribution, setShowDistribution] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleShare = () => {
    if (!shareUrl) return
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }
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
      {!authLoading && (
        <div className="header-auth">
          {shareUrl && (
            <button
              className={`share-btn ${copied ? 'share-btn--copied' : ''}`}
              onClick={handleShare}
              title="Copy profile link"
            >
              {copied ? '✓ Copied!' : 'Share profile'}
            </button>
          )}
          {user ? (
            <div className="auth-user">
              {user.user_metadata?.avatar_url ? (
                <img
                  src={user.user_metadata.avatar_url}
                  alt={user.user_metadata?.full_name || user.email}
                  className="auth-avatar"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="auth-avatar auth-avatar--initials">
                  {(user.user_metadata?.full_name || user.email || '?')[0].toUpperCase()}
                </div>
              )}
              <span className="auth-name">
                {user.user_metadata?.full_name || user.email}
              </span>
              <button className="auth-signout-btn" onClick={signOut}>
                Sign out
              </button>
            </div>
          ) : (
            <button className="auth-signin-btn" onClick={signInWithGoogle}>
              <GoogleIcon />
              Sign in with Google
            </button>
          )}
        </div>
      )}

      <div className="hero-card compact">
        <div className="hero-text">
          <p className="eyebrow">Cinematic logbook</p>
          <h1>{ownerName ? `${ownerName}'s ratings` : 'My Movie Ratings'}</h1>
          <p className="subtitle">
            Curated highlights across {totalMovies} logged titles
          </p>
        </div>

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
