import { useEffect, useMemo, useState } from 'react'
import './DirectorRankings.css'
import './ActorRankings.css'
import { getCastForMovie, getCachedPoster, getCachedPersonImage } from '../services/tmdb'

function ActorRankings({ movies }) {
  const [actorImages, setActorImages] = useState({})
  const [moviePosters, setMoviePosters] = useState({})
  const [movieCastMap, setMovieCastMap] = useState({})
  const [hoveredMovie, setHoveredMovie] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [loadingCast, setLoadingCast] = useState(false)
  const actorsPerPage = 10
  const bayesianM = 5

  useEffect(() => {
    if (!movies.length) {
      setMoviePosters({})
      return
    }

    const fetchMoviePosters = async () => {
      const posters = {}
      const uniqueMovies = Array.from(new Set(
        movies
          .map(movie => movie.Const || movie.imdbId || movie.id)
          .filter(Boolean)
      ))

      for (let i = 0; i < uniqueMovies.length; i++) {
        const imdbId = uniqueMovies[i]
        if (moviePosters[imdbId]) continue
        const posterUrl = await getCachedPoster(imdbId)
        if (posterUrl) {
          posters[imdbId] = posterUrl
        }
        if ((i % 5 === 0 || i === uniqueMovies.length - 1) && Object.keys(posters).length) {
          setMoviePosters(prev => ({ ...prev, ...posters }))
        }
      }
    }

    fetchMoviePosters()
  }, [movies])

  const movieIds = useMemo(
    () => movies.map(movie => movie.Const || movie.imdbId || movie.id).filter(Boolean),
    [movies]
  )

  const missingCastIds = useMemo(
    () => movieIds.filter(id => !movieCastMap[id]),
    [movieIds, movieCastMap]
  )

  useEffect(() => {
    let cancelled = false
    if (!missingCastIds.length) {
      setLoadingCast(false)
      return
    }

    const fetchCast = async () => {
      setLoadingCast(true)
      for (const imdbId of missingCastIds) {
        const cast = await getCastForMovie(imdbId)
        if (cancelled) return
        setMovieCastMap(prev => ({
          ...prev,
          [imdbId]: Array.isArray(cast) ? cast : []
        }))
      }
      if (!cancelled) {
        setLoadingCast(false)
      }
    }

    fetchCast()

    return () => {
      cancelled = true
    }
  }, [missingCastIds])

  const { actorStats, globalAverageRating } = useMemo(() => {
    if (!movies.length) {
      return { actorStats: [], globalAverageRating: 0 }
    }

    const ratedMovies = movies.filter(movie => (movie['Your Rating'] || 0) > 0)
    const globalAverage = ratedMovies.length
      ? ratedMovies.reduce((sum, movie) => sum + (movie['Your Rating'] || 0), 0) / ratedMovies.length
      : 0

    const stats = {}

    ratedMovies.forEach(movie => {
      const imdbId = movie.Const || movie.imdbId || movie.id
      if (!imdbId) return
      const castMembers = movieCastMap[imdbId] || []

      castMembers.slice(0, 5).forEach(member => {
        if (!member?.name) return
        if (!stats[member.name]) {
          stats[member.name] = {
            name: member.name,
            ratings: [],
            movies: [],
            totalMovies: 0,
            averageRating: 0,
            hitCount: 0,
            hitRate: 0,
            bayesianScore: 0
          }
        }

        stats[member.name].ratings.push(movie['Your Rating'] || 0)
        stats[member.name].movies.push({ movie, character: member.character })
        stats[member.name].totalMovies += 1
        if ((movie['Your Rating'] || 0) >= 8) {
          stats[member.name].hitCount += 1
        }
      })
    })

    const sortedActors = Object.values(stats)
      .filter(actor => actor.totalMovies > 0)
      .map(actor => {
        const sum = actor.ratings.reduce((a, b) => a + b, 0)
        actor.averageRating = actor.ratings.length ? sum / actor.ratings.length : 0
        actor.hitRate = actor.totalMovies ? actor.hitCount / actor.totalMovies : 0
        actor.bayesianScore = (bayesianM * globalAverage + actor.totalMovies * actor.averageRating) / (bayesianM + actor.totalMovies)
        actor.movies.sort((a, b) => (b.movie['Your Rating'] || 0) - (a.movie['Your Rating'] || 0))
        return actor
      })
      .sort((a, b) => {
        if (b.bayesianScore !== a.bayesianScore) {
          return b.bayesianScore - a.bayesianScore
        }
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating
        }
        return b.totalMovies - a.totalMovies
      })

    return { actorStats: sortedActors, globalAverageRating: globalAverage }
  }, [movies, movieCastMap])

  useEffect(() => {
    if (!actorStats.length) return
    let cancelled = false

    const fetchImages = async () => {
      for (let i = 0; i < actorStats.length; i++) {
        const actor = actorStats[i]
        if (actorImages[actor.name]) continue
        const imageUrl = await getCachedPersonImage(actor.name)
        if (cancelled) return
        if (imageUrl) {
          setActorImages(prev => ({ ...prev, [actor.name]: imageUrl }))
        }
        if (i < actorStats.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100))
        }
      }
    }

    fetchImages()

    return () => {
      cancelled = true
    }
  }, [actorStats])

  useEffect(() => {
    const totalPages = Math.ceil(actorStats.length / actorsPerPage) || 1
    setCurrentPage(prev => Math.min(prev, totalPages))
  }, [actorStats])

  const totalPages = Math.ceil(actorStats.length / actorsPerPage)
  const indexOfFirstActor = (currentPage - 1) * actorsPerPage
  const currentActors = actorStats.slice(indexOfFirstActor, indexOfFirstActor + actorsPerPage)
  const pageRanges = Array.from({ length: totalPages || 0 }, (_, index) => {
    const startRank = index * actorsPerPage + 1
    const endRank = Math.min(startRank + actorsPerPage - 1, actorStats.length)
    return { page: index + 1, label: `${startRank}-${endRank}` }
  })

  const handlePageChange = (page) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const getBadgeColor = (r) => {
    if (r >= 9) return '#22C55E'
    if (r >= 7) return '#84CC16'
    if (r >= 5) return '#F97316'
    return '#EF4444'
  }

  const getMedal = (rank) => {
    if (rank === 1) return <span className="rank-medal gold">&#x1F947;</span>
    if (rank === 2) return <span className="rank-medal silver">&#x1F948;</span>
    if (rank === 3) return <span className="rank-medal bronze">&#x1F949;</span>
    return null
  }

  const getCharacterSummary = (actor) => {
    const characters = actor.movies
      .map(entry => entry.character)
      .filter(Boolean)
    const unique = [...new Set(characters)]
    return unique.slice(0, 3).join(', ')
  }

  return (
    <div className="director-rankings actor-rankings">
      <div className="dr-hero">
        <h2 className="dr-hero-title">
          <span>ACTOR</span>
          <span>RANKINGS</span>
        </h2>
        <p className="dr-hero-sub">
          BAYESIAN WEIGHTED SCORES — &#956; {globalAverageRating.toFixed(2)}, M = {bayesianM} — {movies.length} TITLES
        </p>
      </div>

      {loadingCast && (
        <div className="ar-loading">
          <div className="ar-spinner"></div>
          <p>Fetching cast details from TMDB...</p>
        </div>
      )}

      <div className="dr-list">
        {currentActors.length === 0 ? (
          <div className="no-directors">
            <p>{loadingCast ? 'Loading actor data...' : 'No actor data available'}</p>
          </div>
        ) : (
          currentActors.map((actor, index) => {
            const avgRating = actor.averageRating
            const weightedScore = actor.bayesianScore
            const overallRank = indexOfFirstActor + index + 1
            const hitRatePercent = Math.round(actor.hitRate * 100)
            const actorImage = actorImages[actor.name]
            const roles = getCharacterSummary(actor)

            return (
              <div key={actor.name} className="dr-card">
                {overallRank > 3 && (
                  <span className="dr-card-watermark">{overallRank}</span>
                )}
                <div className="dr-card-upper">
                  <div className="dr-card-left">
                    <div className="dr-avatar-wrap">
                      {getMedal(overallRank)}
                      <div className="dr-avatar">
                        {actorImage ? (
                          <img
                            src={actorImage}
                            alt={actor.name}
                            onError={(e) => {
                              e.target.style.display = 'none'
                              e.target.nextElementSibling.style.display = 'flex'
                            }}
                          />
                        ) : null}
                        <div
                          className="dr-avatar-fallback"
                          style={{ display: actorImage ? 'none' : 'flex' }}
                        >
                          {actor.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                        </div>
                      </div>
                    </div>

                    <div className="dr-info">
                      <h3 className="dr-name"><span className="dr-rank">#{overallRank}</span> {actor.name}</h3>
                      {roles && (
                        <p className="ar-roles">Roles: {roles}</p>
                      )}
                      <p className="dr-meta">
                        {actor.totalMovies} {actor.totalMovies === 1 ? 'film' : 'films'} · Range: {Math.min(...actor.ratings)}–{Math.max(...actor.ratings)} · Hit Rate: {hitRatePercent}%
                      </p>
                      <div className="dr-pills">
                        <span className="dr-pill">AVG {avgRating.toFixed(2)}</span>
                        <span className="dr-pill">HITS {hitRatePercent}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="dr-card-right">
                    <div className="dr-score-row">
                      <span className="dr-score">{weightedScore.toFixed(2)}</span>
                      <span className="dr-score-slash">/10</span>
                    </div>
                    <span className="dr-score-label">WEIGHTED</span>
                    <div className="dr-progress-track">
                      <div
                        className="dr-progress-fill"
                        style={{ width: `${(weightedScore / 10) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                <div className="dr-card-lower">
                  <div className="dr-poster-strip">
                    {actor.movies.map((entry, movieIndex) => {
                      const movie = entry.movie
                      const imdbId = movie.Const || movie.imdbId || movie.id
                      const posterUrl = moviePosters[imdbId]
                      const movieRating = movie['Your Rating'] || 0
                      const isHov = hoveredMovie === `${actor.name}-${movieIndex}`

                      return (
                        <div
                          key={`${actor.name}-${imdbId}-${movieIndex}`}
                          className="dr-poster-thumb"
                          onMouseEnter={() => setHoveredMovie(`${actor.name}-${movieIndex}`)}
                          onMouseLeave={() => setHoveredMovie(null)}
                        >
                          {posterUrl ? (
                            <img
                              src={posterUrl}
                              alt={movie.Title}
                              loading="lazy"
                              onError={(e) => {
                                e.target.style.display = 'none'
                                const ph = e.target.nextElementSibling
                                if (ph) ph.style.display = 'flex'
                              }}
                            />
                          ) : null}
                          <div
                            className="dr-poster-fallback"
                            style={{ display: posterUrl ? 'none' : 'flex' }}
                          >
                            {movie.Title?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'MV'}
                          </div>
                          <span
                            className="dr-poster-badge"
                            style={{ '--badge-color': getBadgeColor(movieRating) }}
                          >
                            {movieRating}
                          </span>
                          {isHov && (
                            <div className="dr-poster-tip">
                              <strong>{movie.Title}</strong>
                              <span>{entry.character || '—'}</span>
                              <span>{movieRating}/10 · {movie.Year || '—'}</span>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {actorStats.length > actorsPerPage && (
        <div className="dr-pagination">
          {pageRanges.map(({ page, label }) => (
            <button
              key={page}
              className={`dr-page-btn ${page === currentPage ? 'active' : ''}`}
              onClick={() => handlePageChange(page)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default ActorRankings
