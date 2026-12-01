import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ShareRecipe from '../components/ShareRecipe'
import Spinner from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import { photoUrl } from '../services/scanService'
import { deleteUserRecipe, getUserRecipe } from '../services/socialService'
import '../styles/community.css'
import '../styles/social.css'

export default function UserRecipePage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [recipe, setRecipe] = useState(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    let cancelled = false
    getUserRecipe(id)
      .then((data) => {
        if (!cancelled) setRecipe(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.status === 404 ? 'This recipe was not found.' : 'Could not load this recipe.')
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const remove = async () => {
    try {
      await deleteUserRecipe(recipe.id)
      navigate('/community')
    } catch {
      setError('Could not delete this recipe. Please try again.')
    }
  }

  if (error) {
    return (
      <main>
        <p role="alert">{error}</p>
        <Link to="/community">Back to community</Link>
      </main>
    )
  }
  if (!recipe) return <Spinner label="Loading recipe..." />

  const mine = user && recipe.author.id === user.id

  return (
    <main>
      <p>
        <Link to="/community">← Back to community</Link>
      </p>
      <header className="page-banner">
        <h1>{recipe.title}</h1>
        <p>
          by <Link to={`/people/${recipe.author.id}`}>{recipe.author.username}</Link>
        </p>
      </header>

      {recipe.image_path && <img src={photoUrl(recipe.image_path)} alt={recipe.title} className="recipe-hero-image" />}
      {recipe.description && <p className="recipe-lead">{recipe.description}</p>}

      <section className="community-panel">
        <h2>Ingredients</h2>
        <ul className="ingredient-check">
          {recipe.ingredients.map((item, index) => (
            <li key={`${item.name}-${index}`}>
              <strong>{item.name}</strong>
              {item.measure ? <span className="muted"> — {item.measure}</span> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="community-panel">
        <h2>Steps</h2>
        <p style={{ whiteSpace: 'pre-line' }}>{recipe.steps}</p>
      </section>

      {!mine && <ShareRecipe source="user" recipeRef={recipe.id} title={recipe.title} image={recipe.image_path} />}

      {mine && (
        <div className="chips">
          {confirming ? (
            <>
              <button type="button" onClick={remove}>
                Yes, delete this recipe
              </button>
              <button type="button" className="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="secondary" onClick={() => setConfirming(true)}>
              Delete my recipe
            </button>
          )}
        </div>
      )}
    </main>
  )
}
