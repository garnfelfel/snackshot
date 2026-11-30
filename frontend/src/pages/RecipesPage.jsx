import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { searchRecipes } from '../services/recipeService'

// Reads ?ingredients=egg,tomato from the URL (the Scan page links here).
export default function RecipesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const ingredientsParam = searchParams.get('ingredients') || ''
  const [input, setInput] = useState(ingredientsParam)
  const [recipes, setRecipes] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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
        <p>No recipes found with these ingredients. Try adding or changing some.</p>
      )}

      <ul className="card-list">
        {recipes.map((recipe) => {
          const total = recipe.used_ingredients.length + recipe.missing_ingredients.length
          return (
            <li key={recipe.id} className="card">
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
            </li>
          )
        })}
      </ul>
    </main>
  )
}
