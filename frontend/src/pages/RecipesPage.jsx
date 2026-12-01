import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { addFavorite, getFavorites, removeFavorite } from '../services/favoriteService'
import { searchRecipes } from '../services/recipeService'

// Reads ?ingredients=egg,tomato from the URL (the Scan page links here).
export default function RecipesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const ingredientsParam = searchParams.get('ingredients') || ''
  const [input, setInput] = useState(ingredientsParam)
  const [recipes, setRecipes] = useState([])
  const [favoriteIds, setFavoriteIds] = useState(new Set())
  const [busyId, setBusyId] = useState(null)
  const [popId, setPopId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Recipes the user turned down for this search. They never come back until the ingredients change.
  const [rejectedIds, setRejectedIds] = useState([])

  // Load the user's favorites once, so each card can show its heart state.
  useEffect(() => {
    getFavorites()
      .then((data) => setFavoriteIds(new Set(data.map((f) => f.recipe_id))))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const list = ingredientsParam
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
    if (list.length === 0) {
      setRecipes([])
      return
    }

    let cancelled = false
    setRejectedIds([])
    setLoading(true)
    setError('')
    searchRecipes(list)
      .then((data) => {
        if (!cancelled) setRecipes(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setRecipes([])
          setError(err.response?.data?.detail || 'Could not load recipes. Please try again.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [ingredientsParam])

  const handleSubmit = (event) => {
    event.preventDefault()
    setSearchParams({ ingredients: input.trim() })
  }

  // "Not these": turn down the shown recipes and load a new set without them.
  const showOtherRecipes = async () => {
    const list = ingredientsParam.split(',').map((item) => item.trim()).filter(Boolean)
    const nowRejected = [...new Set([...rejectedIds, ...recipes.map((recipe) => recipe.id)])]
    setRejectedIds(nowRejected)
    setLoading(true)
    setError('')
    try {
      setRecipes(await searchRecipes(list, nowRejected))
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not load recipes. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Toggle the heart on a card without opening the recipe.
  const toggleFavorite = async (recipe) => {
    setBusyId(recipe.id)
    try {
      if (favoriteIds.has(recipe.id)) {
        await removeFavorite(recipe.id)
        setFavoriteIds((current) => new Set([...current].filter((id) => id !== recipe.id)))
      } else {
        await addFavorite({ recipe_id: recipe.id, recipe_title: recipe.title, recipe_image: recipe.image })
        setFavoriteIds((current) => new Set([...current, recipe.id]))
        setPopId(recipe.id)
      }
    } catch (err) {
      if (err.response?.status === 409) {
        setFavoriteIds((current) => new Set([...current, recipe.id]))
      } else {
        setError('Could not update your favorites. Please try again.')
      }
    } finally {
      setBusyId(null)
    }
  }

  return (
    <main>
      <h1>Recipes</h1>

      <form onSubmit={handleSubmit}>
        <label>
          Ingredients (comma separated)
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="egg, tomato, cheese" />
        </label>
        <button type="submit">Find recipes</button>
      </form>

      {loading && <Spinner label="Finding recipes..." />}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && ingredientsParam && recipes.length === 0 && (
        <p>
          {rejectedIds.length > 0
            ? 'No other recipes match these ingredients. Try adding or changing some.'
            : 'No recipes found with these ingredients. Try adding or changing some.'}
        </p>
      )}

      {!loading && !error && recipes.length > 0 && (
        <div className="chips">
          <button type="button" className="secondary" onClick={showOtherRecipes}>
            Not these? Show other recipes
          </button>
        </div>
      )}

      <ul className="card-list">
        {recipes.map((recipe, index) => {
          const total = recipe.used_ingredients.length + recipe.missing_ingredients.length
          const saved = favoriteIds.has(recipe.id)
          return (
            <li
              key={recipe.id}
              className="card fade-up"
              style={{ animationDelay: `${Math.min(index, 10) * 60}ms` }}
            >
              {recipe.image && <img src={recipe.image} alt="" />}
              <h2>
                <Link to={`/recipes/${recipe.id}`}>{recipe.title}</Link>
              </h2>
              <p>
                You have {recipe.used_ingredients.length}/{total} ingredients
              </p>
              {recipe.missing_ingredients.length > 0 && (
                <p>Missing: {recipe.missing_ingredients.join(', ')}</p>
              )}
              <button
                type="button"
                className={`heart-btn ${saved ? 'saved' : ''} ${popId === recipe.id ? 'pop' : ''}`}
                aria-pressed={saved}
                aria-label={saved ? `Remove ${recipe.title} from favorites` : `Save ${recipe.title} to favorites`}
                disabled={busyId === recipe.id}
                onClick={() => toggleFavorite(recipe)}
                onAnimationEnd={() => setPopId(null)}
              >
                {saved ? '♥ Saved' : '♡ Save'}
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
