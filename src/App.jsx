import { useState, useEffect, useCallback, useRef } from 'react'
import Papa from 'papaparse'
import './App.css'
import Header from './components/Header'
import Navbar from './components/Navbar'
import DashboardView from './components/DashboardView'
import CinemaInsights from './components/CinemaInsights'
import LandingPage from './components/LandingPage'
import UsernameModal from './components/UsernameModal'
import { useAuth } from './hooks/useAuth'
import { getProfile, createProfile, updateMovies } from './services/userProfile'

function App() {
  const { user, loading: authLoading, signInWithGoogle, signOut } = useAuth()

  // Username modal state — shown when a logged-in user uploads for the first time
  const [showUsernameModal, setShowUsernameModal] = useState(false)
  const [pendingMovies, setPendingMovies] = useState(null)
  const [modalSaving, setModalSaving] = useState(false)

  // Track previous user id so we only run guest-migration on actual sign-in
  const prevUserIdRef = useRef(null)

  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [showLanding, setShowLanding] = useState(false)
  const [userCsvName, setUserCsvName] = useState(() => localStorage.getItem('userCsvName') || null)

  const normalizeMovie = (movie) => ({
    ...movie,
    'Your Rating': parseInt(movie['Your Rating']) || 0,
    Year: parseInt(movie.Year) || 0,
    'IMDb Rating': parseFloat(movie['IMDb Rating']) || 0,
    'Runtime (mins)': parseInt(movie['Runtime (mins)']) || 0,
    'Num Votes': parseInt(movie['Num Votes']) || 0,
    'Date Rated': movie['Date Rated'] || ''
  })

  const parseCsvText = (csvText) =>
    new Promise((resolve, reject) => {
      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        complete: ({ data }) => resolve(data.map(normalizeMovie)),
        error: reject
      })
    })

  const applyDataset = useCallback((dataset) => {
    setMovies(dataset)
    setLoading(false)
  }, [])

  /**
   * Try to persist movies to Supabase for a logged-in user.
   * Opens the username modal if this is their first upload.
   */
  const persistMoviesForUser = useCallback(async (userId, dataset) => {
    try {
      const profile = await getProfile(userId)
      if (profile) {
        await updateMovies(userId, dataset)
      } else {
        setPendingMovies(dataset)
        setShowUsernameModal(true)
      }
    } catch (err) {
      console.error('[CineLog] Failed to save to Supabase:', err)
    }
  }, [])

  /** Called when the user confirms a username in the modal. */
  const handleUsernameSave = useCallback(async (username) => {
    if (!user || !pendingMovies) return
    setModalSaving(true)
    try {
      await createProfile(user.id, username, pendingMovies)
      setShowUsernameModal(false)
      setPendingMovies(null)
      localStorage.removeItem('cinelog_guest_movies')
    } catch (err) {
      console.error('[CineLog] Failed to create profile:', err)
    } finally {
      setModalSaving(false)
    }
  }, [user, pendingMovies])

  /**
   * When a user signs in, migrate any un-persisted guest movies.
   * Guards against re-running on token refreshes via prevUserIdRef.
   */
  useEffect(() => {
    if (!user) { prevUserIdRef.current = null; return }
    if (prevUserIdRef.current === user.id) return
    prevUserIdRef.current = user.id

    const guestMoviesRaw = localStorage.getItem('cinelog_guest_movies')
    if (!guestMoviesRaw) return

    const migrate = async () => {
      try {
        const dataset = JSON.parse(guestMoviesRaw)
        localStorage.removeItem('cinelog_guest_movies')
        await persistMoviesForUser(user.id, dataset)
      } catch (err) {
        console.error('[CineLog] Failed to migrate guest data:', err)
      }
    }
    migrate()
  }, [user, persistMoviesForUser])

  // On mount — load saved CSV or show landing page
  useEffect(() => {
    const init = async () => {
      try {
        const savedCsv = localStorage.getItem('userCsvText')
        if (savedCsv) {
          const dataset = await parseCsvText(savedCsv)
          applyDataset(dataset)
        } else {
          setShowLanding(true)
          setLoading(false)
        }
      } catch (error) {
        console.error('Error on init:', error)
        setShowLanding(true)
        setLoading(false)
      }
    }
    init()
  }, [])

  const handleFileUpload = useCallback(async (file) => {
    try {
      setLoading(true)
      setShowLanding(false)
      const text = await file.text()
      const dataset = await parseCsvText(text)
      localStorage.setItem('userCsvText', text)
      localStorage.setItem('userCsvName', file.name)
      setUserCsvName(file.name)
      applyDataset(dataset)

      if (user) {
        await persistMoviesForUser(user.id, dataset)
      } else {
        localStorage.setItem('cinelog_guest_movies', JSON.stringify(dataset))
      }
    } catch (error) {
      console.error('Error parsing uploaded CSV:', error)
      setLoading(false)
      setShowLanding(true)
    }
  }, [applyDataset, user, persistMoviesForUser])

  const handleViewDemo = useCallback(async () => {
    try {
      setLoading(true)
      setShowLanding(false)
      const response = await fetch('/movie_ratings.csv')
      const csvText = await response.text()
      const dataset = await parseCsvText(csvText)
      setUserCsvName(null)
      applyDataset(dataset)
    } catch (error) {
      console.error('Error loading demo:', error)
      setLoading(false)
      setShowLanding(true)
    }
  }, [applyDataset])

  const handleClearCsv = useCallback(() => {
    localStorage.removeItem('userCsvText')
    localStorage.removeItem('userCsvName')
    localStorage.removeItem('cinelog_guest_movies')
    setUserCsvName(null)
    setMovies([])
    setShowLanding(true)
  }, [])

  const stats = {
    total: movies.length,
    byRating: movies.reduce((acc, m) => {
      const r = m['Your Rating']
      acc[r] = (acc[r] || 0) + 1
      return acc
    }, {})
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading your movie ratings...</p>
      </div>
    )
  }

  if (showLanding) {
    return (
      <>
        <Navbar
          user={user}
          authLoading={authLoading}
          signInWithGoogle={signInWithGoogle}
          signOut={signOut}
        />
        <LandingPage
          onUpload={handleFileUpload}
          onViewDemo={handleViewDemo}
        />
        {showUsernameModal && (
          <UsernameModal
            onSave={handleUsernameSave}
            onSkip={() => { setShowUsernameModal(false); setPendingMovies(null) }}
            saving={modalSaving}
          />
        )}
      </>
    )
  }

  return (
    <div className="app">
      {showUsernameModal && (
        <UsernameModal
          onSave={handleUsernameSave}
          onSkip={() => { setShowUsernameModal(false); setPendingMovies(null) }}
          saving={modalSaving}
        />
      )}
      <Navbar
        user={user}
        authLoading={authLoading}
        signInWithGoogle={signInWithGoogle}
        signOut={signOut}
        csvName={userCsvName}
        onUpload={handleFileUpload}
        onClear={handleClearCsv}
      />
      <Header
        stats={stats}
        movies={movies}
      />
      <CinemaInsights movies={movies} userId={user?.id} />
      <DashboardView movies={movies} />
    </div>
  )
}

export default App
