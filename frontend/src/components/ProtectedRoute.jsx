import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'

// Only lets logged-in users see the page. Others go to /login.
export default function ProtectedRoute({ children }) {
  const { token, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <Spinner />
  }
  if (!token) {
    // Keep the search string too, so ?ingredients=... survives the login.
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return children
}
