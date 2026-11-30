import { useEffect, useRef, useState } from 'react'

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB, same limit as the backend
const ALLOWED_TYPES = ['image/jpeg', 'image/png']

// Opens the camera, shows a live view, and takes a photo. Falls back to choosing a file.
export default function CameraCapture({ onPhoto }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [error, setError] = useState('')

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraOn(false)
  }

  // Turn the camera off when the page is left.
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  // Connect the camera stream to the video element once it is on screen.
  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
    }
  }, [cameraOn])

  const startCamera = async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Your browser cannot open the camera. Choose a photo instead.')
      return
    }
    try {
      // "environment" asks for the back camera on phones.
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      setCameraOn(true)
    } catch {
      setError('The camera is blocked or not found. Allow camera access, or choose a photo instead.')
    }
  }

  const takePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError('Could not take the photo. Please try again.')
          return
        }
        stopCamera()
        onPhoto(new File([blob], `fridge-${Date.now()}.jpg`, { type: 'image/jpeg' }))
      },
      'image/jpeg',
      0.92,
    )
  }

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = '' // allow choosing the same file again later
    if (!file) return
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please choose a JPG or PNG photo.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('The photo is larger than 10 MB.')
      return
    }
    setError('')
    onPhoto(file)
  }

  return (
    <div className="camera">
      {cameraOn ? (
        <>
          <video ref={videoRef} className="camera-view" autoPlay playsInline muted />
          <div className="chips">
            <button type="button" onClick={takePhoto}>
              📷 Take photo
            </button>
            <button type="button" className="secondary" onClick={stopCamera}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={startCamera}>
          📷 Open camera
        </button>
      )}

      <p>
        <label className="button secondary">
          Choose a photo instead
          <input type="file" accept="image/jpeg,image/png" hidden onChange={handleFile} />
        </label>
      </p>

      {error && <p role="alert">{error}</p>}
    </div>
  )
}
