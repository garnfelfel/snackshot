import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import client from '../api/client'
import Spinner from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import { photoUrl } from '../services/scanService'
import { getProfileStats, removeAvatar, uploadAvatar } from '../services/profileService'
import '../styles/profile.css'

const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const AVATAR_TYPES = ['image/jpeg', 'image/png']

// Every diet the app understands. Each one is a switch on the profile.
const DIET_CHOICES = [
  { key: 'vegetarian', label: 'Vegetarian', hint: 'no meat or fish' },
  { key: 'vegan', label: 'Vegan', hint: 'no meat, fish, eggs, honey or dairy' },
  { key: 'pescatarian', label: 'Pescatarian', hint: 'fish is fine, no other meat' },
  { key: 'gluten_free', label: 'Gluten-free', hint: 'no wheat, bread, pasta or flour' },
  { key: 'dairy_free', label: 'Dairy-free', hint: 'no milk, cheese, butter or cream' },
  { key: 'halal', label: 'Halal', hint: 'no pork or alcohol' },
]

// Dates from the backend have no timezone (they are UTC), so add "Z" before showing them.
function parseUtc(value) {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  return new Date(hasZone ? value : `${value}Z`)
}

// Keep only the diet flags the user has switched on, as a short list of names.
function activeDietNames(diet) {
  return DIET_CHOICES.filter((choice) => diet[choice.key]).map((choice) => choice.label)
}

function StatCard({ label, value, to }) {
  return (
    <Link to={to} className="stat-card">
      <span className="stat-value">{value ?? '–'}</span>
      <span className="stat-label">{label}</span>
    </Link>
  )
}

// Profile photo with change and remove buttons.
function AvatarEditor({ user, setUser }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = '' // allow choosing the same file again
    if (!file) return
    if (!AVATAR_TYPES.includes(file.type)) {
      setError('Please choose a JPG or PNG photo.')
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError('The photo is larger than 5 MB.')
      return
    }
    setBusy(true)
    setError('')
    try {
      setUser(await uploadAvatar(file))
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not upload the photo. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      setUser(await removeAvatar())
    } catch {
      setError('Could not remove the photo. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="avatar-editor">
      <div className="avatar-actions">
        <label className="button secondary avatar-button">
          {busy ? 'Working...' : 'Change photo'}
          <input type="file" accept="image/jpeg,image/png" hidden onChange={handleFile} disabled={busy} />
        </label>
        {user.avatar_path && (
          <button type="button" className="secondary" onClick={remove} disabled={busy}>
            Remove
          </button>
        )}
      </div>
      {error && <p role="alert" className="avatar-error">{error}</p>}
    </div>
  )
}

// The account and diet form. Tracks unsaved changes and only saves when something changed.
function ProfileForm({ user, setUser }) {
  const prefs = user.diet_preferences || {}
  const savedDiet = Object.fromEntries(DIET_CHOICES.map((choice) => [choice.key, Boolean(prefs[choice.key])]))
  const savedAllergies = (prefs.allergies || []).map((a) => a.toLowerCase())

  const [username, setUsername] = useState(user.username)
  const [diet, setDiet] = useState(savedDiet)
  const [allergies, setAllergies] = useState(savedAllergies)
  const [allergyDraft, setAllergyDraft] = useState('')
  const [baseline, setBaseline] = useState({ username: user.username, diet: savedDiet, allergies: savedAllergies })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const dirty =
    username.trim() !== baseline.username ||
    JSON.stringify(diet) !== JSON.stringify(baseline.diet) ||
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
    try {
      const res = await client.put('/users/me', {
        username: username.trim(),
        diet_preferences: { ...diet, allergies },
      })
      setUser(res.data)
      setBaseline({ username: res.data.username, diet, allergies })
      setMessage('Profile saved.')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Could not save. Check that your username is 2 to 50 characters.')
    } finally {
      setSaving(false)
    }
  }

  const activeNames = activeDietNames(diet)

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
        <p className="muted">Switch on everything that applies. Recipes and scans follow all of them.</p>

        <div className="diet-grid">
          {DIET_CHOICES.map((choice) => (
            <label key={choice.key} className="switch-row">
              <span>
                <strong>{choice.label}</strong>
                <span className="muted"> {choice.hint}</span>
              </span>
              <input
                type="checkbox"
                className="switch"
                checked={diet[choice.key]}
                onChange={(e) => setDiet({ ...diet, [choice.key]: e.target.checked })}
              />
            </label>
          ))}
        </div>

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

        <p className="diet-summary">
          {activeNames.length > 0 ? `Active: ${activeNames.join(', ')}.` : 'No diet selected: every recipe is shown.'}
          {allergies.length > 0 && ` Avoiding: ${allergies.join(', ')}.`}
        </p>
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
          {user.avatar_path ? <img src={photoUrl(user.avatar_path)} alt="" /> : initial}
        </div>
        <div>
          <h1>{user.username}</h1>
          <p className="muted">
            {user.email}
            {memberSince && <> · Member since {memberSince}</>}
          </p>
          <AvatarEditor user={user} setUser={setUser} />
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
