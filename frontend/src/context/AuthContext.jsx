import { createContext, useContext, useEffect, useState } from 'react'
import client from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'))
  const [user, setUser] = useState(null)
  // Only "loading" while we are checking a saved token.
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')))

  // When we have a token, load the current user from the backend.
  useEffect(() => {
    if (!token) {
      return
    }
    let cancelled = false
    client
      .get('/users/me')
      .then((res) => {
        if (!cancelled) setUser(res.data)
      })
      .catch(() => {
        // A 401 is handled by the axios interceptor. Other errors just leave user empty.
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const saveToken = (newToken) => {
    localStorage.setItem('token', newToken)
    setToken(newToken)
  }

  const login = async (email, password) => {
    const res = await client.post('/auth/login', { email, password })
    saveToken(res.data.access_token)
  }

  const register = async (email, username, password) => {
    await client.post('/auth/register', { email, username, password })
    await login(email, password)
  }

  const logout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
  }

  const value = { token, user, setUser, loading, login, register, logout }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
