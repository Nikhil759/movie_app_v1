import { useRef } from 'react'
import './CsvUpload.css'

/**
 * Compact bar shown at the top of the main app view.
 * - csvName = null  → viewing the demo list
 * - csvName = str   → viewing the user's own uploaded file
 */
function CsvUpload({ csvName, onUpload, onClear }) {
  const inputRef = useRef()

  const handleChange = (e) => {
    const file = e.target.files[0]
    if (file) onUpload(file)
    e.target.value = ''
  }

  return (
    <div className={`csv-upload-bar ${csvName ? 'csv-upload-bar--active' : ''}`}>
      <div className="csv-upload-inner">
        {csvName ? (
          /* ── User's own file loaded ── */
          <>
            <div className="csv-status">
              <span className="csv-status-dot" />
              <span className="csv-status-label">Your ratings</span>
              <span className="csv-filename">{csvName}</span>
            </div>
            <div className="csv-actions">
              <button className="csv-btn csv-btn--switch" onClick={() => inputRef.current.click()}>
                Switch file
              </button>
              <button className="csv-btn csv-btn--clear" onClick={onClear}>
                ✕ Return to home
              </button>
            </div>
          </>
        ) : (
          /* ── Viewing demo ── */
          <>
            <div className="csv-prompt-text">
              <span className="csv-prompt-icon">📋</span>
              <span>You&apos;re viewing a sample list.</span>
              <span className="csv-prompt-sub">Upload your own IMDb ratings to see your personal rankings.</span>
            </div>
            <div className="csv-actions">
              <button className="csv-btn csv-btn--upload" onClick={() => inputRef.current.click()}>
                Upload your CSV
              </button>
              <button className="csv-btn csv-btn--clear" onClick={onClear}>
                ← Back to home
              </button>
            </div>
          </>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        style={{ display: 'none' }}
        onChange={handleChange}
      />
    </div>
  )
}

export default CsvUpload
