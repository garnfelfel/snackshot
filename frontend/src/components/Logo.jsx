// Snackshot logo: a small camera lens over a plate. Pure SVG, so it scales for any screen.
export default function Logo({ size = 28 }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="#e4572e" />
        <circle cx="16" cy="16" r="9" fill="#fbf8f4" />
        <circle cx="16" cy="16" r="5" fill="#3c8d5a" />
      </svg>
      <span>Snackshot</span>
    </span>
  )
}
