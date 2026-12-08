import { useEffect, useRef } from 'react'

/**
 * The grey "sculpture" the glass panes float over. Each form moves at its own depth as the page
 * scrolls (parallax) and drifts slowly on its own. Transforms are written straight onto each
 * layer inside one rAF per scroll frame (no CSS-variable cascade), so it stays on the compositor.
 */
const FORMS = [
  { depth: 0.12, className: 'left-[-12%] top-[-18%] size-[62vmax]', gradient: 'radial-gradient(closest-side, #ffffff 0%, #f1f1f3 45%, transparent 72%)', drift: 38 },
  { depth: 0.28, className: 'right-[-18%] top-[18%] size-[56vmax]', gradient: 'radial-gradient(closest-side, #8f9098 0%, #b4b5bc 38%, transparent 70%)', drift: 46 },
  { depth: 0.2, className: 'left-[18%] top-[62%] size-[48vmax]', gradient: 'radial-gradient(closest-side, #ffffff 0%, #f3f3f5 48%, transparent 72%)', drift: 54 },
  { depth: 0.36, className: 'left-[-20%] top-[95%] size-[52vmax]', gradient: 'radial-gradient(closest-side, #7d7e86 0%, #aeafb6 36%, transparent 70%)', drift: 60 },
]

export function Sculpture() {
  const layers = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    // Pointer target (-1..1) and an eased current value, so the forms glide instead of snapping.
    const target = { x: 0, y: 0 }
    const eased = { x: 0, y: 0 }
    let frame = 0

    const apply = () => {
      frame = 0
      eased.x += (target.x - eased.x) * 0.08
      eased.y += (target.y - eased.y) * 0.08
      const y = window.scrollY
      layers.current.forEach((el, i) => {
        const d = FORMS[i]!.depth
        if (el) el.style.transform = `translate3d(${(eased.x * d * 90).toFixed(1)}px, ${(-y * d + eased.y * d * 60).toFixed(1)}px, 0)`
      })
      // Keep easing until the forms reach the pointer, then stop (no idle loop).
      if (Math.abs(target.x - eased.x) > 0.001 || Math.abs(target.y - eased.y) > 0.001) frame = requestAnimationFrame(apply)
    }
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }
    const onPointer = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1
      target.y = (e.clientY / window.innerHeight) * 2 - 1
      kick()
    }
    apply()
    window.addEventListener('scroll', kick, { passive: true })
    if (finePointer) window.addEventListener('pointermove', onPointer, { passive: true })
    return () => {
      window.removeEventListener('scroll', kick)
      window.removeEventListener('pointermove', onPointer)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div aria-hidden className="sculpture pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {FORMS.map((form, i) => (
        <div
          key={i}
          ref={(el) => {
            layers.current[i] = el
          }}
          className={`absolute will-change-transform ${form.className}`}
        >
          <div
            className="size-full rounded-full"
            style={{
              background: form.gradient,
              animation: `drift ${form.drift}s var(--ease-in-out) infinite`,
              animationDelay: `${-i * 7}s`,
            }}
          />
        </div>
      ))}
      {/* A faint arc of light, like the folded sheet in the reference. */}
      <svg className="absolute inset-0 size-full opacity-80" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sheen" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M-50 640 C 260 360, 620 760, 1250 180" fill="none" stroke="url(#sheen)" strokeWidth="90" strokeLinecap="round" />
      </svg>
    </div>
  )
}
