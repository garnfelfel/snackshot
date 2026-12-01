import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { getScans, photoUrl } from '../services/scanService'
import '../styles/scan.css'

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

  const banner = (
    <header className="page-banner">
      <h1>Your scans</h1>
      <p>Every fridge you have snapped, ready to cook from again.</p>
    </header>
  )

  if (error)
    return (
      <main>
        {banner}
        <p role="alert">{error}</p>
      </main>
    )
  if (!scans)
    return (
      <main>
        {banner}
        <Spinner label="Loading your scans..." />
      </main>
    )

  return (
    <main>
      {banner}

      {scans.length === 0 ? (
        <p className="empty-state">
          No scans yet. <Link to="/scan">Take your first photo</Link>.
        </p>
      ) : (
        <ul className="history-list">
          {scans.map((scan) => {
            const kept = scan.items.filter((item) => !item.excluded)
            return (
              <li key={scan.id}>
                <button
                  type="button"
                  className="history-item"
                  onClick={() => navigate('/scan', { state: { scan } })}
                >
                  <img src={photoUrl(scan.image_path)} alt="" className="history-thumb" />
                  <span>
                    <span className="history-date">{formatDate(scan.created_at)}</span>
                    <span className="tag-list">
                      {kept.length > 0 ? (
                        kept.map((item) => (
                          <span key={item.id} className="tag">
                            {item.label}
                          </span>
                        ))
                      ) : (
                        <span className="tag tag-muted">No food to use</span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
