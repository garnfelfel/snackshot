import axios from 'axios'

// One axios instance for the whole app.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
})

// Add the JWT to every request, if we have one.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// If a logged-in request gets a 401, the session expired: clear it and go to login.
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = Boolean(localStorage.getItem('token'))
    if (error.response?.status === 401 && hadToken) {
      localStorage.removeItem('token')
      // Public pages stay public: just reload them logged out.
      // Private pages go to login with a "session expired" message.
      const publicPages = ['/', '/login', '/register']
      const here = window.location.pathname
      window.location.assign(publicPages.includes(here) ? here : '/login?expired=1')
    }
    return Promise.reject(error)
  },
)

export default client
