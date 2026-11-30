// Small loading indicator. Reusable by any page.
export default function Spinner({ label = 'Loading...' }) {
  return (
    <div role="status" aria-live="polite" style={{ textAlign: 'center', padding: '2rem' }}>
      <div
        aria-hidden="true"
        style={{
          width: '2rem',
          height: '2rem',
          margin: '0 auto 0.5rem',
          border: '3px solid #ccc',
          borderTopColor: '#7c3aed',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
        }}
      />
      <span>{label}</span>
      <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
    </div>
  )
}
