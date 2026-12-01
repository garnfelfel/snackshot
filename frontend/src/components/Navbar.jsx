import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'

export default function Navbar() {
  const { token, user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <nav>
      <Link to="/">
        <Logo />
      </Link>
      {token ? (
        <>
          <NavLink to="/scan">Scan</NavLink>
          <NavLink to="/history">History</NavLink>
          <NavLink to="/recipes">Recipes</NavLink>
          <NavLink to="/favorites">Favorites</NavLink>
          <NavLink to="/community">Community</NavLink>
          <NavLink to="/inbox">Inbox</NavLink>
          <NavLink to="/profile">{user?.username ?? 'Profile'}</NavLink>
          <button type="button" onClick={handleLogout}>
            Log out
          </button>
        </>
      ) : (
        <>
          <NavLink to="/login">Log in</NavLink>
          <NavLink to="/register">Sign up</NavLink>
        </>
      )}
    </nav>
  )
}
