import { describe, expect, test } from 'vitest'
import { DEFAULT_AVATAR, resolveAvatar } from './avatar'

describe('resolveAvatar', () => {
  test('keeps valid traits as given', () => {
    const a = { skin: 'dark', hair: 'long', build: 'chubby', glasses: true } as const
    expect(resolveAvatar(a, 'Babu')).toEqual(a)
  })

  test('replaces an unknown value with a sensible default for that trait only', () => {
    const r = resolveAvatar({ skin: 'purple', hair: 'long', build: 'average', glasses: true }, 'X')
    expect(r.skin).toBe(DEFAULT_AVATAR.skin)
    expect(r.hair).toBe('long')
    expect(r.glasses).toBe(true)
  })

  test('without an avatar, invents a stable look from the name (same name, same look)', () => {
    expect(resolveAvatar(null, 'Dipu')).toEqual(resolveAvatar(undefined, 'Dipu'))
    expect(resolveAvatar(null, 'Dipu')).toEqual(resolveAvatar({}, 'Dipu'))
  })

  test('different names do not all get the same look', () => {
    const looks = new Set(['Asif', 'Babu', 'Chayan', 'Dipu', 'Emon', 'Nabil', 'Tanvir', 'Rafi'].map((n) => JSON.stringify(resolveAvatar(null, n))))
    expect(looks.size).toBeGreaterThan(3)
  })

  test('ignores junk that is not an object', () => {
    expect(resolveAvatar('long hair', 'Chayan')).toEqual(resolveAvatar(null, 'Chayan'))
    expect(resolveAvatar(42, 'Chayan')).toEqual(resolveAvatar(null, 'Chayan'))
  })
})
