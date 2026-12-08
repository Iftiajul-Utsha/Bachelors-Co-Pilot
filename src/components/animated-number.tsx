import { useEffect, useRef, useState } from 'react'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Tweens a number to its new value (ease-out, 650ms) so changes are noticed.
 * The final value is always exact; only intermediate frames are interpolated.
 */
export function AnimatedNumber({
  value,
  format,
  className,
}: {
  value: number
  format: (n: number) => string
  className?: string
}) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)

  useEffect(() => {
    const start = from.current
    if (start === value || reduced()) {
      from.current = value
      setShown(value)
      return
    }
    const t0 = performance.now()
    let frame = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 650)
      const eased = 1 - Math.pow(1 - p, 4)
      setShown(p === 1 ? value : start + (value - start) * eased)
      if (p < 1) frame = requestAnimationFrame(tick)
      else from.current = value
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      from.current = value
    }
  }, [value])

  return <span className={`num ${className ?? ''}`}>{format(shown)}</span>
}
