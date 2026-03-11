import { useState, useEffect, useRef } from 'react'
import TabNavigation from './TabNavigation'
import FilterBar from './FilterBar'
import MovieCard from './MovieCard'
import Pagination from './Pagination'
import DirectorRankings from './DirectorRankings'
import ActorRankings from './ActorRankings'

const MOVIES_PER_PAGE = 24

const INITIAL_FILTERS = {
  rating: 'all',
  year: 'all',
  genre: 'all',
  type: 'all',
  sortBy: 'date',
  search: ''
}

function DashboardView({ movies }) {
  const [filteredMovies, setFilteredMovies] = useState(movies)
  const [activeTab, setActiveTab] = useState('movies')
  const [currentPage, setCurrentPage] = useState(1)
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const listTopRef = useRef(null)

  // Re-apply filters whenever source movies change (new CSV) or filters change.
  // Also resets to page 1 both times.
  useEffect(() => {
    let filtered = [...movies]

    if (filters.search) {
      const s = filters.search.toLowerCase()
      filtered = filtered.filter(m =>
        m.Title?.toLowerCase().includes(s) ||
        m.Directors?.toLowerCase().includes(s) ||
        m.Genres?.toLowerCase().includes(s)
      )
    }

    if (filters.rating !== 'all') {
      filtered = filtered.filter(m => m['Your Rating'] === parseInt(filters.rating))
    }

    if (filters.year !== 'all') {
      filtered = filtered.filter(m => m.Year === parseInt(filters.year))
    }

    if (filters.genre !== 'all') {
      filtered = filtered.filter(m => m.Genres?.includes(filters.genre))
    }

    if (filters.type !== 'all') {
      filtered = filtered.filter(m =>
        m['Title Type']?.toLowerCase().includes(filters.type.toLowerCase())
      )
    }

    filtered.sort((a, b) => {
      switch (filters.sortBy) {
        case 'rating': return b['Your Rating'] - a['Your Rating']
        case 'year':   return b.Year - a.Year
        case 'imdb':   return b['IMDb Rating'] - a['IMDb Rating']
        case 'title':  return (a.Title || '').localeCompare(b.Title || '')
        default:       return new Date(b['Date Rated']) - new Date(a['Date Rated'])
      }
    })

    setFilteredMovies(filtered)
    setCurrentPage(1)
  }, [movies, filters])

  const getUniqueValues = (key) => {
    const values = movies.map(m => m[key]).filter(Boolean)
    if (key === 'Genres') {
      return [...new Set(values.flatMap(g => g.split(', ')))].sort()
    }
    return [...new Set(values)].sort((a, b) =>
      typeof a === 'number' ? b - a : a.localeCompare(b)
    )
  }

  const totalPages = Math.ceil(filteredMovies.length / MOVIES_PER_PAGE)
  const indexOfLast  = currentPage * MOVIES_PER_PAGE
  const indexOfFirst = indexOfLast - MOVIES_PER_PAGE
  const currentMovies = filteredMovies.slice(indexOfFirst, indexOfLast)

  const scrollToList = () => {
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handlePageChange = (page) => {
    setCurrentPage(page)
    scrollToList()
  }

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setCurrentPage(1)
    scrollToList()
  }

  return (
    <>
      <div ref={listTopRef} />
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
                  Showing {indexOfFirst + 1}–{Math.min(indexOfLast, filteredMovies.length)} of {filteredMovies.length} movies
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
    </>
  )
}

export default DashboardView
