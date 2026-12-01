import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { addFavorite, getFavorites, removeFavorite } from '../services/favoriteService'
import { getRecipe } from '../services/recipeService'
import ShareRecipe from '../components/ShareRecipe'

export default function RecipeDetailPage() {
  const { id } = useParams()
  const [recipe, setRecipe] = useState(null)
  const [favorited, setFavorited] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    Promise.all([getRecipe(id), getFavorites()])
      .then(([data, favorites]) => {
        if (cancelled) return
        setRecipe(data)
        setFavorited(favorites.some((f) => f.recipe_id === data.id))
      })
      .catch((err) => {
        if (cancelled) return
        setRecipe(null)
        setError(
          err.response?.status === 404
            ? 'This recipe was not found.'
            : err.response?.data?.detail || 'Could not load this recipe. Please try again.',
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const toggleFavorite = async () => {
    setSaving(true)
    setError('')
    try {
      if (favorited) {
        await removeFavorite(recipe.id)
        setFavorited(false)
      } else {
        await addFavorite({
          recipe_id: recipe.id,
          recipe_title: recipe.title,
          recipe_image: recipe.image,
        })
        setFavorited(true)
      }
    } catch (err) {
      // 409 means it was already saved, so the button should show that.
      if (err.response?.status === 409) {
        setFavorited(true)
      } else {
        setError('Could not update your favorites. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <Spinner label="Loading recipe..." />
  }

  if (error || !recipe) {
    return (
      <main>
        <p role="alert">{error || 'Recipe not found.'}</p>
        <Link to="/recipes">Back to recipes</Link>
      </main>
    )
  }

  return (
    <main>
      <p>
        <Link to="/recipes">← Back to recipes</Link>
      </p>
      <h1>{recipe.title}</h1>
      {(recipe.category || recipe.area) && (
        <p>{[recipe.category, recipe.area].filter(Boolean).join(' · ')}</p>
      )}
      {recipe.image && <img src={recipe.image} alt={recipe.title} width="300" style={{ borderRadius: 8 }} />}

      <p>
        <button type="button" onClick={toggleFavorite} disabled={saving} aria-pressed={favorited}>
          {favorited ? '♥ Saved to favorites' : '♡ Add to favorites'}
        </button>
      </p>
      {error && <p role="alert">{error}</p>}

      <h2>Ingredients</h2>
      <ul>
        {recipe.ingredients.map((item) => (
          <li key={item.name}>
            {item.name}
            {item.measure ? ` — ${item.measure}` : ''}
          </li>
        ))}
      </ul>

      <h2>Instructions</h2>
      <p style={{ whiteSpace: 'pre-line' }}>{recipe.instructions}</p>

      <ShareRecipe source="mealdb" recipeRef={recipe.id} title={recipe.title} image={recipe.image} />

      {recipe.source_url && (
        <p>
          <a href={recipe.source_url} target="_blank" rel="noopener noreferrer">
            Original recipe
          </a>
        </p>
      )}
    </main>
  )
}
