import {
  ChevronsUpDownIcon,
  HistoryIcon,
  HouseIcon,
  LogOutIcon,
  PlusIcon,
  ScrollTextIcon,
  SettingsIcon,
  UtensilsIcon,
  WalletIcon,
} from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { markSettled, rise } from '@/lib/ui'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { AddEntryProvider, useAddEntry } from '@/components/add-entry'
import { Avatar } from '@/components/avatar'
import { Brand, MessName } from '@/components/brand'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth'
import { useMess } from '@/providers/mess'

const NAV = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: HouseIcon, end: true, mobile: true },
  { to: '/meals', label: 'Meals', short: 'Meals', icon: UtensilsIcon, end: false, mobile: true },
  { to: '/costing', label: 'Costing', short: 'Costing', icon: WalletIcon, end: false, mobile: true },
  { to: '/report', label: 'Report', short: 'Report', icon: ScrollTextIcon, end: false, mobile: true },
  { to: '/activity', label: 'Activity', short: 'Activity', icon: HistoryIcon, end: false, mobile: false },
  { to: '/settings', label: 'Settings', short: 'Settings', icon: SettingsIcon, end: false, mobile: true },
]

export function AppShell() {
  useEffect(markSettled, [])
  return (
    <AddEntryProvider>
      <div className="mx-auto flex min-h-svh max-w-[1320px] gap-5 px-3 sm:px-5 lg:py-5">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="flex flex-1 flex-col gap-4 pt-2 pb-28 lg:gap-5 lg:pb-10">
            <Outlet />
          </main>
        </div>
      </div>
      <MobileTabs />
    </AddEntryProvider>
  )
}

function Sidebar() {
  const { current } = useMess()
  return (
    <aside className="no-print glass sticky top-5 hidden h-[calc(100svh-2.5rem)] w-60 shrink-0 flex-col rounded-[26px] p-4 lg:flex">
      <div className="px-2 pt-1 pb-6">
        <Brand />
      </div>
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            viewTransition
            className={({ isActive }) =>
              cn(
                'group flex h-9 items-center gap-3 rounded-[11px] px-3 text-[0.875rem] font-medium text-muted-foreground transition-colors duration-150 hover:bg-black/[0.04] hover:text-foreground',
                isActive && 'ink-glass text-on-ink hover:bg-[#2a2a2f] hover:text-on-ink',
              )
            }
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      {current && (
        <div className="mt-auto flex flex-col gap-1.5">
          <div className="rounded-2xl bg-white/40 p-3.5">
            <MessName name={current.mess.name} address={current.mess.address} size="sm" />
          </div>
          <button
            type="button"
            onClick={() => void supabase.auth.signOut()}
            className="flex h-9 items-center gap-3 rounded-[11px] px-3 text-[0.875rem] font-medium text-muted-foreground transition-colors duration-150 hover:bg-black/[0.04] hover:text-foreground"
          >
            <LogOutIcon className="size-4" aria-hidden />
            Sign out
          </button>
        </div>
      )}
    </aside>
  )
}

function TopBar() {
  const { messes, current, select } = useMess()
  const { session } = useAuth()
  const navigate = useNavigate()
  const openAdd = useAddEntry()
  const name = current?.member.display_name ?? ''

  return (
    <header className="no-print sticky top-0 z-30 -mx-3 flex min-h-14 items-center justify-between gap-3 px-3 py-2 sm:-mx-5 sm:px-5 lg:static lg:mx-0 lg:h-12 lg:px-0 lg:py-0">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-background/70 backdrop-blur-xl lg:hidden" />
      <div className="flex min-w-0 items-center gap-2 lg:hidden">
        {current && <MessName name={current.mess.name} address={current.mess.address} size="sm" />}
      </div>
      <div className="hidden lg:block" />
      <div className="flex items-center gap-2">
        <Button size="sm" className="rounded-full px-3.5" onClick={() => openAdd()}>
          <PlusIcon data-icon="inline-start" />
          New entry
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label="Account and mess menu"
                className="glass flex h-8 items-center gap-1.5 rounded-full py-0.5 pr-2 pl-0.5 text-xs font-medium transition-transform duration-150 ease-(--ease-out) active:scale-[0.97]"
              />
            }
          >
            <Avatar traits={current?.member.avatar} name={name} size={28} />
            <ChevronsUpDownIcon className="size-3.5 text-muted-foreground" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <span className="block font-semibold text-foreground">{name}</span>
                <span className="block truncate font-normal">{session?.user.email}</span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            {messes.length > 1 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Switch mess</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={current?.mess.id} onValueChange={(id) => select(String(id))}>
                    {messes.map((m) => (
                      <DropdownMenuRadioItem key={m.mess.id} value={m.mess.id}>
                        {m.mess.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => navigate('/settings', { viewTransition: true })}>
                <SettingsIcon />
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/activity', { viewTransition: true })}>
                <HistoryIcon />
                Activity
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/welcome?mode=join')}>Join another mess</DropdownMenuItem>
              <DropdownMenuItem onClick={() => void supabase.auth.signOut()}>
                <LogOutIcon />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

function MobileTabs() {
  return (
    <nav aria-label="Main" className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 lg:hidden">
      <ul className="glass-strong mx-auto grid max-w-md grid-cols-5 rounded-[22px] p-1">
        {NAV.filter((n) => n.mobile).map(({ to, short, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              viewTransition
              className={({ isActive }) =>
                cn(
                  'flex h-12 flex-col items-center justify-center gap-0.5 rounded-[18px] text-[0.6875rem] font-medium text-muted-foreground transition-colors duration-150',
                  isActive && 'ink-glass text-on-ink',
                )
              }
            >
              <Icon className="size-[1.15rem]" aria-hidden />
              {short}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  children?: ReactNode
}) {
  return (
    <div {...rise(0)} className="flex flex-wrap items-end justify-between gap-3 pt-1 pb-1">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="text-[2rem] leading-[1.05] font-bold tracking-[-0.04em] lg:text-[2.5rem]">{title}</h1>
        {subtitle && <p className="subtext text-[0.95rem] text-muted-foreground">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
