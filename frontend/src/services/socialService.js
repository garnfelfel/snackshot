import client from '../api/client'

// Recipes posted by users.
export async function getFeed() {
  return (await client.get('/feed')).data
}

export async function createUserRecipe(recipe) {
  return (await client.post('/user-recipes', recipe)).data
}

export async function getUserRecipe(id) {
  return (await client.get(`/user-recipes/${encodeURIComponent(id)}`)).data
}

export async function deleteUserRecipe(id) {
  await client.delete(`/user-recipes/${encodeURIComponent(id)}`)
}

export async function uploadRecipeImage(id, file) {
  const form = new FormData()
  form.append('file', file)
  return (await client.put(`/user-recipes/${encodeURIComponent(id)}/image`, form)).data
}

// People.
export async function searchPeople(query) {
  return (await client.get('/people/search', { params: { q: query } })).data
}

export async function getPerson(id) {
  return (await client.get(`/people/${encodeURIComponent(id)}`)).data
}

export async function getPersonRecipes(id) {
  return (await client.get(`/people/${encodeURIComponent(id)}/recipes`)).data
}

export async function followPerson(id) {
  await client.post(`/people/${encodeURIComponent(id)}/follow`)
}

export async function unfollowPerson(id) {
  await client.delete(`/people/${encodeURIComponent(id)}/follow`)
}

// Sharing recipes with another user.
// share = { recipient_username, source: 'mealdb' | 'user', ref, title, image }
export async function shareRecipe(share) {
  return (await client.post('/shares', share)).data
}

export async function getInbox() {
  return (await client.get('/shares/inbox')).data
}

export async function getUnseenCount() {
  return (await client.get('/shares/unseen-count')).data.count
}

export async function markShareSeen(id) {
  await client.put(`/shares/${encodeURIComponent(id)}/seen`)
}
