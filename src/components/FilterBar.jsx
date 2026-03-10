import './FilterBar.css'

function FilterBar({ filters, setFilters, uniqueYears, uniqueGenres, uniqueTypes }) {
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  return (
    <div className="filter-bar">
      <div className="filter-group">
        <input
          type="text"
          placeholder="Search movies, directors, genres..."
          className="search-input"
          value={filters.search}
          onChange={(e) => handleFilterChange('search', e.target.value)}
        />
      </div>
      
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

      {(filters.rating !== 'all' || filters.year !== 'all' || 
        filters.genre !== 'all' || filters.type !== 'all' || filters.search) && (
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
          Clear Filters
        </button>
      )}
    </div>
  )
}

export default FilterBar

