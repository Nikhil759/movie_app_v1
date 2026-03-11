import { useState, useRef } from 'react'
import './Navbar.css'

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.658 14.013 17.64 11.706 17.64 9.2z"/>
    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
    <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"/>
  </svg>
)

function Navbar({ user, authLoading, signInWithGoogle, signOut, shareUrl, csvName, onUpload, onClear }) {
  const fileRef = useRef()

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file && onUpload) onUpload(file)
    e.target.value = ''
  }

  const showCsvBar = onUpload !== undefined

  return (
    <div className="navbar-wrapper">
      <nav className="navbar">
        <a href="/" className="navbar-brand">
          <span className="navbar-logo">C</span>
          <span className="navbar-title">CineLog</span>
        </a>

        {!authLoading && (
          <div className="navbar-actions">
            {shareUrl && <ShareButton url={shareUrl} />}
            {user ? (
              <div className="navbar-user">
                {user.user_metadata?.avatar_url ? (
                  <img
                    src={user.user_metadata.avatar_url}
                    alt={user.user_metadata?.full_name || user.email}
                    className="navbar-avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="navbar-avatar navbar-avatar--initials">
                    {(user.user_metadata?.full_name || user.email || '?')[0].toUpperCase()}
                  </div>
                )}
                <span className="navbar-username">
                  {user.user_metadata?.full_name || user.email}
                </span>
                <button className="navbar-signout" onClick={signOut}>
                  Sign out
                </button>
              </div>
            ) : (
              <button className="navbar-signin" onClick={signInWithGoogle}>
                <GoogleIcon />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        )}
      </nav>

      {showCsvBar && (
        <div className="navbar-csv-bar">
          {csvName ? (
            <>
              <span className="navbar-csv-dot" />
              <span className="navbar-csv-name">{csvName}</span>
              <button className="navbar-csv-btn" onClick={() => fileRef.current.click()}>
                Switch file
              </button>
              <button className="navbar-csv-btn navbar-csv-btn--home" onClick={onClear}>
                ← Home
              </button>
            </>
          ) : (
            <>
              <span className="navbar-csv-demo">Viewing dev's list</span>
              <button className="navbar-csv-btn navbar-csv-btn--upload" onClick={() => fileRef.current.click()}>
                Upload your CSV
              </button>
              <button className="navbar-csv-btn navbar-csv-btn--home" onClick={onClear}>
                ← Home
              </button>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
      )}
    </div>
  )
}

function ShareButton({ url }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }
  return (
    <button
      className={`navbar-share ${copied ? 'navbar-share--copied' : ''}`}
      onClick={handleCopy}
    >
      {copied ? '✓ Copied!' : 'Share profile'}
    </button>
  )
}

export default Navbar
