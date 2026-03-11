import { useRef, useState } from 'react'
import './LandingPage.css'

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.658 14.013 17.64 11.706 17.64 9.2z"/>
    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
    <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"/>
  </svg>
)

const STEPS = [
  {
    number: '01',
    icon: '🎬',
    title: 'Rate on IMDb',
    body: 'Rate any movie or TV show on IMDb. Your ratings build up over time automatically.'
  },
  {
    number: '02',
    icon: '📥',
    title: 'Export your list',
    body: 'Go to imdb.com/list/ratings → three-dot menu → Export. You\'ll get a CSV file.'
  },
  {
    number: '03',
    icon: '✨',
    title: 'See your rankings',
    body: 'Upload the CSV here and instantly get ranked lists of your movies, directors and actors.'
  }
]

function LandingPage({ onUpload, onViewDemo, user, authLoading, signInWithGoogle, signOut, theme, toggleTheme }) {
  const inputRef = useRef()
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState(null)

  const handleFile = (file) => {
    if (!file) return
    if (!file.name.endsWith('.csv')) {
      setError('Please upload a .csv file exported from IMDb.')
      return
    }
    setError(null)
    onUpload(file)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false)
    }
  }

  const handleInputChange = (e) => {
    handleFile(e.target.files[0])
    e.target.value = ''
  }

  return (
    <div className="landing">
      {/* ── Navbar ── */}
      <nav className="landing-navbar">
        <div className="landing-navbar-left">
          <span className="logo">CINELOG</span>
          <span className="logo-dot"></span>
        </div>
        <div className="landing-navbar-right">
          <button className="landing-navbar-icon" type="button" aria-label="Toggle theme" onClick={toggleTheme}>
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            )}
          </button>
          {!authLoading && (
            <>
              {user ? (
                <div className="landing-auth-user">
                  {user.user_metadata?.avatar_url ? (
                    <img
                      src={user.user_metadata.avatar_url}
                      alt={user.user_metadata?.full_name || user.email}
                      className="landing-auth-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="landing-auth-avatar landing-auth-avatar--initials">
                      {(user.user_metadata?.full_name || user.email || '?')[0].toUpperCase()}
                    </div>
                  )}
                  <span className="landing-auth-name">
                    {user.user_metadata?.full_name || user.email}
                  </span>
                  <button className="landing-auth-signout" onClick={signOut}>
                    Sign out
                  </button>
                </div>
              ) : (
                <button className="landing-auth-signin" onClick={signInWithGoogle}>
                  Sign in with Google
                </button>
              )}
            </>
          )}
        </div>
      </nav>

      {/* ── Hero ── */}
      <div className="landing-content">
        <div className="landing-hero">
          <h1 className="landing-title">
            YOUR FILMS.<br />
            YOUR DATA.<br />
            YOUR TASTE.
          </h1>
          <p className="landing-subtitle">
            Upload your IMDb ratings export and get a complete analytics
            breakdown of your cinema personality.
          </p>
        </div>

        {/* ── Upload zone ── */}
        <div
          className={`landing-dropzone ${isDragging ? 'landing-dropzone--dragging' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => inputRef.current.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && inputRef.current.click()}
          aria-label="Upload IMDb ratings CSV"
        >
          <div className="dropzone-icon-circle">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <p className="dropzone-primary">
            {isDragging ? 'Drop your CSV here' : 'Drop your IMDb CSV here'}
          </p>
          <p className="dropzone-secondary">or click to browse files</p>

          {error && <p className="dropzone-error">{error}</p>}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          style={{ display: 'none' }}
          onChange={handleInputChange}
        />

        {/* ── Feature cards ── */}
        <div className="landing-features">
          <div className="landing-feature-card">
            <h3>{STEPS[0].number === '01' ? '371 films analysed' : STEPS[0].title}</h3>
            <p>Your complete history</p>
          </div>
          <div className="landing-feature-card">
            <h3>Director rankings</h3>
            <p>Bayesian weighted</p>
          </div>
          <div className="landing-feature-card">
            <h3>Taste portrait</h3>
            <p>AI narrative analysis</p>
          </div>
        </div>

        {/* ── Demo link ── */}
        <div className="landing-demo">
          <button className="demo-btn" onClick={onViewDemo}>
            Browse a sample list instead →
          </button>
        </div>

        {/* ── Export instructions ── */}
        <details className="landing-instructions">
          <summary>How to export your IMDb ratings</summary>
          <ol>
            <li>Sign in to <a href="https://imdb.com" target="_blank" rel="noopener noreferrer">imdb.com</a></li>
            <li>Go to <strong>Your ratings</strong> (profile → Your ratings)</li>
            <li>Click the <strong>three-dot menu (⋯)</strong> near the top of the page</li>
            <li>Select <strong>Export</strong> — a CSV file will download</li>
            <li>Upload that file here</li>
          </ol>
        </details>
      </div>
    </div>
  )
}

export default LandingPage
