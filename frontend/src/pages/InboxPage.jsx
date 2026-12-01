import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { photoUrl } from '../services/scanService'
import { getInbox, markShareSeen } from '../services/socialService'
import '../styles/community.css'
import '../styles/social.css'

// The backend sends times without a timezone (they are UTC), so add "Z" before showing them.
function formatDate(value) {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  return new Date(hasZone ? value : `${value}Z`).toLocaleString()
}

// Recipes shared from TheMealDB open in the recipe page; community recipes open in the community page.
function linkFor(share) {
  return share.source === 'mealdb' ? `/recipes/${share.ref}` : `/community/recipes/${share.ref}`
}

export default function InboxPage() {
  const [shares, setShares] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getInbox()
      .then(setShares)
      .catch(() => setError('Could not load your inbox. Please try again.'))
  }, [])

  const open = async (share) => {
    if (share.seen) return
    try {
      await markShareSeen(share.id)
      setShares((current) => current.map((s) => (s.id === share.id ? { ...s, seen: true } : s)))
    } catch {
      // Opening the recipe still works even if the "seen" mark fails.
    }
  }

  return (
    <main>
      <header className="page-banner">
        <h1>Inbox</h1>
        <p>Recipes your friends sent you.</p>
      </header>

      {error && <p role="alert">{error}</p>}
      {!shares && !error && <Spinner label="Loading your inbox..." />}
      {shares && shares.length === 0 && (
        <p className="empty-state">
          Nothing yet. Open a recipe and use “Share with a friend”, or <Link to="/community">find people</Link> to share with.
        </p>
      )}
      {shares && shares.length > 0 && (
        <ul className="inbox-list">
          {shares.map((share) => (
            <li key={share.id} className={`inbox-item ${share.seen ? '' : 'unseen'}`}>
              <Link to={linkFor(share)} onClick={() => open(share)} className="inbox-link">
                {share.image ? (
                  // Community photos are stored on our server (/uploads/...); TheMealDB photos are full URLs.
                  <img
                    src={share.image.startsWith('/') ? photoUrl(share.image) : share.image}
                    alt=""
                    className="inbox-thumb"
                  />
                ) : (
                  <span className="inbox-thumb placeholder" aria-hidden="true">🍽️</span>
                )}
                <span>
                  <strong>{share.title}</strong>
                  <span className="muted"> from {share.sender.username}</span>
                  <span className="muted small">{formatDate(share.created_at)}</span>
                </span>
                {!share.seen && <span className="new-badge">New</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
