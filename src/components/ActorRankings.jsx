import { useEffect, useMemo, useState, useRef } from 'react'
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

  const listRef = useRef(null)

  const handlePageChange = (page) => {
    setCurrentPage(page)
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const getRatingColor = (rating) => {
    if (rating >= 9) return '#00ff88'
    if (rating >= 8) return '#66ff66'
    if (rating >= 7) return '#ccff44'
    if (rating >= 6) return '#ffcc00'
    if (rating >= 5) return '#ff9900'
    if (rating >= 4) return '#ff6600'
    if (rating >= 3) return '#ff3300'
    if (rating >= 2) return '#ff0000'
    return '#cc0000'
  }

  const getRankBadge = (rank) => {
    if (rank === 1) return '🏆'
    if (rank === 2) return '🥈'
    if (rank === 3) return '🥉'
    return `#${rank}`
  }

  const getCharacterSummary = (actor) => {
    const characters = actor.movies
      .map(entry => entry.character)
      .filter(Boolean)
    const unique = [...new Set(characters)]
    return unique.slice(0, 3).join(', ')
  }

  return (
    <div className="director-rankings actor-rankings" ref={listRef}>
      <div className="rankings-header">
        <div className="rankings-title-row">
          <h2>Actor Rankings</h2>
        </div>
        <p className="rankings-subtitle">
          Bayesian-weighted scores (μ {globalAverageRating.toFixed(2)}, m = {bayesianM}) across top 5 billed actors for each movie
        </p>
      </div>

      {loadingCast && (
        <div className="actor-loading">
          <div className="loading-spinner"></div>
          <p>Fetching cast details from TMDB...</p>
        </div>
      )}
      
      <div className="rankings-list">
        {currentActors.length === 0 ? (
          <div className="no-directors">
            <p>{loadingCast ? 'Loading actor data...' : 'No actor data available'}</p>
          </div>
        ) : (
          currentActors.map((actor, index) => {
            const weightedScore = actor.bayesianScore
            const color = getRatingColor(weightedScore)
            const overallRank = indexOfFirstActor + index + 1
            const hitRatePercent = Math.round(actor.hitRate * 100)
            const actorImage = actorImages[actor.name]

            return (
              <div key={actor.name} className="director-item actor-item">
                <div className="director-item-top">
                  <div className="director-rank">
                    <span className="rank-badge">{getRankBadge(overallRank)}</span>
                  </div>

                  <div className="director-image-container">
                    {actorImage ? (
                      <img 
                        src={actorImage} 
                        alt={actor.name}
                        className="director-image"
                        onError={(e) => {
                          e.target.style.display = 'none'
                          e.target.nextElementSibling.style.display = 'flex'
                        }}
                      />
                    ) : null}
                    <div 
                      className="director-image-placeholder"
                      style={{ display: actorImage ? 'none' : 'flex' }}
                    >
                      <span className="director-initials">
                        {actor.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="director-info">
                    <h3 className="director-name">{actor.name}</h3>
                    <div className="director-meta">
                      <span className="director-movies">{actor.totalMovies} {actor.totalMovies === 1 ? 'appearance' : 'appearances'}</span>
                      <span className="director-separator">•</span>
                      <span className="director-hit-rate">Hit Rate: {hitRatePercent}%</span>
                      {getCharacterSummary(actor) && (
                        <>
                          <span className="director-separator">•</span>
                          <span className="actor-characters">Roles: {getCharacterSummary(actor)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="director-rating">
                    <div className="rating-value-large" style={{ color }}>
                      {weightedScore.toFixed(2)}
                    </div>
                    <div className="rating-label-small">weighted /10</div>
                    <div className="rating-bar-container">
                      <div 
                        className="rating-bar-fill" 
                        style={{ 
                          width: `${(weightedScore / 10) * 100}%`,
                          backgroundColor: color
                        }}
                      ></div>
                    </div>
                    <div className="rating-meta">
                      <span className="rating-chip">Avg {actor.averageRating.toFixed(2)}</span>
                      <span className="rating-chip">Hits {hitRatePercent}%</span>
                    </div>
                  </div>
                </div>

                <div className="director-movies-section">
                  <div className="director-movies-grid">
                    {actor.movies.slice(0, 8).map((entry, movieIndex) => {
                      const movie = entry.movie
                      const imdbId = movie.Const || movie.imdbId || movie.id
                      const posterUrl = moviePosters[imdbId]
                      const movieRating = movie['Your Rating'] || 0
                      const isHovered = hoveredMovie === `${actor.name}-${movieIndex}`

                      return (
                        <div
                          key={`${actor.name}-${imdbId}-${movieIndex}`}
                          className="director-movie-thumbnail"
                          onMouseEnter={() => setHoveredMovie(`${actor.name}-${movieIndex}`)}
                          onMouseLeave={() => setHoveredMovie(null)}
                        >
                          {posterUrl ? (
                            <img 
                              src={posterUrl} 
                              alt={movie.Title}
                              className="movie-thumbnail-image"
                              loading="lazy"
                              onError={(e) => {
                                e.target.style.display = 'none'
                                const placeholder = e.target.nextElementSibling
                                if (placeholder) {
                                  placeholder.style.display = 'flex'
                                }
                              }}
                            />
                          ) : null}
                          <div 
                            className="movie-thumbnail-placeholder"
                            style={{ display: posterUrl ? 'none' : 'flex' }}
                          >
                            <span className="movie-thumbnail-initials">
                              {movie.Title?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'MV'}
                            </span>
                          </div>
                          <div className="movie-thumbnail-rating" style={{ backgroundColor: getRatingColor(movieRating) }}>
                            {movieRating}
                          </div>
                          {isHovered && (
                            <div className="movie-thumbnail-tooltip">
                              <div className="tooltip-title">{movie.Title}</div>
                              <div className="tooltip-rating">Role: {entry.character || 'N/A'}</div>
                              <div className="tooltip-rating">Rating: {movieRating}/10</div>
                              <div className="tooltip-year">{movie.Year || 'N/A'}</div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {actor.movies.length > 8 && (
                      <div className="director-movie-more">
                        +{actor.movies.length - 8} more
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {actorStats.length > actorsPerPage && (
        <div className="director-pagination">
          {pageRanges.map(({ page, label }) => (
            <button
              key={page}
              className={`director-pagination-button ${page === currentPage ? 'active' : ''}`}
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
