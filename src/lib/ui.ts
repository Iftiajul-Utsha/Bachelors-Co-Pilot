import type { CSSProperties } from 'react'
import type { TransactionKind } from '@/data/queries'

// Shrinking gaps and shrinking travel: the lead (0) moves most, later panes less (choreograph skill).
const RISE_DELAY = [0, 45, 85, 120, 150, 175, 195, 210]
const RISE_Y = [14, 11, 9, 8, 7, 6, 6, 6]

/** Props for a pane that joins the first-screen entrance (see index.css [data-rise]). */
export function rise(i: number) {
  const k = Math.min(i, RISE_DELAY.length - 1)
  return {
    'data-rise': '',
    style: { '--rise-delay': `${RISE_DELAY[k]}ms`, '--rise-y': `${RISE_Y[k]}px` } as CSSProperties,
  }
}

/** After the first screen has played its entrance, later screens only cross-fade. */
export function markSettled() {
  window.setTimeout(() => document.documentElement.setAttribute('data-settled', ''), 900)
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export const KIND_LABEL: Record<TransactionKind, string> = {
  bazar: 'Bazar',
  deposit: 'Cash in',
  withdrawal: 'Cash out',
  shared: 'Shared bill',
}
