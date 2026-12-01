import client from '../api/client'

// Counts for the profile page: scans, detected items, favorites, last scan.
export async function getProfileStats() {
  const res = await client.get('/users/me/stats')
  return res.data
}
