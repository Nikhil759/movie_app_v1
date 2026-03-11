import { useRef, useState } from 'react'
import './LandingPage.css'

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

function LandingPage({ onUpload, onViewDemo }) {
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
            Browse the dev's personal collection →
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
