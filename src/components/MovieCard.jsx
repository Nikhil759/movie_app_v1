import { useState, useEffect } from 'react'
import './MovieCard.css'
import { getCachedPoster } from '../services/tmdb'

function MovieCard({ movie }) {
  const [isHovered, setIsHovered] = useState(false)
  const [posterUrl, setPosterUrl] = useState(null)
  const [isLoadingPoster, setIsLoadingPoster] = useState(true)
  
  const rating = movie['Your Rating'] || 0
  const directors = movie.Directors || 'Unknown'
  
  // Get IMDb ID from Const or URL
  const imdbId = movie.Const || (movie.URL ? movie.URL.split('/title/')[1]?.split('/')[0] : '')
  
  // Fetch poster from TMDB
  useEffect(() => {
    if (!imdbId) {
      setIsLoadingPoster(false)
      return
    }
    
    setIsLoadingPoster(true)
    getCachedPoster(imdbId)
      .then(url => {
        setPosterUrl(url)
        setIsLoadingPoster(false)
      })
      .catch(() => {
        setIsLoadingPoster(false)
      })
  }, [imdbId])

  const getBadgeColor = (r) => {
    if (r >= 9) return '#22C55E'
    if (r >= 7) return '#84CC16'
    if (r >= 5) return '#F97316'
    return '#EF4444'
  }

  const formattedDate = movie['Date Rated']
    ? new Date(movie['Date Rated']).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : null

  return (
    <div
      className="movie-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="movie-poster">
        {isLoadingPoster && (
          <div className="poster-loading">
            <div className="loading-spinner-small"></div>
          </div>
        )}
        {posterUrl && !isLoadingPoster ? (
          <img
            src={posterUrl}
            alt={movie.Title}
            onError={(e) => {
              e.target.style.display = 'none'
              e.target.nextElementSibling.style.display = 'flex'
            }}
          />
        ) : null}
        <div
          className="poster-placeholder"
          style={{ display: (posterUrl && !isLoadingPoster) ? 'none' : (isLoadingPoster ? 'none' : 'flex') }}
        >
          <div className="poster-initials">
            {movie.Title?.split(' ').map(word => word[0]).join('').substring(0, 2).toUpperCase() || 'MV'}
          </div>
          <div className="poster-title">{movie.Title}</div>
        </div>

        <div className="rating-badge" style={{ '--badge-color': getBadgeColor(rating) }}>
          {rating}
        </div>

        <div className={`card-overlay ${isHovered ? 'visible' : ''}`}>
          <div className="overlay-content">
            {directors && directors !== 'Unknown' && (
              <p className="overlay-director">{directors.split(',')[0]}</p>
            )}
            {formattedDate && (
              <p className="overlay-date">Rated: {formattedDate}</p>
            )}
            <div className="overlay-actions">
              <span className="overlay-imdb-badge">IMDb</span>
              {movie.URL && (
                <a
                  href={movie.URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="overlay-imdb-btn"
                  onClick={(e) => e.stopPropagation()}
                >
                  View on IMDb
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default MovieCard

