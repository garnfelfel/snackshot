import client from '../api/client'

export async function getFavorites() {
  const res = await client.get('/favorites')
  return res.data
}

// recipe = { recipe_id, recipe_title, recipe_image }
export async function addFavorite(recipe) {
  const res = await client.post('/favorites', recipe)
  return res.data
}

export async function removeFavorite(recipeId) {
  await client.delete(`/favorites/${encodeURIComponent(recipeId)}`)
}
