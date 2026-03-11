import { useMemo, useState, useEffect, useRef } from 'react'
import './DirectorRankings.css'
import { getCachedDirectorImage, getCachedPoster } from '../services/tmdb'

function DirectorRankings({ movies }) {
  const [directorImages, setDirectorImages] = useState({})
  const [moviePosters, setMoviePosters] = useState({})
  const [hoveredMovie, setHoveredMovie] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const directorsPerPage = 10
  const bayesianM = 5
  
  const { directorStats, globalAverageRating } = useMemo(() => {
    const stats = {}
    const ratedMovieRatings = []
    
    movies.forEach(movie => {
      const rating = movie['Your Rating'] || 0
      if (rating > 0) {
        ratedMovieRatings.push(rating)
      }
      
      const directors = movie.Directors
      
      if (!directors || directors === 'Unknown' || rating === 0) return
      
      // Split directors by comma and process each
      const directorList = directors.split(',').map(d => d.trim()).filter(Boolean)
      
      directorList.forEach(director => {
        if (!stats[director]) {
          stats[director] = {
            name: director,
            ratings: [],
            movies: [],
            totalMovies: 0,
            averageRating: 0,
            hitCount: 0,
            hitRate: 0,
            bayesianScore: 0,
            standardDeviation: 0
          }
        }
        
        stats[director].ratings.push(rating)
        stats[director].movies.push(movie)
        stats[director].totalMovies += 1
        if (rating >= 8) {
          stats[director].hitCount += 1
        }
      })
    })
    
    const globalAverage = ratedMovieRatings.length > 0
      ? ratedMovieRatings.reduce((sum, r) => sum + r, 0) / ratedMovieRatings.length
      : 0
    
    // Calculate averages and sort movies by rating
    Object.keys(stats).forEach(director => {
      const directorData = stats[director]
      const sum = directorData.ratings.reduce((a, b) => a + b, 0)
      directorData.averageRating = sum / directorData.ratings.length
      directorData.hitRate = directorData.totalMovies > 0
        ? directorData.hitCount / directorData.totalMovies
        : 0
      const variance = directorData.ratings.reduce((acc, rating) => {
        return acc + Math.pow(rating - directorData.averageRating, 2)
      }, 0) / directorData.ratings.length
      directorData.standardDeviation = Math.sqrt(variance)
      directorData.bayesianScore = (bayesianM * globalAverage + directorData.totalMovies * directorData.averageRating) / (bayesianM + directorData.totalMovies)
      // Sort movies by rating (highest first)
      directorData.movies.sort((a, b) => (b['Your Rating'] || 0) - (a['Your Rating'] || 0))
    })
    
    // Convert to array and sort by Bayesian weighted score
    const sortedDirectors = Object.values(stats)
      .filter(d => d.totalMovies > 0)
      .sort((a, b) => {
        if (b.bayesianScore !== a.bayesianScore) {
          return b.bayesianScore - a.bayesianScore
        }
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating
        }
        return b.totalMovies - a.totalMovies
      })
    
    return {
      directorStats: sortedDirectors,
      globalAverageRating: globalAverage
    }
  }, [movies])
  
  // Fetch movie posters for all directors' movies
  useEffect(() => {
    const fetchMoviePosters = async () => {
      const posters = {}
      const allMovies = new Set()
      
      // Collect all unique movies from all directors
      directorStats.forEach(director => {
        director.movies.forEach(movie => {
          const imdbId = movie.Const || (movie.URL ? movie.URL.split('/title/')[1]?.split('/')[0] : '')
          if (imdbId) {
            allMovies.add(imdbId)
          }
        })
      })
      
      // Fetch posters for all movies with progressive updates
      const movieArray = Array.from(allMovies)
      for (let i = 0; i < movieArray.length; i++) {
        const imdbId = movieArray[i]
        const posterUrl = await getCachedPoster(imdbId)
        if (posterUrl) {
          posters[imdbId] = posterUrl
          // Update state periodically to show posters as they load
          if (i % 5 === 0 || i === movieArray.length - 1) {
            setMoviePosters({ ...posters })
          }
        }
        // Small delay to avoid rate limiting
        if (i < movieArray.length - 1 && i % 10 === 0) {
          await new Promise(resolve => setTimeout(resolve, 100))
        }
      }
      
      setMoviePosters(posters)
    }
    
    if (directorStats.length > 0) {
      fetchMoviePosters()
    }
  }, [directorStats])

  // Fetch images for all directors
  useEffect(() => {
    const fetchImages = async () => {
      const images = {}
      const directorStatsArray = directorStats
      
      // Fetch images for each director (with a small delay to avoid rate limiting)
      for (let i = 0; i < directorStatsArray.length; i++) {
        const director = directorStatsArray[i]
        const imageUrl = await getCachedDirectorImage(director.name)
        if (imageUrl) {
          images[director.name] = imageUrl
          // Update state periodically to show images as they load
          if (i % 5 === 0 || i === directorStatsArray.length - 1) {
            setDirectorImages({ ...images })
          }
        }
        // Small delay to avoid rate limiting
        if (i < directorStatsArray.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100))
        }
      }
      
      setDirectorImages(images)
    }
    
    if (directorStats.length > 0) {
      fetchImages()
    }
  }, [directorStats])

  const totalPages = Math.ceil(directorStats.length / directorsPerPage)
  const indexOfFirstDirector = (currentPage - 1) * directorsPerPage
  const currentDirectors = directorStats.slice(
    indexOfFirstDirector,
    indexOfFirstDirector + directorsPerPage
  )
  const pageRanges = Array.from({ length: totalPages }, (_, index) => {
    const startRank = index * directorsPerPage + 1
    const endRank = Math.min(startRank + directorsPerPage - 1, directorStats.length)
    return { page: index + 1, label: `${startRank}-${endRank}` }
  })

  useEffect(() => {
    if (totalPages === 0) {
      setCurrentPage(1)
      return
    }
    setCurrentPage(prev => Math.min(prev, totalPages))
  }, [totalPages])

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
    if (rank === 1) return '🥇'
    if (rank === 2) return '🥈'
    if (rank === 3) return '🥉'
    return `#${rank}`
  }

  return (
    <div className="director-rankings" ref={listRef}>
      <div className="rankings-header">
        <div className="rankings-title-row">
          <h2>Director Rankings</h2>
          <div className="rankings-info">
            <button className="info-button" aria-label="How the rankings work">
              i
            </button>
            <div className="info-tooltip">
              <p className="tooltip-heading">Ranking formula</p>
              <p>
                Uses Bayesian weighted score: score = (m·μ + n·r̄)/(m + n),
                with μ = {globalAverageRating.toFixed(2)}, m = {bayesianM}, n = films rated for the director,
                r̄ = your average rating for them. Hit rate (≥8/10) is shown for context.
              </p>
            </div>
          </div>
        </div>
        <p className="rankings-subtitle">
          Rankings use Bayesian weighted scores (μ {globalAverageRating.toFixed(2)}, m = {bayesianM}) for fairness across {movies.length} rated titles
        </p>
      </div>
      
      <div className="rankings-list">
        {directorStats.length === 0 ? (
          <div className="no-directors">
            <p>No director data available</p>
          </div>
        ) : (
          currentDirectors.map((director, index) => {
            const avgRating = director.averageRating
            const weightedScore = director.bayesianScore
            const color = getRatingColor(weightedScore)
            const overallRank = indexOfFirstDirector + index + 1
            const hitRatePercent = Math.round(director.hitRate * 100)
            
            const directorImage = directorImages[director.name]
            
            return (
              <div key={director.name} className="director-item">
                <div className="director-item-top">
                  <div className="director-rank">
                    <span className="rank-badge">{getRankBadge(overallRank)}</span>
                  </div>
                  
                  <div className="director-image-container">
                    {directorImage ? (
                      <img 
                        src={directorImage} 
                        alt={director.name}
                        className="director-image"
                        onError={(e) => {
                          e.target.style.display = 'none'
                          e.target.nextElementSibling.style.display = 'flex'
                        }}
                      />
                    ) : null}
                    <div 
                      className="director-image-placeholder"
                      style={{ display: directorImage ? 'none' : 'flex' }}
                    >
                      <span className="director-initials">
                        {director.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                      </span>
                    </div>
                  </div>
                  
                  <div className="director-info">
                    <h3 className="director-name">{director.name}</h3>
                    <div className="director-meta">
                      <span className="director-movies">{director.totalMovies} {director.totalMovies === 1 ? 'movie' : 'movies'}</span>
                      <span className="director-separator">•</span>
                      <span className="director-rating-range">
                        Range: {Math.min(...director.ratings)} - {Math.max(...director.ratings)}
                      </span>
                      <span className="director-separator">•</span>
                      <span className="director-hit-rate">
                        Hit Rate: {hitRatePercent}%
                      </span>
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
                      <span className="rating-chip">Avg {avgRating.toFixed(2)}</span>
                      <span className="rating-chip">Hits {hitRatePercent}%</span>
                    </div>
                  </div>
                </div>
                
                <div className="director-movies-section">
                  <div className="director-movies-grid">
                    {director.movies.slice(0, 8).map((movie, movieIndex) => {
                      const imdbId = movie.Const || (movie.URL ? movie.URL.split('/title/')[1]?.split('/')[0] : '')
                      const posterUrl = moviePosters[imdbId]
                      const movieRating = movie['Your Rating'] || 0
                      const isHovered = hoveredMovie === `${director.name}-${movieIndex}`
                      
                      return (
                        <div
                          key={movie.Const || movieIndex}
                          className="director-movie-thumbnail"
                          onMouseEnter={() => setHoveredMovie(`${director.name}-${movieIndex}`)}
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
                              <div className="tooltip-rating">Rating: {movieRating}/10</div>
                              <div className="tooltip-year">{movie.Year || 'N/A'}</div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {director.movies.length > 8 && (
                      <div className="director-movie-more">
                        +{director.movies.length - 8} more
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {directorStats.length > directorsPerPage && (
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

export default DirectorRankings
