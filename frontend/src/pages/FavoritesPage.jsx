import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { getFavorites, removeFavorite } from '../services/favoriteService'

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(null)

  useEffect(() => {
    let cancelled = false
    getFavorites()
      .then((data) => {
        if (!cancelled) setFavorites(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.detail || 'Could not load your favorites. Please try again.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleRemove = async (recipeId) => {
    setRemoving(recipeId)
    setError('')
    try {
      await removeFavorite(recipeId)
      setFavorites((current) => current.filter((f) => f.recipe_id !== recipeId))
    } catch {
      setError('Could not remove this recipe. Please try again.')
    } finally {
      setRemoving(null)
    }
  }

  return (
    <main>
      <h1>Favorites</h1>

      {loading && <Spinner label="Loading favorites..." />}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && favorites.length === 0 && (
        <p>
          No favorites yet. <Link to="/recipes">Find some recipes</Link>
        </p>
      )}

      <ul className="card-list">
        {favorites.map((fav) => (
          <li key={fav.recipe_id} className="card">
            {fav.recipe_image && <img src={fav.recipe_image} alt="" />}
            <h2>
              <Link to={`/recipes/${fav.recipe_id}`}>{fav.recipe_title}</Link>
            </h2>
            <button
              type="button"
              onClick={() => handleRemove(fav.recipe_id)}
              disabled={removing === fav.recipe_id}
            >
              {removing === fav.recipe_id ? 'Removing...' : 'Remove'}
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
