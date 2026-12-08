import { cn } from '@/lib/utils'
import { formatTaka } from '@/lib/money'

/** A plain amount in taka, tabular figures. */
export function Amount({ poisha, className }: { poisha: number; className?: string }) {
  return <span className={cn('num', className)}>{formatTaka(poisha)}</span>
}

/**
 * A balance with ledger inks: green when the mess owes the member ("gets back"), red when the
 * member owes. Meaning is never colour alone: either the words, or a +/− sign when the label is
 * hidden (table cells).
 */
export function Balance({
  poisha,
  className,
  showLabel = true,
}: {
  poisha: number
  className?: string
  showLabel?: boolean
}) {
  const tone = poisha > 0 ? 'gets' : poisha < 0 ? 'owes' : 'even'
  const sign = showLabel || tone === 'even' ? '' : tone === 'gets' ? '+' : '−'
  return (
    <span
      className={cn(
        'num inline-flex items-baseline gap-1.5 font-semibold',
        tone === 'gets' && 'text-gets',
        tone === 'owes' && 'text-owes',
        tone === 'even' && 'text-muted-foreground',
        className,
      )}
    >
      <span>
        {sign}
        {formatTaka(Math.abs(poisha))}
      </span>
      {showLabel && <span className="text-xs font-medium">{tone === 'gets' ? 'gets back' : tone === 'owes' ? 'owes' : 'settled'}</span>}
    </span>
  )
}
