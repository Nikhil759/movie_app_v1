import { useState, useEffect, useRef } from 'react'
import './FilterBar.css'

const INITIAL_FILTERS = {
  rating: 'all',
  year: 'all',
  genre: 'all',
  type: 'all',
  sortBy: 'date',
  search: ''
}

function FilterBar({ filters, setFilters, uniqueYears, uniqueGenres, uniqueTypes }) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [showFab, setShowFab] = useState(false)
  const mobileBarRef = useRef(null)

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const hasActiveFilters =
    filters.rating !== 'all' || filters.year !== 'all' ||
    filters.genre !== 'all' || filters.type !== 'all'

  const activeCount = [
    filters.rating !== 'all',
    filters.year !== 'all',
    filters.genre !== 'all',
    filters.type !== 'all'
  ].filter(Boolean).length

  useEffect(() => {
    if (sheetOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [sheetOpen])

  useEffect(() => {
    const el = mobileBarRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setShowFab(!entry.isIntersecting),
      { threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const filterDropdowns = (
    <>
      <div className="filter-group">
        <label>Rating</label>
        <select
          value={filters.rating}
          onChange={(e) => handleFilterChange('rating', e.target.value)}
          className="filter-select"
        >
          <option value="all">All Ratings</option>
          {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(rating => (
            <option key={rating} value={rating}>{rating} ⭐</option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label>Year</label>
        <select
          value={filters.year}
          onChange={(e) => handleFilterChange('year', e.target.value)}
          className="filter-select"
        >
          <option value="all">All Years</option>
          {uniqueYears.slice(0, 20).map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label>Genre</label>
        <select
          value={filters.genre}
          onChange={(e) => handleFilterChange('genre', e.target.value)}
          className="filter-select"
        >
          <option value="all">All Genres</option>
          {uniqueGenres.map(genre => (
            <option key={genre} value={genre}>{genre}</option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label>Type</label>
        <select
          value={filters.type}
          onChange={(e) => handleFilterChange('type', e.target.value)}
          className="filter-select"
        >
          <option value="all">All Types</option>
          {uniqueTypes.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label>Sort By</label>
        <select
          value={filters.sortBy}
          onChange={(e) => handleFilterChange('sortBy', e.target.value)}
          className="filter-select"
        >
          <option value="date">Date Rated</option>
          <option value="rating">Your Rating</option>
          <option value="year">Year</option>
          <option value="imdb">IMDb Rating</option>
          <option value="title">Title</option>
        </select>
      </div>
    </>
  )

  return (
    <>
      {/* ── Desktop: full inline bar ── */}
      <div className="filter-bar filter-bar--desktop">
        <div className="filter-group">
          <input
            type="text"
            placeholder="Search movies, directors, genres..."
            className="search-input"
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
          />
        </div>
        {filterDropdowns}
        {(hasActiveFilters || filters.search) && (
          <button
            className="clear-filters"
            onClick={() => setFilters(INITIAL_FILTERS)}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* ── Mobile: compact bar + bottom sheet ── */}
      <div className="filter-bar filter-bar--mobile" ref={mobileBarRef}>
        <input
          type="text"
          placeholder="Search..."
          className="search-input"
          value={filters.search}
          onChange={(e) => handleFilterChange('search', e.target.value)}
        />
        <button
          className={`filter-sheet-trigger ${hasActiveFilters ? 'filter-sheet-trigger--active' : ''}`}
          onClick={() => setSheetOpen(true)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="8" y1="12" x2="20" y2="12" />
            <line x1="12" y1="18" x2="20" y2="18" />
          </svg>
          {activeCount > 0 && <span className="filter-badge">{activeCount}</span>}
        </button>
      </div>

      {/* ── Floating filter button (mobile, visible only when top bar is off-screen) ── */}
      {!sheetOpen && showFab && (
        <button
          className={`filter-fab ${hasActiveFilters ? 'filter-fab--active' : ''}`}
          onClick={() => setSheetOpen(true)}
          aria-label="Open filters"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="8" y1="12" x2="20" y2="12" />
            <line x1="12" y1="18" x2="20" y2="18" />
          </svg>
          {activeCount > 0 && <span className="filter-badge">{activeCount}</span>}
        </button>
      )}

      {/* ── Bottom sheet overlay ── */}
      {sheetOpen && (
        <div className="filter-sheet-overlay" onClick={() => setSheetOpen(false)}>
          <div className="filter-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="filter-sheet-header">
              <h3>Filters & Sort</h3>
              <button className="filter-sheet-close" onClick={() => setSheetOpen(false)}>✕</button>
            </div>

            <div className="filter-sheet-body">
              {filterDropdowns}
            </div>

            <div className="filter-sheet-footer">
              {hasActiveFilters && (
                <button
                  className="filter-sheet-clear"
                  onClick={() => { setFilters(INITIAL_FILTERS); setSheetOpen(false) }}
                >
                  Clear all
                </button>
              )}
              <button
                className="filter-sheet-apply"
                onClick={() => setSheetOpen(false)}
              >
                Show results
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default FilterBar
