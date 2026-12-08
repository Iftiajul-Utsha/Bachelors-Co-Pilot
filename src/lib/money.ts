/** Formats integer poisha as Bangladeshi taka, e.g. 205300 -> "৳2,053". */
export function formatTaka(poisha: number, { decimals = 0 }: { decimals?: number } = {}): string {
  const value = poisha / 100
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency: 'BDT',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}
