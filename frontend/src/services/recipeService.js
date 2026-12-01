import client from '../api/client'

// Recipes that use the given ingredients, filtered by the user's diet on the backend.
// `exclude` is a list of recipe ids the user does not want to see again.
export async function searchRecipes(ingredients, exclude = []) {
  const res = await client.get('/recipes', {
    params: {
      ingredients: ingredients.join(','),
      ...(exclude.length > 0 && { exclude: exclude.join(',') }),
    },
  })
  return res.data
}

export async function getRecipe(id) {
  const res = await client.get(`/recipes/${encodeURIComponent(id)}`)
  return res.data
}
