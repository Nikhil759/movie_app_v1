import './TabNavigation.css'

function TabNavigation({ activeTab, onTabChange }) {
  return (
    <div className="tab-navigation">
      <button
        className={`tab-button ${activeTab === 'movies' ? 'active' : ''}`}
        onClick={() => onTabChange('movies')}
      >
        All Movies
      </button>
      <button
        className={`tab-button ${activeTab === 'directors' ? 'active' : ''}`}
        onClick={() => onTabChange('directors')}
      >
        Directorwise Ratings
      </button>
      <button
        className={`tab-button ${activeTab === 'actors' ? 'active' : ''}`}
        onClick={() => onTabChange('actors')}
      >
        Actorwise Ratings
      </button>
    </div>
  )
}

export default TabNavigation
