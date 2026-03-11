import { useMemo, useState, useEffect } from 'react'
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

  const handlePageChange = (page) => {
    setCurrentPage(page)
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

  return (
    <div className="director-rankings">
      <div className="dr-hero">
        <h2 className="dr-hero-title">
          <span>DIRECTOR</span>
          <span>RANKINGS</span>
        </h2>
        <p className="dr-hero-sub">
          BAYESIAN WEIGHTED SCORES — &#956; {globalAverageRating.toFixed(2)}, M = {bayesianM} — {movies.length} TITLES
        </p>
      </div>

      <div className="dr-list">
        {directorStats.length === 0 ? (
          <div className="no-directors">
            <p>No director data available</p>
          </div>
        ) : (
          currentDirectors.map((director, index) => {
            const avgRating = director.averageRating
            const weightedScore = director.bayesianScore
            const overallRank = indexOfFirstDirector + index + 1
            const hitRatePercent = Math.round(director.hitRate * 100)
            const directorImage = directorImages[director.name]

            return (
              <div key={director.name} className="dr-card">
                {overallRank > 3 && (
                  <span className="dr-card-watermark">{overallRank}</span>
                )}
                <div className="dr-card-upper">
                  <div className="dr-card-left">
                    <div className="dr-avatar-wrap">
                      {getMedal(overallRank)}
                      <div className="dr-avatar">
                        {directorImage ? (
                          <img
                            src={directorImage}
                            alt={director.name}
                            onError={(e) => {
                              e.target.style.display = 'none'
                              e.target.nextElementSibling.style.display = 'flex'
                            }}
                          />
                        ) : null}
                        <div
                          className="dr-avatar-fallback"
                          style={{ display: directorImage ? 'none' : 'flex' }}
                        >
                          {director.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                        </div>
                      </div>
                    </div>

                    <div className="dr-info">
                      <h3 className="dr-name"><span className="dr-rank">#{overallRank}</span> {director.name}</h3>
                      <p className="dr-meta">
                        {director.totalMovies} {director.totalMovies === 1 ? 'film' : 'films'} · Range: {Math.min(...director.ratings)}–{Math.max(...director.ratings)} · Hit Rate: {hitRatePercent}%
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
                    {director.movies.map((movie, movieIndex) => {
                      const imdbId = movie.Const || (movie.URL ? movie.URL.split('/title/')[1]?.split('/')[0] : '')
                      const posterUrl = moviePosters[imdbId]
                      const movieRating = movie['Your Rating'] || 0
                      const isHov = hoveredMovie === `${director.name}-${movieIndex}`

                      return (
                        <div
                          key={movie.Const || movieIndex}
                          className="dr-poster-thumb"
                          onMouseEnter={() => setHoveredMovie(`${director.name}-${movieIndex}`)}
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

      {directorStats.length > directorsPerPage && (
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

export default DirectorRankings
