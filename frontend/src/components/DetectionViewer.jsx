import { useState } from 'react'
import '../styles/scan.css'

// Shows a photo with a box drawn around each detected food.
// Boxes are stored in pixels of the original photo, so they are shown as percentages
// of the photo's size and stay in place when the screen is narrow.
export default function DetectionViewer({ src, items }) {
  const [size, setSize] = useState(null)

  return (
    <div className="detection-viewer">
      <img
        src={src}
        alt="Your fridge photo"
        onLoad={(event) => setSize({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })}
      />
      {size &&
        items.map((item, index) => (
          <div
            key={`${item.label}-${index}`}
            className={`detect-box ${item.excluded ? 'excluded' : ''}`}
            style={{
              left: `${(item.box_x / size.w) * 100}%`,
              top: `${(item.box_y / size.h) * 100}%`,
              width: `${(item.box_width / size.w) * 100}%`,
              height: `${(item.box_height / size.h) * 100}%`,
            }}
          >
            <span className="detect-tag">{item.excluded ? `${item.label} (excluded)` : item.label}</span>
          </div>
        ))}
    </div>
  )
}
