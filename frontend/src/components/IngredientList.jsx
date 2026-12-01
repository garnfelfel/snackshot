import { useState } from 'react'
import '../styles/scan.css'

// The ingredients the user will search recipes with: remove a chip, or type one to add it.
export default function IngredientList({ ingredients, onChange }) {
  const [draft, setDraft] = useState('')

  const add = () => {
    const name = draft.trim().toLowerCase()
    setDraft('')
    if (!name || ingredients.includes(name)) return
    onChange([...ingredients, name])
  }

  const remove = (name) => {
    onChange(ingredients.filter((item) => item !== name))
  }

  return (
    <div>
      {ingredients.length > 0 ? (
        <ul className="ingredient-list" aria-label="Ingredients">
          {ingredients.map((name) => (
            <li key={name}>
              <button
                type="button"
                className="ingredient-chip"
                onClick={() => remove(name)}
                aria-label={`Remove ${name}`}
              >
                {name}
                <span className="ingredient-chip-remove" aria-hidden="true">
                  ×
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state">No ingredients yet. Add one below.</p>
      )}

      <form
        className="add-ingredient"
        onSubmit={(event) => {
          event.preventDefault()
          add()
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add an ingredient"
          aria-label="Add an ingredient"
          autoComplete="off"
        />
        <button type="submit" className="secondary" disabled={!draft.trim()}>
          Add
        </button>
      </form>
    </div>
  )
}
