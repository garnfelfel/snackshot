import { useState } from 'react'
import Spinner from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import client from '../api/client'

// Form fields are filled from the user once, then kept by the form while editing.
function ProfileForm({ user, setUser }) {
  const prefs = user.diet_preferences || {}
  const [username, setUsername] = useState(user.username)
  const [vegetarian, setVegetarian] = useState(Boolean(prefs.vegetarian))
  const [allergies, setAllergies] = useState((prefs.allergies || []).join(', '))
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')
    const diet = {
      vegetarian,
      allergies: allergies
        .split(',')
        .map((a) => a.trim().toLowerCase())
        .filter(Boolean),
    }
    try {
      const res = await client.put('/users/me', { username: username.trim(), diet_preferences: diet })
      setUser(res.data)
      setMessage('Profile saved.')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Could not save. Check that your username is 2 to 50 characters.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <p>Email: {user.email}</p>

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

      <fieldset>
        <legend>Diet</legend>
        <label>
          <input type="checkbox" checked={vegetarian} onChange={(e) => setVegetarian(e.target.checked)} />
          Vegetarian (hide meat and fish recipes)
        </label>
        <label>
          Allergies or foods to avoid (comma separated)
          <input
            type="text"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            placeholder="peanut, shellfish"
          />
        </label>
      </fieldset>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={saving}>
        {saving ? 'Saving...' : 'Save profile'}
      </button>
    </form>
  )
}

export default function ProfilePage() {
  const { user, setUser } = useAuth()

  // The user loads after login; show a spinner until then.
  if (!user) {
    return <Spinner label="Loading profile..." />
  }

  // Keyed by id so the form resets if a different user logs in.
  return (
    <main>
      <h1>Profile</h1>
      <ProfileForm key={user.id} user={user} setUser={setUser} />
    </main>
  )
}
