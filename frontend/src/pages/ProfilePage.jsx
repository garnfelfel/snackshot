import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../api/client'
import Spinner from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import { getProfileStats } from '../services/profileService'
import '../styles/profile.css'

// Dates from the backend have no timezone (they are UTC), so add "Z" before showing them.
function parseUtc(value) {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  return new Date(hasZone ? value : `${value}Z`)
}

// One summary sentence for the diet, so the user sees what the app will hide.
function describeDiet({ vegetarian, allergies }) {
  const parts = []
  if (vegetarian) parts.push('meat and fish')
  parts.push(...allergies)
  if (parts.length === 0) return 'No diet filter: every recipe is shown.'
  return `Recipes and scans will hide: ${parts.join(', ')}.`
}

function StatCard({ label, value, to }) {
  return (
    <Link to={to} className="stat-card">
      <span className="stat-value">{value ?? '–'}</span>
      <span className="stat-label">{label}</span>
    </Link>
  )
}

// The diet and username form. Tracks unsaved changes and only saves when something changed.
function ProfileForm({ user, setUser }) {
  const prefs = user.diet_preferences || {}
  const savedDiet = {
    vegetarian: Boolean(prefs.vegetarian),
    allergies: (prefs.allergies || []).map((a) => a.toLowerCase()),
  }

  const [username, setUsername] = useState(user.username)
  const [vegetarian, setVegetarian] = useState(savedDiet.vegetarian)
  const [allergies, setAllergies] = useState(savedDiet.allergies)
  const [allergyDraft, setAllergyDraft] = useState('')
  const [baseline, setBaseline] = useState({ username: user.username, ...savedDiet })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const dirty =
    username.trim() !== baseline.username ||
    vegetarian !== baseline.vegetarian ||
    allergies.join(',') !== baseline.allergies.join(',')

  const addAllergy = () => {
    const name = allergyDraft.trim().toLowerCase()
    setAllergyDraft('')
    if (!name || allergies.includes(name)) return
    setAllergies([...allergies, name])
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')
    const diet = { vegetarian, allergies }
    try {
      const res = await client.put('/users/me', { username: username.trim(), diet_preferences: diet })
      setUser(res.data)
      setBaseline({ username: res.data.username, vegetarian, allergies })
      setMessage('Profile saved.')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Could not save. Check that your username is 2 to 50 characters.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="profile-form">
      <section className="profile-panel">
        <h2>Account</h2>
        <label>
          Username
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            minLength={2}
            maxLength={50}
            required
          />
        </label>
        <p className="muted">Email: {user.email}</p>
      </section>

      <section className="profile-panel">
        <h2>Your diet</h2>

        <label className="switch-row">
          <span>
            <strong>Vegetarian</strong>
            <span className="muted"> hide meat and fish</span>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={vegetarian}
            onChange={(e) => setVegetarian(e.target.checked)}
          />
        </label>

        <h3 className="section-title">Allergies and foods to avoid</h3>
        {allergies.length > 0 ? (
          <ul className="allergy-list" aria-label="Allergies">
            {allergies.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  className="allergy-chip"
                  aria-label={`Remove ${name}`}
                  onClick={() => setAllergies(allergies.filter((a) => a !== name))}
                >
                  {name} <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">None yet.</p>
        )}

        <div className="add-row">
          <input
            type="text"
            value={allergyDraft}
            onChange={(e) => setAllergyDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addAllergy()
              }
            }}
            placeholder="e.g. peanut"
            aria-label="Add an allergy"
          />
          <button type="button" className="secondary" onClick={addAllergy} disabled={!allergyDraft.trim()}>
            Add
          </button>
        </div>

        <p className="diet-summary">{describeDiet({ vegetarian, allergies })}</p>
      </section>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}

      <div className="save-bar">
        <span className="muted">{dirty ? 'You have unsaved changes.' : 'Everything is saved.'}</span>
        <button type="submit" disabled={saving || !dirty}>
          {saving ? 'Saving...' : 'Save profile'}
        </button>
      </div>
    </form>
  )
}

export default function ProfilePage() {
  const { user, setUser } = useAuth()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    if (!user) return
    getProfileStats()
      .then(setStats)
      .catch(() => {})
  }, [user])

  // The user loads after login; show a spinner until then.
  if (!user) {
    return <Spinner label="Loading profile..." />
  }

  const initial = user.username.trim().charAt(0).toUpperCase() || '?'
  const memberSince = user.created_at ? parseUtc(user.created_at).toLocaleDateString() : null

  return (
    <main>
      <header className="profile-hero">
        <div className="avatar" aria-hidden="true">
          {initial}
        </div>
        <div>
          <h1>{user.username}</h1>
          <p className="muted">
            {user.email}
            {memberSince && <> · Member since {memberSince}</>}
          </p>
        </div>
      </header>

      <section className="stat-grid" aria-label="Your activity">
        <StatCard label="Fridge scans" value={stats?.scan_count} to="/history" />
        <StatCard label="Foods spotted" value={stats?.items_spotted} to="/history" />
        <StatCard label="Saved recipes" value={stats?.favorite_count} to="/favorites" />
      </section>

      {/* Keyed by id so the form resets if a different user logs in. */}
      <ProfileForm key={user.id} user={user} setUser={setUser} />
    </main>
  )
}
