import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import { useAuth } from '../hooks/useAuth'
import { getProfile } from '../services/userProfile'

/**
 * /dashboard — convenience redirect.
 * • Logged in + has username  → /u/:username
 * • Logged in + no username   → / (home, where they can upload)
 * • Not logged in             → /
 */
function DashboardPage() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      navigate('/', { replace: true })
      return
    }

    getProfile(user.id)
      .then((profile) => {
        if (profile?.username) {
          navigate(`/u/${profile.username}`, { replace: true })
        } else {
          navigate('/', { replace: true })
        }
      })
      .catch(() => navigate('/', { replace: true }))
  }, [user, authLoading, navigate])

  return (
    <div className="loading-container">
      <div className="loading-spinner" />
    </div>
  )
}

export default DashboardPage
