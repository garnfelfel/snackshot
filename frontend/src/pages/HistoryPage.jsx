import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { getScans, photoUrl } from '../services/scanService'

// The backend sends times without a timezone (they are UTC), so add "Z" before showing them.
function formatDate(value) {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  return new Date(hasZone ? value : `${value}Z`).toLocaleString()
}

export default function HistoryPage() {
  const navigate = useNavigate()
  const [scans, setScans] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getScans()
      .then((data) => {
        if (!cancelled) setScans(data)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your scans. Please try again.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <main><p role="alert">{error}</p></main>
  if (!scans) return <main><Spinner label="Loading your scans..." /></main>

  return (
    <main>
      <h1>Your scans</h1>

      {scans.length === 0 ? (
        <p>
          No scans yet. <Link to="/scan">Take your first photo</Link>.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '1rem' }}>
          {scans.map((scan) => (
            <li key={scan.id}>
              <button
                type="button"
                className="card"
                onClick={() => navigate('/scan', { state: { scan } })}
                style={{ display: 'flex', gap: '1rem', alignItems: 'center', width: '100%', textAlign: 'left' }}
              >
                <img
                  src={photoUrl(scan.image_path)}
                  alt=""
                  style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: '6px', flexShrink: 0 }}
                />
                <span>
                  <strong>{formatDate(scan.created_at)}</strong>
                  <br />
                  {scan.items.filter((item) => !item.excluded).length > 0
                    ? scan.items.filter((item) => !item.excluded).map((item) => item.label).join(', ')
                    : 'No food to use'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
