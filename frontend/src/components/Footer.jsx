import { useState } from 'react'

// Change this to the address where you want to receive messages.
const CONTACT_EMAIL = 'contact@snackshot.example'
const CURRENT_YEAR = new Date().getFullYear()

// The form opens the visitor's own mail app with the message filled in. Nothing is sent by the site.
export default function Footer() {
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const subject = encodeURIComponent(`Snackshot message from ${name.trim() || 'a visitor'}`)
    const body = encodeURIComponent(message.trim())
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`
  }

  return (
    <footer id="contact" className="site-footer">
      <div className="footer-inner">
        <h2>Contact</h2>
        <p>Questions, ideas or a recipe you love? Write to us.</p>
        <form onSubmit={handleSubmit}>
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} />
          </label>
          <label>
            Message
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              maxLength={1000}
              required
            />
          </label>
          <button type="submit" disabled={!message.trim()}>
            Send message
          </button>
        </form>
        <p className="footer-small">© {CURRENT_YEAR} Snackshot · Snap your fridge, find your dinner.</p>
      </div>
    </footer>
  )
}
