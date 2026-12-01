import client from '../api/client'

// Counts for the profile page: scans, detected items, favorites, last scan.
export async function getProfileStats() {
  const res = await client.get('/users/me/stats')
  return res.data
}

// Sets the profile photo. Returns the updated user.
export async function uploadAvatar(file) {
  const form = new FormData()
  form.append('file', file)
  const res = await client.post('/users/me/avatar', form)
  return res.data
}

// Removes the profile photo. Returns the updated user.
export async function removeAvatar() {
  const res = await client.delete('/users/me/avatar')
  return res.data
}
