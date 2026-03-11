import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import '../App.css'
import Navbar from '../components/Navbar'
import Header from '../components/Header'
import DashboardView from '../components/DashboardView'
import CinemaInsights from '../components/CinemaInsights'
import { useAuth } from '../hooks/useAuth'
import { getProfileByUsername } from '../services/userProfile'

function ProfilePage() {
  const { username } = useParams()
  const { user, loading: authLoading, signInWithGoogle, signOut } = useAuth()

  const [profile, setProfile]     = useState(null)
  const [pageLoading, setPageLoading] = useState(true)
  const [notFound, setNotFound]   = useState(false)
  const [isPrivate, setIsPrivate] = useState(false)

  useEffect(() => {
    setPageLoading(true)
    setNotFound(false)
    setIsPrivate(false)
    setProfile(null)

    getProfileByUsername(username)
      .then((data) => {
        if (!data)           { setNotFound(true);  return }
        if (!data.is_public) { setIsPrivate(true); return }
        setProfile(data)
      })
      .catch(() => setNotFound(true))
      .finally(() => setPageLoading(false))
  }, [username])

  const isOwner = !!(user && profile && user.id === profile.user_id)
  const movies  = profile?.movies ?? []

  const stats = {
    total: movies.length,
    byRating: movies.reduce((acc, m) => {
      const r = m['Your Rating']
      acc[r] = (acc[r] || 0) + 1
      return acc
    }, {})
  }

  /* ── Loading ── */
  if (pageLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
        <p>Loading profile…</p>
      </div>
    )
  }

  /* ── Not found ── */
  if (notFound) {
    return (
      <div className="profile-error-page">
        <div className="profile-error-box">
          <p className="profile-error-eyebrow">404</p>
          <h1>Profile not found</h1>
          <p>There&apos;s no CineLog profile for <strong>@{username}</strong>.</p>
          <Link to="/" className="profile-error-link">← Go to CineLog</Link>
        </div>
      </div>
    )
  }

  /* ── Private ── */
  if (isPrivate) {
    return (
      <div className="profile-error-page">
        <div className="profile-error-box">
          <p className="profile-error-eyebrow">Private</p>
          <h1>This profile is private</h1>
          <p><strong>@{username}</strong> has set their ratings to private.</p>
          <Link to="/" className="profile-error-link">← Go to CineLog</Link>
        </div>
      </div>
    )
  }

  // Parse cached insights from taste_summary (v3 JSON format)
  const cachedInsights = (() => {
    if (!profile.taste_summary) return null
    try {
      const parsed = JSON.parse(profile.taste_summary)
      if (parsed.v === 3 && Array.isArray(parsed.insights)) return parsed.insights
    } catch { /* old text format */ }
    return null
  })()

  /* ── Public profile ── */
  return (
    <div className="app">
      <Navbar
        user={user}
        authLoading={authLoading}
        signInWithGoogle={signInWithGoogle}
        signOut={signOut}
        shareUrl={isOwner ? window.location.href : null}
      />
      <Header
        stats={stats}
        movies={movies}
        ownerName={profile.username}
      />
      {/* For the owner viewing their own profile, allow live generation */}
      {isOwner
        ? <CinemaInsights movies={movies} userId={user.id} />
        : cachedInsights
          ? <CinemaInsights initialInsights={cachedInsights} />
          : null
      }
      <DashboardView movies={movies} />
    </div>
  )
}

export default ProfilePage
