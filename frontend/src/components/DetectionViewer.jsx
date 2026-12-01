import { useState } from 'react'

// Shows a photo with a box drawn around each detected food.
// Boxes are stored in pixels of the original photo, so they are shown as percentages
// of the photo's size and stay in place when the screen is narrow.
export default function DetectionViewer({ src, items }) {
  const [size, setSize] = useState(null)

  return (
    <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
      <img
        src={src}
        alt="Your fridge photo"
        onLoad={(event) => setSize({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })}
        style={{ display: 'block', maxWidth: '100%', height: 'auto', borderRadius: '8px' }}
      />
      {size &&
        items.map((item, index) => (
          <div
            key={`${item.label}-${index}`}
            style={{
              position: 'absolute',
              left: `${(item.box_x / size.w) * 100}%`,
              top: `${(item.box_y / size.h) * 100}%`,
              width: `${(item.box_width / size.w) * 100}%`,
              height: `${(item.box_height / size.h) * 100}%`,
              // Excluded foods (diet or allergies) get a grey dashed box, so they stay visible but clearly different.
              border: item.excluded ? '2px dashed #6b7280' : '2px solid #7c3aed',
              borderRadius: '4px',
              pointerEvents: 'none',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                transform: 'translateY(-100%)',
                background: item.excluded ? '#6b7280' : '#7c3aed',
                color: '#fff',
                fontSize: '0.75rem',
                padding: '0 4px',
                borderRadius: '4px',
                whiteSpace: 'nowrap',
              }}
            >
              {item.excluded ? `${item.label} (excluded)` : item.label}
            </span>
          </div>
        ))}
    </div>
  )
}
