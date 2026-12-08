import { EyeIcon, EyeOffIcon, MapPinIcon } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { cn } from '@/lib/utils'

export const APP_NAME = "Bachelors' Co-Pilot"
export const TAGLINE = 'Saves your time to waste them elsewhere'

/** The mark: a folded paper plane (the co-pilot) on smoked glass. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('ink-glass flex size-9 shrink-0 items-center justify-center rounded-[11px]', className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-[58%]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
        <path d="M3.5 11.2 20.5 3.8l-4.6 16.4-5.1-5.6-7.3-3.4Z" />
        <path d="M20.5 3.8 10.8 14.6v5.2l2.6-3.3" />
      </svg>
    </span>
  )
}

/** "Bachelors' Co-Pilot" set in the serif, with Co-Pilot in italic. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-serif text-[1.15rem] leading-none font-semibold tracking-[-0.01em]', className)} aria-label={APP_NAME}>
      <span aria-hidden>
        Bachelors’ <span className="italic font-medium">Co-Pilot</span>
      </span>
    </span>
  )
}

export function Brand({ className, showTagline = false }: { className?: string; showTagline?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <Logo />
      <div className="flex min-w-0 flex-col gap-1">
        <Wordmark />
        {showTagline && <span className="subtext text-[0.75rem] leading-none text-muted-foreground">{TAGLINE}</span>}
      </div>
    </div>
  )
}

/** A mess's own name, in the serif display cut, with its address underneath in small text. */
export function MessName({
  name,
  address,
  size = 'md',
  className,
}: {
  name: string
  address?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  return (
    <div className={cn('flex min-w-0 flex-col', size === 'lg' ? 'gap-2' : 'gap-0.5', className)}>
      <span
        className={cn(
          'truncate font-serif font-bold tracking-[-0.02em]',
          size === 'sm' && 'text-[1.05rem] leading-tight',
          size === 'md' && 'text-[1.35rem] leading-tight',
          size === 'lg' && 'text-[2.6rem] leading-[1] sm:text-[3.4rem]',
        )}
        style={{ fontVariationSettings: "'opsz' 72" }}
      >
        {name}
      </span>
      {address && (
        <span className={cn('flex items-start gap-1 text-muted-foreground', size === 'lg' ? 'text-[0.8125rem]' : 'text-[0.6875rem] leading-snug')}>
          <MapPinIcon className={cn('mt-[0.15em] shrink-0', size === 'lg' ? 'size-3.5' : 'size-3')} aria-hidden />
          <span className={size === 'lg' ? '' : 'line-clamp-2'}>{address}</span>
        </span>
      )}
    </div>
  )
}

/** Password field with a show/hide eye button. */
export function PasswordInput(props: Omit<ComponentProps<typeof InputGroupInput>, 'type'>) {
  const [shown, setShown] = useState(false)
  return (
    <InputGroup>
      <InputGroupInput {...props} type={shown ? 'text' : 'password'} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        >
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
