import './TabNavigation.css'

function TabNavigation({ activeTab, onTabChange }) {
  return (
    <nav className="tab-navigation">
      <button
        className={`tab-button ${activeTab === 'movies' ? 'active' : ''}`}
        onClick={() => onTabChange('movies')}
      >
        Dashboard
      </button>
      <button
        className={`tab-button ${activeTab === 'directors' ? 'active' : ''}`}
        onClick={() => onTabChange('directors')}
      >
        Directors
      </button>
      <button
        className={`tab-button ${activeTab === 'actors' ? 'active' : ''}`}
        onClick={() => onTabChange('actors')}
      >
        Actors
      </button>
    </nav>
  )
}

export default TabNavigation
