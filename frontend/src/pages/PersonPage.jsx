import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { photoUrl } from '../services/scanService'
import { followPerson, getPerson, getPersonRecipes, unfollowPerson } from '../services/socialService'
import { RecipeCard } from './CommunityPage'
import '../styles/community.css'
import '../styles/social.css'

export default function PersonPage() {
  const { id } = useParams()
  const [person, setPerson] = useState(null)
  const [recipes, setRecipes] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    setPerson(null)
    setError('')
    Promise.all([getPerson(id), getPersonRecipes(id)])
      .then(([profile, posted]) => {
        if (cancelled) return
        setPerson(profile)
        setRecipes(posted)
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.status === 404 ? 'This person was not found.' : 'Could not load this profile.')
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const toggleFollow = async () => {
    setBusy(true)
    try {
      if (person.is_following) {
        await unfollowPerson(person.id)
      } else {
        await followPerson(person.id)
      }
      setPerson((current) => ({
        ...current,
        is_following: !current.is_following,
        follower_count: current.follower_count + (current.is_following ? -1 : 1),
      }))
    } catch {
      setError('Could not update the follow. Please try again.')
    } finally {
      setBusy(false)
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
  if (!person) return <Spinner label="Loading profile..." />

  return (
    <main>
      <header className="profile-hero">
        <div className="avatar" aria-hidden="true">
          {person.avatar_path ? <img src={photoUrl(person.avatar_path)} alt="" /> : person.username[0].toUpperCase()}
        </div>
        <div>
          <h1>{person.username}</h1>
          <p className="muted">
            {person.recipe_count} recipes · {person.follower_count} followers · {person.following_count} following
          </p>
          {!person.is_me && (
            <button type="button" className={`follow-pill ${person.is_following ? 'following' : ''}`} onClick={toggleFollow} disabled={busy}>
              {person.is_following ? 'Following' : 'Follow'}
            </button>
          )}
        </div>
      </header>

      <h2 className="section-title">Recipes</h2>
      {recipes.length === 0 ? (
        <p className="empty-state">No recipes posted yet.</p>
      ) : (
        <ul className="feed-grid">
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <RecipeCard recipe={recipe} />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
