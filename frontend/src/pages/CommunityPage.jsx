import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Spinner from '../components/Spinner'
import { photoUrl } from '../services/scanService'
import { followPerson, getFeed, searchPeople, unfollowPerson } from '../services/socialService'
import '../styles/community.css'
import '../styles/social.css'

// Shows a person's photo, or their first letter when they have none.
export function Avatar({ person, className = 'avatar-ring' }) {
  return (
    <span className={className} aria-hidden="true">
      {person.avatar_path ? (
        <img src={photoUrl(person.avatar_path)} alt="" />
      ) : (
        <span>{person.username[0].toUpperCase()}</span>
      )}
    </span>
  )
}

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
    <section aria-label="Find people">
      <h2 className="section-heading">Find people</h2>
      <label className="search-pill">
        <span aria-hidden="true">🔍</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a username…"
          aria-label="Search people by username"
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {results.length > 0 && (
        <ul className="people-grid">
          {results.map((person) => (
            <li key={person.id} className="person-card">
              <Link to={`/people/${person.id}`} className="person-card-main">
                <Avatar person={person} />
                <span>
                  <span className="person-name">{person.username}</span>
                  <span className="person-stats">
                    {person.recipe_count} recipes · {person.follower_count} followers
                  </span>
                </span>
              </Link>
              <button
                type="button"
                className={`follow-pill ${person.is_following ? 'following' : ''}`}
                onClick={() => toggle(person)}
              >
                {person.is_following ? 'Following' : 'Follow'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim() && results.length === 0 && !error && (
        <p className="muted">No one found with that name.</p>
      )}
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
      <header className="community-hero">
        <span className="hero-foods" aria-hidden="true">🍅🥑🍋</span>
        <h1>Community</h1>
        <p>Recipes from the people you follow, and a table to share your own.</p>
        <button type="button" className="hero-cta" onClick={() => navigate('/community/new')}>
          + Post a recipe
        </button>
      </header>

      <PeopleSearch />

      <h2 className="section-heading">From people you follow</h2>
      {error && <p role="alert">{error}</p>}
      {!feed && !error && <Spinner label="Loading the feed..." />}
      {feed && feed.length === 0 && (
        <div className="empty-card">
          <span className="empty-emoji" aria-hidden="true">🍳</span>
          <p>Your feed is empty. Follow a friend above, or post the first recipe of your own.</p>
          <button type="button" onClick={() => navigate('/community/new')}>
            Post a recipe
          </button>
        </div>
      )}
      {feed && feed.length > 0 && (
        <ul className="feed-grid">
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

// A posted recipe as a photo card: the picture fills the card, with the title and author over it.
export function RecipeCard({ recipe }) {
  return (
    <article className="feed-card">
      {recipe.image_path ? (
        <img src={photoUrl(recipe.image_path)} alt="" className="feed-card-photo" />
      ) : (
        <div className="feed-card-photo-empty" aria-hidden="true">🍽️</div>
      )}
      <div className="feed-card-shade" aria-hidden="true" />
      <div className="feed-card-body">
        <h3 className="feed-card-title">
          <Link to={`/community/recipes/${recipe.id}`}>{recipe.title}</Link>
        </h3>
        {recipe.description && <p className="feed-card-desc">{recipe.description}</p>}
        <Link to={`/people/${recipe.author.id}`} className="author-chip">
          <span className="author-chip-avatar" aria-hidden="true">
            {recipe.author.avatar_path ? (
              <img src={photoUrl(recipe.author.avatar_path)} alt="" />
            ) : (
              recipe.author.username[0].toUpperCase()
            )}
          </span>
          {recipe.author.username}
        </Link>
      </div>
    </article>
  )
}
