import './FilterBar.css'

function FilterBar({ filters, setFilters, uniqueYears, uniqueGenres, uniqueTypes }) {
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const sortLabels = { date: 'Date Added', rating: 'Your Rating', year: 'Year', imdb: 'IMDb Rating', title: 'Title' }
  const hasActiveFilters = filters.rating !== 'all' || filters.year !== 'all' ||
    filters.genre !== 'all' || filters.type !== 'all' || filters.search

  return (
    <div className="filter-bar">
      <div className="search-wrap">
        <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          placeholder="Search titles, directors, genres..."
          className="search-input"
          value={filters.search}
          onChange={(e) => handleFilterChange('search', e.target.value)}
        />
      </div>

      <div className="filter-selects">
        <div className="select-wrap">
          <span className="select-prefix">Sort:</span>
          <select
            value={filters.sortBy}
            onChange={(e) => handleFilterChange('sortBy', e.target.value)}
            className="filter-select"
          >
            {Object.entries(sortLabels).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </div>

        <div className="select-wrap">
          <span className="select-prefix">Genre:</span>
          <select
            value={filters.genre}
            onChange={(e) => handleFilterChange('genre', e.target.value)}
            className="filter-select"
          >
            <option value="all">All</option>
            {uniqueGenres.map(genre => (
              <option key={genre} value={genre}>{genre}</option>
            ))}
          </select>
        </div>

        <div className="select-wrap">
          <span className="select-prefix">Rating:</span>
          <select
            value={filters.rating}
            onChange={(e) => handleFilterChange('rating', e.target.value)}
            className="filter-select"
          >
            <option value="all">All</option>
            {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        <div className="select-wrap">
          <span className="select-prefix">Year:</span>
          <select
            value={filters.year}
            onChange={(e) => handleFilterChange('year', e.target.value)}
            className="filter-select"
          >
            <option value="all">All</option>
            {uniqueYears.slice(0, 20).map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>

        <div className="select-wrap">
          <span className="select-prefix">Type:</span>
          <select
            value={filters.type}
            onChange={(e) => handleFilterChange('type', e.target.value)}
            className="filter-select"
          >
            <option value="all">All</option>
            {uniqueTypes.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </div>
      </div>

      {hasActiveFilters && (
        <button
          className="clear-filters"
          onClick={() => setFilters({
            rating: 'all',
            year: 'all',
            genre: 'all',
            type: 'all',
            sortBy: 'date',
            search: ''
          })}
        >
          Clear
        </button>
      )}
    </div>
  )
}

export default FilterBar

