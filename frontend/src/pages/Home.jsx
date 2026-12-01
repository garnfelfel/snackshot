import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import client from '../api/client'
import InteractiveTitle from '../components/InteractiveTitle'
import { searchIngredients } from '../services/ingredientSearch'

const SUGGESTIONS = ['egg', 'tomato', 'cheese', 'onion', 'chicken', 'rice']
// Words offered while typing. Not exhaustive: the user can always type anything.
const KNOWN_INGREDIENTS = [
  'apple', 'avocado', 'bacon', 'banana', 'basil', 'beef', 'bell pepper', 'broccoli', 'butter',
  'carrot', 'cheese', 'chicken', 'chickpeas', 'cucumber', 'egg', 'garlic', 'ginger', 'lemon',
  'lettuce', 'milk', 'mushroom', 'onion', 'pasta', 'potato', 'rice', 'salmon', 'spinach',
  'tomato', 'yogurt', 'zucchini',
]
const MAX_INGREDIENTS = 20
const MAX_SUGGESTIONS = 6

const HERO_WORDS = ['Delicious', 'Fresh', 'Easy']
const HERO_CATEGORY = 'Dessert' // public TheMealDB category used for the background photos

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
  const [photos, setPhotos] = useState([])
  const [photoIndex, setPhotoIndex] = useState(0)
  const [wordIndex, setWordIndex] = useState(0)
  // Which suggestion the arrow keys have highlighted (-1 = none, Enter adds what was typed).
  const [highlight, setHighlight] = useState(-1)

  // Quick check that the frontend can reach the backend.
  useEffect(() => {
    client
      .get('/health')
      .then((res) => setApiStatus(res.data.status))
      .catch(() => setApiStatus('unreachable, is the backend running?'))
  }, [])

  // Background photos: public recipe photos from TheMealDB. No login needed.
  useEffect(() => {
    let cancelled = false
    fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?c=${HERO_CATEGORY}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.meals) {
          setPhotos(data.meals.slice(0, 6).map((meal) => meal.strMealThumb))
        }
      })
      .catch(() => {
        // Without photos the hero keeps its gradient background.
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Change the background photo every 5 seconds.
  useEffect(() => {
    if (photos.length < 2) return undefined
    const timer = setInterval(() => setPhotoIndex((i) => (i + 1) % photos.length), 5000)
    return () => clearInterval(timer)
  }, [photos.length])

  // Rotate the hero word: Delicious, Fresh, Easy.
  useEffect(() => {
    const timer = setInterval(() => setWordIndex((i) => (i + 1) % HERO_WORDS.length), 2500)
    return () => clearInterval(timer)
  }, [])

  // Matching suggestions while typing, skipping what is already in the list.
  const typed = draft.trim().toLowerCase()
  const matches = typed
    ? searchIngredients(typed, KNOWN_INGREDIENTS, { exclude: ingredients, limit: MAX_SUGGESTIONS })
    : []

  const addIngredient = (raw) => {
    const name = raw.trim().toLowerCase()
    setDraft('')
    setHighlight(-1)
    if (!name) return
    setIngredients((current) =>
      current.includes(name) || current.length >= MAX_INGREDIENTS ? current : [...current, name],
    )
  }

  const removeIngredient = (name) => {
    setIngredients((current) => current.filter((item) => item !== name))
  }

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' && matches.length > 0) {
      event.preventDefault()
      setHighlight((i) => (i + 1) % matches.length)
    } else if (event.key === 'ArrowUp' && matches.length > 0) {
      event.preventDefault()
      setHighlight((i) => (i <= 0 ? matches.length - 1 : i - 1))
    } else if (event.key === 'Escape') {
      setHighlight(-1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      // Only a suggestion the user highlighted is chosen; otherwise add exactly what was typed.
      addIngredient(highlight >= 0 && matches[highlight] ? matches[highlight] : draft)
    }
  }

  const findRecipes = () => {
    // Include whatever is still typed in the box.
    const all = typed && !ingredients.includes(typed) ? [...ingredients, typed] : ingredients
    if (all.length === 0) return
    navigate(`/recipes?ingredients=${encodeURIComponent(all.join(','))}`)
  }

  return (
    <>
      <section className="hero" aria-label="Welcome">
        <div className="hero-photos" aria-hidden="true">
          {photos.map((src, index) => (
            <img key={src} src={src} alt="" className={index === photoIndex ? 'active' : ''} />
          ))}
        </div>
        <div className="hero-content">
          <InteractiveTitle text="Snackshot" />
          <p className="hero-lead">
            Find{' '}
            <span key={wordIndex} className="hero-word fade-up">
              {HERO_WORDS[wordIndex]}
            </span>{' '}
            dinners from what is already in your fridge.
          </p>
          <div className="hero-actions">
            <Link to="/scan" className="button">
              Start snapping
            </Link>
            <Link to="/recipes" className="button secondary">
              Browse recipes
            </Link>
          </div>
        </div>
      </section>

      <main>
        <section aria-labelledby="ingredients-title" className="card fade-up">
          <h2 id="ingredients-title">What&apos;s in your fridge?</h2>
          <label>
            Ingredient
            <input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setHighlight(-1)
              }}
              onKeyDown={handleKeyDown}
              placeholder="Start typing, e.g. cuc..."
              autoComplete="off"
              aria-autocomplete="list"
            />
          </label>

          {matches.length > 0 && (
            <ul className="suggestions" aria-label="Suggestions">
              {matches.map((name, index) => (
                <li key={name}>
                  <button
                    type="button"
                    className={index === highlight ? 'active' : undefined}
                    aria-current={index === highlight ? 'true' : undefined}
                    onMouseEnter={() => setHighlight(index)}
                    onClick={() => addIngredient(name)}
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          )}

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
                  <li key={name} className="fade-up">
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
          {openStep !== null && (
            <p key={openStep} role="status" className="fade-up">
              {STEPS[openStep].text}
            </p>
          )}
        </section>

        <p style={{ fontSize: '0.9rem', color: 'var(--color-muted)' }}>Backend: {apiStatus}</p>
      </main>
    </>
  )
}
