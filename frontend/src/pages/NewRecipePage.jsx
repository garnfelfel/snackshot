import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createUserRecipe, uploadRecipeImage } from '../services/socialService'
import '../styles/community.css'
import '../styles/social.css'

const MAX_PHOTO_BYTES = 8 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png']

export default function NewRecipePage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [ingredients, setIngredients] = useState([{ name: '', measure: '' }])
  const [steps, setSteps] = useState('')
  const [photo, setPhoto] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const updateIngredient = (index, field, value) => {
    setIngredients((current) => current.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  }

  const removeIngredient = (index) => {
    setIngredients((current) => current.filter((_, i) => i !== index))
  }

  const choosePhoto = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) {
      setError('Please choose a JPG or PNG photo.')
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError('The photo is larger than 8 MB.')
      return
    }
    setError('')
    setPhoto(file)
  }

  const submit = async (event) => {
    event.preventDefault()
    const cleaned = ingredients
      .map((item) => ({ name: item.name.trim(), measure: item.measure.trim() }))
      .filter((item) => item.name)
    if (cleaned.length === 0) {
      setError('Add at least one ingredient.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const recipe = await createUserRecipe({
        title: title.trim(),
        description: description.trim(),
        steps: steps.trim(),
        ingredients: cleaned,
      })
      if (photo) {
        await uploadRecipeImage(recipe.id, photo)
      }
      navigate(`/community/recipes/${recipe.id}`)
    } catch (err) {
      const detail = err.response?.data?.detail
      if (Array.isArray(detail)) {
        setError(detail[0]?.msg ? `Please check the form: ${detail[0].msg.toLowerCase()}.` : 'Please check the form.')
      } else {
        setError(typeof detail === 'string' ? detail : 'Could not post the recipe. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <main>
      <header className="page-banner">
        <h1>Post a recipe</h1>
        <p>Share something you love cooking. Everyone can see it.</p>
      </header>

      <form onSubmit={submit} className="new-recipe">
        <section className="community-panel">
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required minLength={2} />
          </label>
          <label>
            Short description
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={2} />
          </label>
          <label>
            Photo (optional)
            <input type="file" accept="image/jpeg,image/png" onChange={choosePhoto} />
          </label>
          {photo && <p className="muted">Selected: {photo.name}</p>}
        </section>

        <section className="community-panel">
          <h2>Ingredients</h2>
          {ingredients.map((item, index) => (
            <div key={index} className="ingredient-row">
              <input
                value={item.name}
                onChange={(e) => updateIngredient(index, 'name', e.target.value)}
                placeholder="Ingredient, e.g. egg"
                aria-label={`Ingredient ${index + 1}`}
                maxLength={80}
              />
              <input
                value={item.measure}
                onChange={(e) => updateIngredient(index, 'measure', e.target.value)}
                placeholder="Amount"
                aria-label={`Amount for ingredient ${index + 1}`}
                maxLength={40}
              />
              <button
                type="button"
                className="secondary"
                onClick={() => removeIngredient(index)}
                disabled={ingredients.length === 1}
                aria-label={`Remove ingredient ${index + 1}`}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="secondary"
            onClick={() => setIngredients((current) => [...current, { name: '', measure: '' }])}
            disabled={ingredients.length >= 50}
          >
            + Add ingredient
          </button>
        </section>

        <section className="community-panel">
          <label>
            Steps
            <textarea
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              rows={8}
              minLength={5}
              maxLength={5000}
              required
              placeholder="1. Beat the eggs. 2. Cook with the tomatoes…"
            />
          </label>
        </section>

        {error && <p role="alert">{error}</p>}
        <div className="save-bar">
          <span className="muted">Your recipe will appear in the feed of your followers.</span>
          <button type="submit" disabled={saving}>
            {saving ? 'Posting...' : 'Post recipe'}
          </button>
        </div>
      </form>
    </main>
  )
}
