import client from '../api/client'

// Recipes that use the given ingredients, filtered by the user's diet on the backend.
export async function searchRecipes(ingredients) {
  const res = await client.get('/recipes', {
    params: { ingredients: ingredients.join(',') },
  })
  return res.data
}

export async function getRecipe(id) {
  const res = await client.get(`/recipes/${encodeURIComponent(id)}`)
  return res.data
}
