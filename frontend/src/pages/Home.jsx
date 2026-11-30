import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import client from '../api/client'

const SUGGESTIONS = ['egg', 'tomato', 'cheese', 'onion', 'chicken', 'rice']
const MAX_INGREDIENTS = 20

const STEPS = [
  { title: 'Snap', text: 'Take a photo of your fridge. The app spots the food for you.' },
  { title: 'Check', text: 'Review the items it found and add or remove any you need.' },
  { title: 'Cook', text: 'Pick a recipe that uses what you have, and start cooking.' },
]

export default function Home() {
  const navigate = useNavigate()
  const [apiStatus, setApiStatus] = useState('checking...')
  const [ingredients, setIngredients] = useState([])
  const [draft, setDraft] = useState('')
  const [openStep, setOpenStep] = useState(null)

  // Quick check that the frontend can reach the backend.
  useEffect(() => {
    client
      .get('/health')
      .then((res) => setApiStatus(res.data.status))
      .catch(() => setApiStatus('unreachable, is the backend running?'))
  }, [])

  const addIngredient = (raw) => {
    const name = raw.trim().toLowerCase()
    setDraft('')
    if (!name) return
    setIngredients((current) =>
      current.includes(name) || current.length >= MAX_INGREDIENTS ? current : [...current, name],
    )
  }

  const removeIngredient = (name) => {
    setIngredients((current) => current.filter((item) => item !== name))
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      addIngredient(draft)
    }
  }

  const findRecipes = () => {
    // Include whatever is still typed in the box.
    const typed = draft.trim().toLowerCase()
    const all = typed && !ingredients.includes(typed) ? [...ingredients, typed] : ingredients
    if (all.length === 0) return
    navigate(`/recipes?ingredients=${encodeURIComponent(all.join(','))}`)
  }

  return (
    <main>
      <h1>Snackshot</h1>
      <p>Snap your fridge, find your dinner.</p>

      <section aria-labelledby="ingredients-title" className="card">
        <h2 id="ingredients-title">What&apos;s in your fridge?</h2>
        <label>
          Ingredient
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type one and press Enter"
          />
        </label>
        <button type="button" className="secondary" onClick={() => addIngredient(draft)} disabled={!draft.trim()}>
          Add
        </button>

        <p>Quick add:</p>
        <div className="chips">
          {SUGGESTIONS.map((name) => (
            <button
              key={name}
              type="button"
              className="secondary"
              onClick={() => addIngredient(name)}
              disabled={ingredients.includes(name)}
            >
              + {name}
            </button>
          ))}
        </div>

        {ingredients.length > 0 && (
          <>
            <p>Your ingredients:</p>
            <ul className="chips" style={{ padding: 0 }}>
              {ingredients.map((name) => (
                <li key={name}>
                  <button type="button" onClick={() => removeIngredient(name)} aria-label={`Remove ${name}`}>
                    {name} ×
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <button type="button" onClick={findRecipes} disabled={ingredients.length === 0 && !draft.trim()}>
          Find recipes
        </button>
      </section>

      <section aria-labelledby="steps-title">
        <h2 id="steps-title">How it works</h2>
        <div className="chips">
          {STEPS.map((step, index) => (
            <button
              key={step.title}
              type="button"
              className="secondary"
              aria-expanded={openStep === index}
              onClick={() => setOpenStep(openStep === index ? null : index)}
            >
              {index + 1}. {step.title}
            </button>
          ))}
        </div>
        {openStep !== null && <p role="status">{STEPS[openStep].text}</p>}
      </section>

      <p>
        <Link to="/scan" className="button">
          Start snapping
        </Link>
      </p>

      <p style={{ fontSize: '0.9rem', color: 'var(--color-muted)' }}>Backend: {apiStatus}</p>
    </main>
  )
}
