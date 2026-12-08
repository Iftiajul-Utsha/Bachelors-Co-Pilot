import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Compact glass pill: ‹ label ›. Used for months, weeks and days. */
export function PeriodSwitcher({
  label,
  onPrev,
  onNext,
  nextDisabled,
  prevLabel,
  nextLabel,
  className,
}: {
  label: string
  onPrev: () => void
  onNext: () => void
  nextDisabled?: boolean
  prevLabel: string
  nextLabel: string
  className?: string
}) {
  return (
    <div className={cn('glass flex h-9 items-center gap-1 rounded-full px-1', className)}>
      <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label={prevLabel} onClick={onPrev}>
        <ChevronLeftIcon />
      </Button>
      <span className="num min-w-28 text-center text-[0.8125rem] font-semibold" aria-live="polite">
        {label}
      </span>
      <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label={nextLabel} disabled={nextDisabled} onClick={onNext}>
        <ChevronRightIcon />
      </Button>
    </div>
  )
}
