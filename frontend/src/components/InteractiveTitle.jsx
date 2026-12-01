// A title whose letters react to the mouse: each one lifts and tilts when hovered.
export default function InteractiveTitle({ text }) {
  return (
    <h1 className="interactive-title" aria-label={text}>
      {[...text].map((letter, index) => (
        <span
          key={`${letter}-${index}`}
          className="letter"
          aria-hidden="true"
          style={{ animationDelay: `${index * 80}ms` }}
        >
          {letter}
        </span>
      ))}
    </h1>
  )
}
