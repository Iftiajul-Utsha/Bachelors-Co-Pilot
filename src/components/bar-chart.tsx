import { useId, useState } from 'react'
import { cn } from '@/lib/utils'

export interface Bar {
  key: string
  /** Short axis label, e.g. "M" or "12". */
  label: string
  /** Full label for the tooltip and the table, e.g. "Mon 12 Oct". */
  title: string
  value: number
  display: string
  highlight?: boolean
}

/**
 * Single-series bar chart (dataviz skill): thin bars with rounded data ends on a recessive
 * baseline, a per-column hover tooltip with a hit area wider than the mark, no legend (the title
 * names the series), and a visually hidden table for screen readers.
 * Bars are HTML boxes (not a stretched SVG) so their rounded ends never distort; they grow in
 * with a transform-only animation.
 */
export function BarChart({
  bars,
  caption,
  height = 120,
  showEvery = 1,
}: {
  bars: Bar[]
  caption: string
  height?: number
  showEvery?: number
}) {
  const id = useId()
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...bars.map((b) => b.value))
  const n = bars.length
  const active = hover !== null ? bars[hover] : null
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }

  return (
    <figure className="relative" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="sr-only">
        {caption}
      </figcaption>
      <div className="relative border-b border-black/10" style={{ height }} onPointerLeave={() => setHover(null)}>
        <div className="grid h-full items-end" style={cols} aria-hidden>
          {bars.map((b, i) => (
            <div key={b.key} className="flex h-full items-end justify-center" onPointerEnter={() => setHover(i)}>
              {b.value > 0 && (
                <div
                  className={cn(
                    'bar-grow w-[min(62%,14px)] rounded-t-[4px] transition-opacity duration-150',
                    b.highlight ? 'bg-ink' : 'bg-black/25',
                    hover !== null && hover !== i && 'opacity-45',
                  )}
                  style={{ height: `${Math.max(3, (b.value / max) * 100)}%`, animationDelay: `${120 + i * 14}ms` }}
                />
              )}
            </div>
          ))}
        </div>
        {active && hover !== null && (
          <div
            role="presentation"
            className="pointer-events-none absolute -top-1 z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-on-ink shadow-lg"
            style={{ left: `${((hover + 0.5) / n) * 100}%` }}
          >
            <span className="font-medium">{active.title}</span>
            <span className="num ml-2 opacity-80">{active.display}</span>
          </div>
        )}
      </div>
      <div className="mt-2 grid text-center text-[0.6875rem] text-muted-foreground" style={cols} aria-hidden>
        {bars.map((b, i) => (
          <span key={b.key} className={cn('num', b.highlight && 'font-semibold text-foreground')}>
            {i % showEvery === 0 || b.highlight ? b.label : ''}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {bars.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.title}</th>
              <td>{b.display}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
