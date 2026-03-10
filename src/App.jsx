import { useState, useEffect, useCallback } from 'react'
import Papa from 'papaparse'
import './App.css'
import MovieCard from './components/MovieCard'
import FilterBar from './components/FilterBar'
import Header from './components/Header'
import Pagination from './components/Pagination'
import TabNavigation from './components/TabNavigation'
import DirectorRankings from './components/DirectorRankings'
import ActorRankings from './components/ActorRankings'
import CsvUpload from './components/CsvUpload'
import LandingPage from './components/LandingPage'

function App() {
  const [movies, setMovies] = useState([])
  const [filteredMovies, setFilteredMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [showLanding, setShowLanding] = useState(false)
  const [activeTab, setActiveTab] = useState('movies')
  const [userCsvName, setUserCsvName] = useState(() => localStorage.getItem('userCsvName') || null)
  const [currentPage, setCurrentPage] = useState(1)
  const [moviesPerPage] = useState(24) // Number of movies per page (3 rows of 8)
  const [filters, setFilters] = useState({
    rating: 'all',
    year: 'all',
    genre: 'all',
    type: 'all',
    sortBy: 'date',
    search: ''
  })

  const normalizeMovie = (movie) => ({
    ...movie,
    'Your Rating': parseInt(movie['Your Rating']) || 0,
    Year: parseInt(movie.Year) || 0,
    'IMDb Rating': parseFloat(movie['IMDb Rating']) || 0,
    'Runtime (mins)': parseInt(movie['Runtime (mins)']) || 0,
    'Num Votes': parseInt(movie['Num Votes']) || 0,
    'Date Rated': movie['Date Rated'] || ''
  })

  const parseCsvText = (csvText) =>
    new Promise((resolve, reject) => {
      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        complete: ({ data }) => resolve(data.map(normalizeMovie)),
        error: reject
      })
    })

  const applyDataset = useCallback((dataset) => {
    setMovies(dataset)
    setFilteredMovies(dataset)
    setCurrentPage(1)
    setLoading(false)
  }, [])

  // On mount — load saved CSV or show landing page
  useEffect(() => {
    const init = async () => {
      try {
        const savedCsv = localStorage.getItem('userCsvText')
        if (savedCsv) {
          const dataset = await parseCsvText(savedCsv)
          applyDataset(dataset)
        } else {
          // No saved CSV — show landing page
          setShowLanding(true)
          setLoading(false)
        }
      } catch (error) {
        console.error('Error on init:', error)
        setShowLanding(true)
        setLoading(false)
      }
    }
    init()
  }, [])

  const handleFileUpload = useCallback(async (file) => {
    try {
      setLoading(true)
      setShowLanding(false)
      const text = await file.text()
      const dataset = await parseCsvText(text)
      localStorage.setItem('userCsvText', text)
      localStorage.setItem('userCsvName', file.name)
      setUserCsvName(file.name)
      applyDataset(dataset)
    } catch (error) {
      console.error('Error parsing uploaded CSV:', error)
      setLoading(false)
      setShowLanding(true)
    }
  }, [applyDataset])

  // Load the built-in demo list (owner's ratings)
  const handleViewDemo = useCallback(async () => {
    try {
      setLoading(true)
      setShowLanding(false)
      const response = await fetch('/movie_ratings.csv')
      const csvText = await response.text()
      const dataset = await parseCsvText(csvText)
      // Don't persist demo to localStorage — always ask on next visit
      setUserCsvName(null)
      applyDataset(dataset)
    } catch (error) {
      console.error('Error loading demo:', error)
      setLoading(false)
      setShowLanding(true)
    }
  }, [applyDataset])

  // Return to landing page (clears user data)
  const handleClearCsv = useCallback(() => {
    localStorage.removeItem('userCsvText')
    localStorage.removeItem('userCsvName')
    setUserCsvName(null)
    setMovies([])
    setFilteredMovies([])
    setShowLanding(true)
  }, [])

  useEffect(() => {
    let filtered = [...movies]

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase()
      filtered = filtered.filter(movie => 
        movie.Title?.toLowerCase().includes(searchLower) ||
        movie.Directors?.toLowerCase().includes(searchLower) ||
        movie.Genres?.toLowerCase().includes(searchLower)
      )
    }

    // Rating filter
    if (filters.rating !== 'all') {
      const ratingNum = parseInt(filters.rating)
      filtered = filtered.filter(movie => movie['Your Rating'] === ratingNum)
    }

    // Year filter
    if (filters.year !== 'all') {
      filtered = filtered.filter(movie => movie.Year === parseInt(filters.year))
    }

    // Genre filter
    if (filters.genre !== 'all') {
      filtered = filtered.filter(movie => 
        movie.Genres?.includes(filters.genre)
      )
    }

    // Type filter
    if (filters.type !== 'all') {
      filtered = filtered.filter(movie => 
        movie['Title Type']?.toLowerCase().includes(filters.type.toLowerCase())
      )
    }

    // Sorting
    filtered.sort((a, b) => {
      switch (filters.sortBy) {
        case 'rating':
          return b['Your Rating'] - a['Your Rating']
        case 'year':
          return b.Year - a.Year
        case 'imdb':
          return b['IMDb Rating'] - a['IMDb Rating']
        case 'title':
          return (a.Title || '').localeCompare(b.Title || '')
        case 'date':
        default:
          return new Date(b['Date Rated']) - new Date(a['Date Rated'])
      }
    })

    setFilteredMovies(filtered)
    // Reset to page 1 when filters change
    setCurrentPage(1)
  }, [movies, filters])

  const getUniqueValues = (key) => {
    const values = movies.map(m => m[key]).filter(Boolean)
    if (key === 'Genres') {
      const allGenres = values.flatMap(g => g.split(', '))
      return [...new Set(allGenres)].sort()
    }
    return [...new Set(values)].sort((a, b) => {
      if (typeof a === 'number') return b - a
      return a.localeCompare(b)
    })
  }

  const getRatingStats = () => {
    const stats = {
      total: movies.length,
      byRating: {}
    }
    movies.forEach(movie => {
      const rating = movie['Your Rating']
      stats.byRating[rating] = (stats.byRating[rating] || 0) + 1
    })
    return stats
  }

  const stats = getRatingStats()

  // Calculate pagination
  const totalPages = Math.ceil(filteredMovies.length / moviesPerPage)
  const indexOfLastMovie = currentPage * moviesPerPage
  const indexOfFirstMovie = indexOfLastMovie - moviesPerPage
  const currentMovies = filteredMovies.slice(indexOfFirstMovie, indexOfLastMovie)

  const handlePageChange = (page) => {
    setCurrentPage(page)
    // Scroll to top of movies grid
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setCurrentPage(1)
    // Scroll to top when switching tabs
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading your movie ratings...</p>
      </div>
    )
  }

  if (showLanding) {
    return <LandingPage onUpload={handleFileUpload} onViewDemo={handleViewDemo} />
  }

  return (
    <div className="app">
      <Header stats={stats} movies={movies} />
      <CsvUpload csvName={userCsvName} onUpload={handleFileUpload} onClear={handleClearCsv} />
      <TabNavigation activeTab={activeTab} onTabChange={handleTabChange} />
      
      {activeTab === 'movies' ? (
        <>
          <FilterBar 
            filters={filters} 
            setFilters={setFilters}
            uniqueYears={getUniqueValues('Year')}
            uniqueGenres={getUniqueValues('Genres')}
            uniqueTypes={getUniqueValues('Title Type')}
          />
          <main className="main-content">
            <div className="movies-grid">
              {filteredMovies.length === 0 ? (
                <div className="no-results">
                  <h2>No movies found</h2>
                  <p>Try adjusting your filters</p>
                </div>
              ) : (
                currentMovies.map((movie, index) => (
                  <MovieCard key={movie.Const || index} movie={movie} />
                ))
              )}
            </div>
            
            {filteredMovies.length > 0 && (
              <div className="pagination-info">
                <span className="pagination-text">
                  Showing {indexOfFirstMovie + 1}-{Math.min(indexOfLastMovie, filteredMovies.length)} of {filteredMovies.length} movies
                </span>
              </div>
            )}
            
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            )}
          </main>
        </>
      ) : activeTab === 'directors' ? (
        <main className="main-content">
          <DirectorRankings movies={movies} />
        </main>
      ) : (
        <main className="main-content">
          <ActorRankings movies={movies} />
        </main>
      )}
    </div>
  )
}

export default App
