import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CameraCapture from '../components/CameraCapture'
import Spinner from '../components/Spinner'
import { uploadScan } from '../services/scanService'

export default function ScanPage() {
  const navigate = useNavigate()
  const [photo, setPhoto] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  // A preview URL for the chosen photo, released when it changes or the page closes.
  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const retake = () => {
    setPhoto(null)
    setResult(null)
    setError('')
  }

  const analyze = async () => {
    setUploading(true)
    setError('')
    setResult(null)
    try {
      setResult(await uploadScan(photo))
    } catch (err) {
      if (err.response?.status === 404) {
        setError('The scan service is not ready yet. The photo was not saved.')
      } else {
        setError(err.response?.data?.detail || 'Upload failed. Please try again.')
      }
    } finally {
      setUploading(false)
    }
  }

  const findRecipes = () => {
    const labels = (result?.items || []).map((item) => item.label)
    if (labels.length === 0) return
    navigate(`/recipes?ingredients=${encodeURIComponent(labels.join(','))}`)
  }

  return (
    <main>
      <h1>Scan your fridge</h1>
      <p>Open the camera, take a photo of your fridge, then analyze it.</p>

      {!photo && <CameraCapture onPhoto={setPhoto} />}

      {photo && (
        <section className="card fade-up">
          <img src={previewUrl} alt="Your fridge photo" className="scan-preview" />
          <div className="chips">
            <button type="button" onClick={analyze} disabled={uploading}>
              {uploading ? 'Analyzing...' : 'Analyze photo'}
            </button>
            <button type="button" className="secondary" onClick={retake} disabled={uploading}>
              Retake
            </button>
          </div>
          {uploading && <Spinner label="Sending your photo..." />}
        </section>
      )}

      {error && <p role="alert">{error}</p>}

      {result && (
        <section className="card fade-up" aria-label="Scan result">
          <h2>Scan #{result.id}</h2>
          {result.items?.length > 0 ? (
            <>
              <ul>
                {result.items.map((item) => (
                  <li key={item.id}>
                    {item.label} ({Math.round(item.confidence * 100)}%)
                  </li>
                ))}
              </ul>
              <button type="button" onClick={findRecipes}>
                Find recipes
              </button>
            </>
          ) : (
            <p>No food found in this photo. Try another angle or better light.</p>
          )}
        </section>
      )}
    </main>
  )
}
