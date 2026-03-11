import { useState, useEffect } from 'react'
import Papa from 'papaparse'
import './App.css'
import LandingPage from './components/LandingPage'
import MovieCard from './components/MovieCard'
import FilterBar from './components/FilterBar'
import Header from './components/Header'
import Pagination from './components/Pagination'
import TabNavigation from './components/TabNavigation'
import DirectorRankings from './components/DirectorRankings'
import ActorRankings from './components/ActorRankings'
import CinemaInsights from './components/CinemaInsights'
import { useAuth } from './hooks/useAuth'
import { useTheme } from './hooks/useTheme'

const normalizeMovie = (movie) => ({
  ...movie,
  'Your Rating': parseInt(movie['Your Rating']) || 0,
  Year: parseInt(movie.Year) || 0,
  'IMDb Rating': parseFloat(movie['IMDb Rating']) || 0,
  'Runtime (mins)': parseInt(movie['Runtime (mins)']) || 0,
  'Num Votes': parseInt(movie['Num Votes']) || 0,
  'Date Rated': movie['Date Rated'] || ''
})

function App() {
  const { user, loading: authLoading, signInWithGoogle, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [view, setView] = useState('landing')
  const [csvName, setCsvName] = useState(null)
  const [movies, setMovies] = useState([])
  const [filteredMovies, setFilteredMovies] = useState([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('movies')
  const [currentPage, setCurrentPage] = useState(1)
  const [moviesPerPage] = useState(24)
  const [filters, setFilters] = useState({
    rating: 'all',
    year: 'all',
    genre: 'all',
    type: 'all',
    sortBy: 'date',
    search: ''
  })

  const loadDemoData = async () => {
    setLoading(true)
    try {
      let dataset = null

      try {
        const response = await fetch('/api/movies')
        if (!response.ok) throw new Error('API unavailable')
        const data = await response.json()
        const movieList = Array.isArray(data) ? data : data.movies
        if (!movieList) throw new Error('Malformed API response')
        dataset = movieList.map(normalizeMovie)
      } catch (error) {
        console.warn('Falling back to CSV load:', error.message)
      }

      if (!dataset) {
        const response = await fetch('/movie_ratings.csv')
        const csvText = await response.text()
        dataset = await new Promise((resolve, reject) => {
          Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
            complete: ({ data }) => resolve(data.map(normalizeMovie)),
            error: reject
          })
        })
      }

      setMovies(dataset)
      setFilteredMovies(dataset)
      setCsvName('movie_ratings.csv')
      setView('dashboard')
    } catch (error) {
      console.error('Error loading movies:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleUpload = (file) => {
    setLoading(true)
    setCsvName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      Papa.parse(e.target.result, {
        header: true,
        skipEmptyLines: true,
        complete: ({ data }) => {
          const normalized = data.map(normalizeMovie)
          setMovies(normalized)
          setFilteredMovies(normalized)
          setActiveTab('movies')
          setCurrentPage(1)
          setView('dashboard')
          setLoading(false)
        },
        error: () => setLoading(false)
      })
    }
    reader.readAsText(file)
  }

  const handleReturnHome = () => {
    setView('landing')
    setMovies([])
    setFilteredMovies([])
    setCsvName(null)
    setActiveTab('movies')
    setCurrentPage(1)
    setFilters({
      rating: 'all',
      year: 'all',
      genre: 'all',
      type: 'all',
      sortBy: 'date',
      search: ''
    })
  }

  useEffect(() => {
    let filtered = [...movies]

    if (filters.search) {
      const searchLower = filters.search.toLowerCase()
      filtered = filtered.filter(movie =>
        movie.Title?.toLowerCase().includes(searchLower) ||
        movie.Directors?.toLowerCase().includes(searchLower) ||
        movie.Genres?.toLowerCase().includes(searchLower)
      )
    }

    if (filters.rating !== 'all') {
      const ratingNum = parseInt(filters.rating)
      filtered = filtered.filter(movie => movie['Your Rating'] === ratingNum)
    }

    if (filters.year !== 'all') {
      filtered = filtered.filter(movie => movie.Year === parseInt(filters.year))
    }

    if (filters.genre !== 'all') {
      filtered = filtered.filter(movie =>
        movie.Genres?.includes(filters.genre)
      )
    }

    if (filters.type !== 'all') {
      filtered = filtered.filter(movie =>
        movie['Title Type']?.toLowerCase().includes(filters.type.toLowerCase())
      )
    }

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

  const totalPages = Math.ceil(filteredMovies.length / moviesPerPage)
  const indexOfLastMovie = currentPage * moviesPerPage
  const indexOfFirstMovie = indexOfLastMovie - moviesPerPage
  const currentMovies = filteredMovies.slice(indexOfFirstMovie, indexOfLastMovie)

  const handlePageChange = (page) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setCurrentPage(1)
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

  if (view === 'landing') {
    return (
      <LandingPage
        onUpload={handleUpload}
        onViewDemo={loadDemoData}
        user={user}
        authLoading={authLoading}
        signInWithGoogle={signInWithGoogle}
        signOut={signOut}
        theme={theme}
        toggleTheme={toggleTheme}
      />
    )
  }

  return (
    <div className="app">
      <Header
        stats={stats}
        movies={movies}
        csvName={csvName}
        onSwitchFile={handleUpload}
        onReturnHome={handleReturnHome}
        theme={theme}
        toggleTheme={toggleTheme}
      />
      <CinemaInsights movies={movies} userId={user?.id} />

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
