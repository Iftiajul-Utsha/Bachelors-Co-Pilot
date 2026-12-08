import { useId } from 'react'
import { BUILDS, HAIRS, resolveAvatar, SKINS, type AvatarTraits, type Build, type Hair, type Skin } from '@/lib/avatar'
import { cn } from '@/lib/utils'

const SKIN_TONE: Record<Skin, string> = { fair: '#f3cfb0', medium: '#dba878', tan: '#b97c4e', dark: '#6a4529' }
const HAIR_COLOR = '#1d1713'
// Long hair is a warmer brown than the other styles, so its swept strands show up.
const LONG_HAIR = '#4a3230'
const LONG_HAIR_SHINE = '#86655e'
const SHIRT = '#2a2a2f'
const HEAD_WIDTH: Record<Build, number> = { slim: 0.88, average: 1, chubby: 1.22 }
const BODY: Record<Build, string> = {
  slim: 'M10 48 C10 40 16 35.5 24 35.5 C32 35.5 38 40 38 48 Z',
  average: 'M6 48 C6 39 14 35 24 35 C34 35 42 39 42 48 Z',
  chubby: 'M0 48 C0 38 11 33.5 24 33.5 C37 33.5 48 38 48 48 Z',
}

/**
 * A small cartoon person drawn from traits (skin, hair, build, glasses). Plain SVG, no images,
 * so it stays crisp at any size. Pass `traits` as stored (or nothing): missing parts are filled in
 * from the name so everyone always has a stable look.
 */
export function Avatar({
  traits,
  name,
  size = 28,
  className,
  decorative = true,
}: {
  traits?: unknown
  name: string
  size?: number
  className?: string
  /** Hide from screen readers when the person's name is already shown next to it. */
  decorative?: boolean
}) {
  const a = resolveAvatar(traits, name)
  const clip = useId()
  const sx = HEAD_WIDTH[a.build]
  const skin = SKIN_TONE[a.skin]
  const headScale = `translate(24 22) scale(${sx} 1) translate(-24 -22)`

  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={cn('shrink-0 rounded-full', className)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="24" cy="24" r="24" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="48" height="48" fill="#e6e7ee" />
        {/* shoulders and neck */}
        <path d={BODY[a.build]} fill={SHIRT} />
        <rect x={a.build === 'chubby' ? 19.5 : 21} y="27" width={a.build === 'chubby' ? 9 : 6} height="9" rx="2" fill={skin} />
        <g transform={headScale}>
          <circle cx="14.6" cy="23" r="2.2" fill={skin} />
          <circle cx="33.4" cy="23" r="2.2" fill={skin} />
          <ellipse cx="24" cy="22" rx="9.5" ry="10.6" fill={skin} />
          {a.build === 'chubby' && (
            <>
              <ellipse cx="17.2" cy="27" rx="2.6" ry="2" fill="#d4675c" opacity="0.22" />
              <ellipse cx="30.8" cy="27" rx="2.6" ry="2" fill="#d4675c" opacity="0.22" />
            </>
          )}
          <HairFront hair={a.hair} />
          <circle cx="20" cy="23" r="1.15" fill="#2a1d14" />
          <circle cx="28" cy="23" r="1.15" fill="#2a1d14" />
          <path d="M21.4 28.2 Q24 30.3 26.6 28.2" fill="none" stroke="#2a1d14" strokeWidth="1" strokeLinecap="round" />
          {a.glasses && (
            <g fill="none" stroke="#1d1d22" strokeWidth="1.1">
              <circle cx="20" cy="23" r="3.5" fill="rgb(255 255 255 / 0.25)" />
              <circle cx="28" cy="23" r="3.5" fill="rgb(255 255 255 / 0.25)" />
              <path d="M23.5 23 H24.5" strokeLinecap="round" />
            </g>
          )}
        </g>
      </g>
    </svg>
  )
}

/** Long hair tied up: short sides, a full top swept back into a bun, with strands of texture. */
function TopKnot() {
  return (
    <g>
      {/* bun, behind the swept top */}
      <path d="M20.6 10.8 C15.4 12.6 11.4 10 11.8 6.8 C12.2 3.4 16.4 1.8 19.4 3.4 C22 4.6 22.8 8 20.6 10.8 Z" fill={LONG_HAIR} />
      {/* cropped sides */}
      <g fill={LONG_HAIR} opacity="0.6">
        <path d="M14.7 16 L16.6 16 L16.2 23.4 C15.2 22.4 14.7 20 14.7 16 Z" />
        <path d="M33.3 16 L31.4 16 L31.8 23.4 C32.8 22.4 33.3 20 33.3 16 Z" />
      </g>
      <path d="M14.4 19 C12.8 11.6 16 8.4 19.6 8.2 C23.4 4.8 30.8 5.4 33.8 9.6 C35.6 12.4 35 16 33.6 19 C33 16.4 31.8 14.8 30 14.2 C25.4 12.8 20.4 13.8 16.8 15.8 C15.6 16.6 14.8 17.6 14.4 19 Z" fill={LONG_HAIR} />
      <g fill="none" stroke={LONG_HAIR_SHINE} strokeWidth="0.85" strokeLinecap="round">
        <path d="M31.6 13.4 C29 9.2 23.6 8 19.8 10" />
        <path d="M32.8 10.6 C29.6 7 24.4 6.4 21.4 8.4" />
        <path d="M26.4 12.6 C23.4 11.2 19.8 11.6 17 13.8" />
        <path d="M19.2 5.2 C16.4 4 13.8 5.4 13.6 7.8 M20.2 8 C18.4 6.6 16.4 7.2 15.8 9.2" />
      </g>
      {/* hair tie */}
      <path d="M18.2 10.6 C19.8 10.2 21 9.2 21.6 7.8" fill="none" stroke="#1d1713" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  )
}

function HairFront({ hair }: { hair: Hair }) {
  if (hair === 'bald') return null
  if (hair === 'long') return <TopKnot />
  if (hair === 'curly') {
    return (
      <g fill={HAIR_COLOR}>
        {[
          [15.5, 14.5, 4.1],
          [20, 11, 4.4],
          [27.5, 11, 4.4],
          [32.5, 14.5, 4.1],
          [14.2, 19.6, 3],
          [33.8, 19.6, 3],
          [24, 12.2, 4.2],
        ].map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
    )
  }
  // short
  return <path d="M14.4 20.6 C13.7 12.4 18.6 9.4 24 9.4 C29.4 9.4 34.3 12.4 33.6 20.6 C32 17 28.5 15.2 24 15.2 C19.5 15.2 16 17 14.4 20.6 Z" fill={HAIR_COLOR} />
}

const HAIR_LABEL: Record<Hair, string> = { short: 'Short', long: 'Long', curly: 'Curly', bald: 'Bald' }
const BUILD_LABEL: Record<Build, string> = { slim: 'Slim', average: 'Average', chubby: 'Chubby' }
const SKIN_LABEL: Record<Skin, string> = { fair: 'Fair', medium: 'Medium', tan: 'Tan', dark: 'Dark' }

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="subtext mb-1.5 text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  )
}

const chip = (on: boolean) =>
  cn(
    'inline-flex h-8 items-center rounded-full px-3 text-[0.8125rem] font-medium transition-[background-color,color,transform] duration-150 ease-(--ease-out) active:scale-[0.96]',
    on ? 'ink-glass text-on-ink' : 'bg-white/55 hover:bg-white/85',
  )

/** Pick the four traits with a live preview. Controlled: pass the current traits and onChange. */
export function AvatarPicker({ value, onChange, name }: { value: AvatarTraits; onChange: (next: AvatarTraits) => void; name: string }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="flex shrink-0 flex-col items-center gap-1.5">
        <Avatar traits={value} name={name} size={84} className="ring-1 ring-black/10" />
        <span className="subtext text-[0.75rem] text-muted-foreground">This is you</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3.5">
        <Group label="Skin">
          {SKINS.map((s) => (
            <button
              key={s}
              type="button"
              aria-label={SKIN_LABEL[s]}
              aria-pressed={value.skin === s}
              onClick={() => onChange({ ...value, skin: s })}
              className={cn(
                'size-8 rounded-full ring-offset-2 ring-offset-transparent transition-[box-shadow,transform] duration-150 ease-(--ease-out) active:scale-[0.94]',
                value.skin === s ? 'ring-2 ring-foreground' : 'ring-1 ring-black/15 hover:ring-black/40',
              )}
              style={{ background: SKIN_TONE[s] }}
            />
          ))}
        </Group>
        <Group label="Hair">
          {HAIRS.map((h) => (
            <button key={h} type="button" aria-pressed={value.hair === h} className={chip(value.hair === h)} onClick={() => onChange({ ...value, hair: h })}>
              {HAIR_LABEL[h]}
            </button>
          ))}
        </Group>
        <Group label="Build">
          {BUILDS.map((b) => (
            <button key={b} type="button" aria-pressed={value.build === b} className={chip(value.build === b)} onClick={() => onChange({ ...value, build: b })}>
              {BUILD_LABEL[b]}
            </button>
          ))}
        </Group>
        <Group label="Specs">
          <button type="button" aria-pressed={!value.glasses} className={chip(!value.glasses)} onClick={() => onChange({ ...value, glasses: false })}>
            No specs
          </button>
          <button type="button" aria-pressed={value.glasses} className={chip(value.glasses)} onClick={() => onChange({ ...value, glasses: true })}>
            Specs
          </button>
        </Group>
      </div>
    </div>
  )
}
