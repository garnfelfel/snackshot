// Smart matching for the ingredient box. Given what the user typed, return the
// best-matching known ingredients. Nothing here changes what the user typed:
// the caller decides whether a suggestion is picked.

// Lowercase, strip accents and extra spaces, so "Crème" matches "creme".
export function normalize(text) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

// Number of single-letter edits (insert, delete, replace) between two strings.
export function editDistance(a, b) {
  if (a === b) return 0
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[b.length]
}

// How many typos we forgive. Short words must match more closely,
// otherwise "egg" would match "leg" and similar noise.
function allowedTypos(query) {
  if (query.length >= 6) return 2
  if (query.length >= 4) return 1
  return 0
}

// Lower score is a better match. Returns null when the name does not match.
export function matchScore(query, name) {
  const q = normalize(query)
  const n = normalize(name)
  if (!q || !n) return null
  if (n === q) return 0
  if (n.startsWith(q)) return 1
  const words = n.split(' ')
  if (words.some((word) => word.startsWith(q))) return 2
  if (n.includes(q)) return 3

  const typos = allowedTypos(q)
  if (typos === 0) return null
  // Compare the query with each word, and with the same-length start of each word,
  // so a typo in a partly typed word ("tomatoe" -> "tomato") still matches.
  let best = null
  for (const word of words) {
    const distance = Math.min(
      editDistance(q, word),
      editDistance(q, word.slice(0, q.length + 1)),
    )
    if (distance <= typos && (best === null || distance < best)) best = distance
  }
  return best === null ? null : 4 + best
}

// Best matches first: exact, then starts-with, then word-start, contains, typos.
// Ties prefer shorter names, then alphabetical order. Names already in `exclude` are skipped.
export function searchIngredients(query, names, { exclude = [], limit = 6 } = {}) {
  const skip = new Set(exclude.map(normalize))
  const scored = []
  for (const name of names) {
    if (skip.has(normalize(name))) continue
    const score = matchScore(query, name)
    if (score !== null) scored.push({ name, score })
  }
  scored.sort(
    (a, b) =>
      a.score - b.score || a.name.length - b.name.length || a.name.localeCompare(b.name),
  )
  return scored.slice(0, limit).map((item) => item.name)
}
