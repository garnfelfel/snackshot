import axios from 'axios'

// One axios instance for the whole app. Step 7 adds the JWT interceptors here.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
})

export default client
