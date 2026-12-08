import { describe, expect, test } from 'vitest'
import { formatTaka } from './money'

describe('formatTaka', () => {
  test('formats whole taka with the taka sign and thousands separator', () => {
    expect(formatTaka(205300)).toBe('৳2,053')
  })

  test('shows negative amounts with a minus sign', () => {
    expect(formatTaka(-30600)).toBe('-৳306')
  })

  test('shows two decimals when asked, for the meal rate', () => {
    expect(formatTaka(5132.352941, { decimals: 2 })).toBe('৳51.32')
  })
})
