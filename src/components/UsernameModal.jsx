import { useState, useEffect } from 'react'
import './UsernameModal.css'
import { checkUsernameAvailable } from '../services/userProfile'

// Allowed: lowercase letters, digits, hyphens. 3–30 chars. No leading/trailing hyphen.
const USERNAME_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$|^[a-z0-9]{3}$/

function UsernameModal({ onSave, onSkip, saving }) {
  const [value, setValue] = useState('')
  // 'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  const [status, setStatus] = useState('idle')

  // Sanitise input as the user types — only allow valid chars, lowercase
  const handleChange = (e) => {
    setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
  }

  // Debounced uniqueness check
  useEffect(() => {
    if (!value) { setStatus('idle'); return }
    if (!USERNAME_RE.test(value)) { setStatus('invalid'); return }

    setStatus('checking')
    const timer = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(value)
        setStatus(available ? 'available' : 'taken')
      } catch {
        setStatus('idle')
      }
    }, 450)

    return () => clearTimeout(timer)
  }, [value])

  const canSave = status === 'available' && !saving

  const handleSubmit = (e) => {
    e.preventDefault()
    if (canSave) onSave(value)
  }

  const statusMeta = {
    idle:      { label: '',                         cls: '' },
    checking:  { label: 'Checking…',               cls: 'checking' },
    available: { label: '✓ Available',              cls: 'available' },
    taken:     { label: '✗ Already taken',          cls: 'taken' },
    invalid:   { label: '3–30 chars · a–z 0–9 -',  cls: 'invalid' },
  }[status]

  return (
    <div className="um-overlay" role="dialog" aria-modal="true" aria-labelledby="um-title">
      <div className="um-box">
        <div className="um-header">
          <p className="um-eyebrow">One quick thing</p>
          <h2 id="um-title">Choose your username</h2>
          <p className="um-subtitle">
            This becomes your permanent profile slug — you can share it later so others can see your ratings.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="um-form">
          <div className={`um-field ${statusMeta.cls}`}>
            <div className="um-input-row">
              <span className="um-prefix">cinelog/</span>
              <input
                autoFocus
                type="text"
                value={value}
                onChange={handleChange}
                placeholder="your-username"
                maxLength={30}
                autoComplete="off"
                spellCheck={false}
                aria-label="Username"
                aria-describedby="um-status"
              />
            </div>
            <span id="um-status" className="um-status-label" aria-live="polite">
              {statusMeta.label}
            </span>
          </div>

          <button
            type="submit"
            className="um-save-btn"
            disabled={!canSave}
          >
            {saving ? 'Saving…' : 'Save username'}
          </button>
        </form>

        <button className="um-skip-btn" onClick={onSkip} disabled={saving}>
          Skip for now — I&apos;ll set this later
        </button>
      </div>
    </div>
  )
}

export default UsernameModal
