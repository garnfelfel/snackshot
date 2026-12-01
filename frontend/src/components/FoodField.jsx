// Decorative layer: food emojis slowly drifting behind the whole site.
// It is purely visual (aria-hidden, no pointer events), so it never gets in the way.
const FOODS = ['🥕', '🍅', '🥦', '🧀', '🍳', '🥑', '🍋', '🍄', '🌶️', '🥚', '🍞', '🥛', '🍗', '🧄', '🥬', '🍓', '🫑', '🥩']

export default function FoodField() {
  return (
    <div className="food-field" aria-hidden="true">
      {FOODS.map((food, index) => (
        <span
          key={`${food}-${index}`}
          className="food-item"
          style={{
            left: `${(index * 37) % 96}%`,
            top: `${(index * 53) % 92}%`,
            fontSize: `${26 + (index % 4) * 10}px`,
            animationDuration: `${9 + (index % 5) * 2}s`,
            animationDelay: `${-index * 1.3}s`,
          }}
        >
          {food}
        </span>
      ))}
    </div>
  )
}
