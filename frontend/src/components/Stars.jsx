export default function Stars({ value, count, className = '' }) {
  if (!count) return null
  return (
    <span className={`text-sm text-gold ${className}`} aria-label={`${value} out of 5 from ${count} reviews`}>
      ★ {value.toFixed(1)} <span className="text-muted">({count})</span>
    </span>
  )
}
