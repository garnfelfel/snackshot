import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { photoUrl } from '../services/scanService'
import { followPerson, getFeed, searchPeople, unfollowPerson } from '../services/socialService'
import '../styles/community.css'

// Find people by username and follow them straight from the results.
function PeopleSearch() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const term = query.trim()
    if (!term) {
      setResults([])
      return undefined
    }
    // Wait a moment after typing, so we do not search on every key press.
    const timer = setTimeout(() => {
      searchPeople(term)
        .then((data) => {
          setResults(data)
          setError('')
        })
        .catch(() => setError('Could not search right now.'))
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  const toggle = async (person) => {
    try {
      if (person.is_following) {
        await unfollowPerson(person.id)
      } else {
        await followPerson(person.id)
      }
      setResults((current) =>
        current.map((p) =>
          p.id === person.id
            ? {
                ...p,
                is_following: !p.is_following,
                follower_count: p.follower_count + (p.is_following ? -1 : 1),
              }
            : p,
        ),
      )
    } catch {
      setError('Could not update the follow. Please try again.')
    }
  }

  return (
    <section className="community-panel" aria-label="Find people">
      <h2>Find people</h2>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by username"
        aria-label="Search people by username"
      />
      {error && <p role="alert">{error}</p>}
      {results.length > 0 && (
        <ul className="person-list">
          {results.map((person) => (
            <li key={person.id} className="person-row">
              <Link to={`/people/${person.id}`} className="person-link">
                <span className="mini-avatar" aria-hidden="true">
                  {person.avatar_path ? <img src={photoUrl(person.avatar_path)} alt="" /> : person.username[0].toUpperCase()}
                </span>
                <span>
                  <strong>{person.username}</strong>
                  <span className="muted"> · {person.recipe_count} recipes · {person.follower_count} followers</span>
                </span>
              </Link>
              <button type="button" className={person.is_following ? 'secondary' : ''} onClick={() => toggle(person)}>
                {person.is_following ? 'Following' : 'Follow'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim() && results.length === 0 && !error && <p className="muted">No one found with that name.</p>}
    </section>
  )
}

export default function CommunityPage() {
  const navigate = useNavigate()
  const [feed, setFeed] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getFeed()
      .then(setFeed)
      .catch(() => setError('Could not load the feed. Please try again.'))
  }, [])

  return (
    <main>
      <header className="page-banner">
        <h1>Community</h1>
        <p>Recipes from the people you follow, and a place to share your own.</p>
      </header>

      <div className="chips">
        <button type="button" onClick={() => navigate('/community/new')}>
          + Post a recipe
        </button>
      </div>

      <PeopleSearch />

      <h2 className="section-title">From people you follow</h2>
      {error && <p role="alert">{error}</p>}
      {!feed && !error && <Spinner label="Loading the feed..." />}
      {feed && feed.length === 0 && (
        <p className="empty-state">
          Nothing here yet. Search for a friend above and follow them, or <Link to="/community/new">post your own recipe</Link>.
        </p>
      )}
      {feed && feed.length > 0 && (
        <ul className="recipe-grid">
          {feed.map((recipe) => (
            <li key={recipe.id}>
              <RecipeCard recipe={recipe} />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

// A posted recipe as a card: photo, title, who posted it, and a short description.
export function RecipeCard({ recipe }) {
  return (
    <article className="recipe-card">
      {recipe.image_path ? (
        <img src={photoUrl(recipe.image_path)} alt="" className="recipe-card-image" />
      ) : (
        <div className="recipe-card-image placeholder" aria-hidden="true">🍽️</div>
      )}
      <div className="recipe-card-body">
        <h3>
          <Link to={`/community/recipes/${recipe.id}`}>{recipe.title}</Link>
        </h3>
        <p className="muted">
          by <Link to={`/people/${recipe.author.id}`}>{recipe.author.username}</Link>
        </p>
        {recipe.description && <p>{recipe.description}</p>}
      </div>
    </article>
  )
}
