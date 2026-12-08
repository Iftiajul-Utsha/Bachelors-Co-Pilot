import { createContext, use, useState, type ReactNode } from 'react'
import { useMyMesses, type MyMess } from '@/data/queries'
import { useAuth } from './auth'

const STORAGE_KEY = 'bc.currentMessId'

interface MessState {
  messes: MyMess[]
  current: MyMess | null
  loading: boolean
  select: (messId: string) => void
}

const MessContext = createContext<MessState | null>(null)

export function MessProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const { data: messes = [], isLoading } = useMyMesses(session?.user.id)
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(STORAGE_KEY))

  const current = messes.find((m) => m.mess.id === selectedId) ?? messes[0] ?? null

  const select = (messId: string) => {
    localStorage.setItem(STORAGE_KEY, messId)
    setSelectedId(messId)
  }

  return (
    <MessContext value={{ messes, current, loading: isLoading, select }}>{children}</MessContext>
  )
}

export function useMess() {
  const ctx = use(MessContext)
  if (!ctx) throw new Error('useMess must be used inside MessProvider')
  return ctx
}

/** For pages that only render once a mess is selected. */
export function useCurrentMess() {
  const { current } = useMess()
  if (!current) throw new Error('No mess selected')
  return current
}
