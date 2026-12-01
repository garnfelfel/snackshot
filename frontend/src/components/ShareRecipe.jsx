import { useState } from 'react'
import { shareRecipe } from '../services/socialService'

// Send a recipe to another user by their username. The recipient finds it in their inbox.
export default function ShareRecipe({ source, recipeRef, title, image }) {
  const [username, setUsername] = useState('')
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const send = async (event) => {
    event.preventDefault()
    setSending(true)
    setMessage('')
    setError('')
    try {
      await shareRecipe({
        recipient_username: username.trim(),
        source,
        ref: String(recipeRef),
        title,
        image: image || null,
      })
      setMessage(`Sent to ${username.trim()}.`)
      setUsername('')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Could not send the recipe. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="share-box" aria-label="Share this recipe">
      <h2>Share with a friend</h2>
      <form onSubmit={send} className="add-row">
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Their username"
          aria-label="Username to share with"
          required
          minLength={2}
        />
        <button type="submit" className="secondary" disabled={sending || !username.trim()}>
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
