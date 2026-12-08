/**
 * Avatar traits. Each person picks them at sign-up (or the owner picks for a member without an
 * account). Stored as a small JSON object; anything missing or unknown falls back to a default,
 * and someone with no avatar at all gets a stable look invented from their name.
 */

export const SKINS = ['fair', 'medium', 'tan', 'dark'] as const
export const HAIRS = ['short', 'long', 'curly', 'bald'] as const
export const BUILDS = ['slim', 'average', 'chubby'] as const

export type Skin = (typeof SKINS)[number]
export type Hair = (typeof HAIRS)[number]
export type Build = (typeof BUILDS)[number]

export interface AvatarTraits {
  skin: Skin
  hair: Hair
  build: Build
  glasses: boolean
}

export const DEFAULT_AVATAR: AvatarTraits = { skin: 'medium', hair: 'short', build: 'average', glasses: false }

const pick = <T extends string>(list: readonly T[], value: unknown, fallback: T): T =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : fallback

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Turns whatever is stored (or nothing) into a complete, valid set of traits. */
export function resolveAvatar(stored: unknown, name: string): AvatarTraits {
  const isObject = typeof stored === 'object' && stored !== null && !Array.isArray(stored)
  const obj = isObject ? (stored as Record<string, unknown>) : null
  const hasAnyTrait = obj !== null && ['skin', 'hair', 'build', 'glasses'].some((k) => k in obj)

  if (!hasAnyTrait) {
    const h = hash(name.trim().toLowerCase())
    return {
      skin: SKINS[h % SKINS.length]!,
      hair: HAIRS[(h >>> 3) % (HAIRS.length - 1)]!, // invented looks are never bald
      build: BUILDS[(h >>> 6) % BUILDS.length]!,
      glasses: (h >>> 9) % 4 === 0,
    }
  }
  return {
    skin: pick(SKINS, obj!.skin, DEFAULT_AVATAR.skin),
    hair: pick(HAIRS, obj!.hair, DEFAULT_AVATAR.hair),
    build: pick(BUILDS, obj!.build, DEFAULT_AVATAR.build),
    glasses: typeof obj!.glasses === 'boolean' ? obj!.glasses : DEFAULT_AVATAR.glasses,
  }
}
