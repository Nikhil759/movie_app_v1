import { useState, useEffect } from 'react'
import './MovieCard.css'
import { getCachedPoster } from '../services/tmdb'

function MovieCard({ movie }) {
  const [isHovered, setIsHovered] = useState(false)
  const [posterUrl, setPosterUrl] = useState(null)
  const [isLoadingPoster, setIsLoadingPoster] = useState(true)
  
  const rating = movie['Your Rating'] || 0
  const imdbRating = movie['IMDb Rating'] || 0
  const year = movie.Year || 'N/A'
  const genres = movie.Genres ? movie.Genres.split(', ').slice(0, 2).join(', ') : ''
  const type = movie['Title Type'] || 'Movie'
  const runtime = movie['Runtime (mins)'] || 0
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

  const getRatingColor = (rating) => {
    if (rating >= 9) return '#00ff00'
    if (rating >= 8) return '#66ff00'
    if (rating >= 7) return '#ccff00'
    if (rating >= 6) return '#ffcc00'
    if (rating >= 5) return '#ff9900'
    if (rating >= 4) return '#ff6600'
    if (rating >= 3) return '#ff3300'
    if (rating >= 2) return '#ff0000'
    return '#cc0000'
  }

  const getRatingLabel = (rating) => {
    if (rating >= 9) return 'Excellent'
    if (rating >= 8) return 'Great'
    if (rating >= 7) return 'Good'
    if (rating >= 6) return 'Decent'
    if (rating >= 5) return 'Average'
    if (rating >= 4) return 'Below Average'
    if (rating >= 3) return 'Poor'
    if (rating >= 2) return 'Very Poor'
    return 'Terrible'
  }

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
              // Fallback to placeholder if image fails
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
        <div className="rating-badge" style={{ backgroundColor: getRatingColor(rating) }}>
          {rating}
        </div>
      </div>
      
      <div className={`movie-info ${isHovered ? 'expanded' : ''}`}>
        <h3 className="movie-title">{movie.Title}</h3>
        <div className="movie-meta">
          <span className="movie-year">{year}</span>
          {runtime > 0 && <span className="movie-runtime">{runtime} min</span>}
          <span className="movie-type">{type}</span>
        </div>
        
        {isHovered && (
          <div className="movie-details">
            <div className="rating-info">
              <div className="your-rating">
                <span className="rating-label">Your Rating:</span>
                <span className="rating-value" style={{ color: getRatingColor(rating) }}>
                  {rating}/10 - {getRatingLabel(rating)}
                </span>
              </div>
              <div className="imdb-rating">
                <span className="rating-label">IMDb:</span>
                <span className="rating-value">{imdbRating.toFixed(1)}/10</span>
              </div>
            </div>
            
            {genres && (
              <div className="movie-genres">
                {genres.split(', ').map((genre, idx) => (
                  <span key={idx} className="genre-tag">{genre}</span>
                ))}
              </div>
            )}
            
            {directors && directors !== 'Unknown' && (
              <div className="movie-directors">
                <span className="directors-label">Director:</span>
                <span className="directors-value">{directors.split(',')[0]}</span>
              </div>
            )}
            
            {movie['Date Rated'] && (
              <div className="date-rated">
                Rated on: {new Date(movie['Date Rated']).toLocaleDateString()}
              </div>
            )}
            
            {movie.URL && (
              <a 
                href={movie.URL} 
                target="_blank" 
                rel="noopener noreferrer"
                className="imdb-button"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="imdb-icon">IMDb</span>
                <span className="imdb-text">View on IMDb</span>
              </a>
            )}
          </div>
        )}
        
        {!isHovered && movie.URL && (
          <a 
            href={movie.URL} 
            target="_blank" 
            rel="noopener noreferrer"
            className="imdb-button imdb-button-mini"
            onClick={(e) => e.stopPropagation()}
            title="View on IMDb"
          >
            <span className="imdb-icon">IMDb</span>
          </a>
        )}
      </div>
    </div>
  )
}

export default MovieCard

