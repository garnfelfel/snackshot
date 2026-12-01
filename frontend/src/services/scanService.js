import client from '../api/client'

// Sends a photo to the backend. The backend stores it and runs the detection.
// The form field is called "file": it must match the name the POST /scans route expects.
export async function uploadScan(file) {
  const form = new FormData()
  form.append('file', file)
  const res = await client.post('/scans', form)
  return res.data
}

export async function getScans() {
  const res = await client.get('/scans')
  return res.data
}

export async function getScan(id) {
  const res = await client.get(`/scans/${encodeURIComponent(id)}`)
  return res.data
}

// Full URL of a saved photo, e.g. "/uploads/abc.jpg" from a scan.
export function photoUrl(imagePath) {
  return `${client.defaults.baseURL}${imagePath}`
}
