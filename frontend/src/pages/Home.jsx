import { useEffect, useState } from 'react'
import client from '../api/client'

export default function Home() {
  const [apiStatus, setApiStatus] = useState('checking...')

  // Quick check that the frontend can reach the backend.
  useEffect(() => {
    client
      .get('/health')
      .then((res) => setApiStatus(res.data.status))
      .catch(() => setApiStatus('unreachable, is the backend running?'))
  }, [])

  return (
    <main>
      <h1>Snackshot</h1>
      <p>Snap your fridge, find your dinner.</p>
      <p>Backend: {apiStatus}</p>
    </main>
  )
}
