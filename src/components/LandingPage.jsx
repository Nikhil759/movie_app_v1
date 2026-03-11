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

function LandingPage({ onUpload, onViewDemo, user, authLoading, signInWithGoogle, signOut }) {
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
      {/* Background glow */}
      <div className="landing-glow" />

      {!authLoading && (
        <div className="landing-auth">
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
              <GoogleIcon />
              Sign in with Google
            </button>
          )}
        </div>
      )}

      <div className="landing-content">

        {/* ── Brand ── */}
        <div className="landing-brand">
          <span className="landing-eyebrow">Cinematic logbook</span>
          <h1 className="landing-title">
            Your IMDb ratings,<br />
            <span className="landing-title-accent">beautifully ranked.</span>
          </h1>
          <p className="landing-subtitle">
            Upload your IMDb export and instantly get Bayesian-ranked lists of your movies,
            directors and actors — all in one place.
          </p>
        </div>

        {/* ── Steps ── */}
        <div className="landing-steps">
          {STEPS.map((step) => (
            <div className="landing-step" key={step.number}>
              <div className="step-number">{step.number}</div>
              <div className="step-icon">{step.icon}</div>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-body">{step.body}</p>
            </div>
          ))}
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
          <div className="dropzone-icon">
            {isDragging ? '📂' : '📋'}
          </div>
          <p className="dropzone-primary">
            {isDragging ? 'Drop your CSV here' : 'Drop your IMDb ratings CSV here'}
          </p>
          <p className="dropzone-secondary">or</p>
          <button
            className="dropzone-btn"
            onClick={(e) => { e.stopPropagation(); inputRef.current.click() }}
          >
            Browse file
          </button>
          <p className="dropzone-hint">Accepts .csv files exported from IMDb</p>

          {error && <p className="dropzone-error">{error}</p>}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          style={{ display: 'none' }}
          onChange={handleInputChange}
        />

        {/* ── Demo link ── */}
        <div className="landing-demo">
          <span className="demo-divider">or</span>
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
