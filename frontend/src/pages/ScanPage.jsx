import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import CameraCapture from '../components/CameraCapture'
import DetectionViewer from '../components/DetectionViewer'
import IngredientList from '../components/IngredientList'
import Spinner from '../components/Spinner'
import { photoUrl, uploadScan } from '../services/scanService'
import '../styles/scan.css'
import '../styles/community.css'
import '../styles/social.css'
import '../styles/scanpage.css'

// Only foods that fit the user's diet go into the ingredient list.
const labelsOf = (scan) => scan.items.filter((item) => !item.excluded).map((item) => item.label)
const excludedLabelsOf = (scan) => scan.items.filter((item) => item.excluded).map((item) => item.label)

export default function ScanPage() {
  const navigate = useNavigate()
  const location = useLocation()
  // Opening a past scan from the History page passes it in as location state.
  const fromHistory = location.state?.scan ?? null

  const [photo, setPhoto] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [scan, setScan] = useState(fromHistory)
  const [ingredients, setIngredients] = useState(fromHistory ? labelsOf(fromHistory) : [])
  const [error, setError] = useState('')

  // A preview URL for the chosen photo, released when it changes or the page closes.
  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const startOver = () => {
    setPhoto(null)
    setScan(null)
    setIngredients([])
    setError('')
  }

  const analyze = async () => {
    setUploading(true)
    setError('')
    try {
      const result = await uploadScan(photo)
      setScan(result)
      setIngredients(labelsOf(result))
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const findRecipes = () => {
    if (ingredients.length === 0) return
    navigate(`/recipes?ingredients=${encodeURIComponent(ingredients.join(','))}`)
  }

  return (
    <main className="scan-page">
      <header className="community-hero scan-hero">
        <span className="hero-foods" aria-hidden="true">📸🥕🍅</span>
        <h1>Scan your fridge</h1>
        <p>Snap a photo, check what was found, then find a dinner.</p>
      </header>

      {!photo && !scan && (
        <div className="scan-stage-card">
          <span className="scan-emoji" aria-hidden="true">🧊</span>
          <p className="scan-hint">Point your camera at the shelves. The brighter the light, the better the result.</p>
          <CameraCapture onPhoto={setPhoto} />
        </div>
      )}

      {photo && !scan && (
        <section className={`scan-stage-card scan-preview-card ${uploading ? 'scanning' : ''}`}>
          <div className="scan-preview-frame">
            <img src={previewUrl} alt="Your fridge photo" className="scan-preview" />
            {uploading && <span className="scan-line" aria-hidden="true" />}
          </div>
          <div className="scan-actions">
            <button type="button" onClick={analyze} disabled={uploading}>
              {uploading ? 'Looking inside…' : '🔍 Analyze photo'}
            </button>
            <button type="button" className="secondary" onClick={startOver} disabled={uploading}>
              Retake
            </button>
          </div>
          {uploading && <Spinner label="Sending your photo..." />}
        </section>
      )}

      {error && <p role="alert" className="scan-error">{error}</p>}

      {scan && (
        <section className="scan-result-card fade-up" aria-label="Scan result">
          <div className="scan-result-title">
            <h2>Scan #{scan.id}</h2>
            <button type="button" className="secondary" onClick={startOver}>
              New scan
            </button>
          </div>

          <DetectionViewer src={photoUrl(scan.image_path)} items={scan.items} />

          {scan.items.length === 0 && (
            <p className="empty-state">No food found in this photo. You can still add ingredients by hand.</p>
          )}
          {excludedLabelsOf(scan).length > 0 && (
            <p className="excluded-note">
              Left out because of your diet or allergies (dashed boxes): {excludedLabelsOf(scan).join(', ')}
            </p>
          )}

          <h3 className="section-title">Your ingredients</h3>
          <IngredientList ingredients={ingredients} onChange={setIngredients} />

          <div className="scan-actions sticky-actions">
            <button type="button" onClick={findRecipes} disabled={ingredients.length === 0}>
              🍳 Find recipes with these
            </button>
          </div>
        </section>
      )}
    </main>
  )
}
