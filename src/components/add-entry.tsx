import { createContext, lazy, Suspense, use, useState, type ReactNode } from 'react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import type { TransactionKind } from '@/data/queries'

export { KIND_LABEL } from '@/lib/ui'

// The form (selects, fields) loads on first open, keeping it out of the startup bundle.
const loadForm = () => import('./add-entry-form')
const AddEntryForm = lazy(loadForm)

const AddEntryContext = createContext<(kind?: TransactionKind) => void>(() => {})

/** Opens the add-entry dialog from anywhere inside the app shell. */
export function useAddEntry() {
  return use(AddEntryContext)
}

export function AddEntryProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<TransactionKind>('bazar')
  const openWith = (k: TransactionKind = 'bazar') => {
    setKind(k)
    setOpen(true)
  }
  return (
    <AddEntryContext value={openWith}>
      <div onPointerEnter={() => void loadForm()} className="contents">
        {children}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          {open && (
            <Suspense fallback={<div className="flex h-72 items-center justify-center"><Spinner /></div>}>
              <AddEntryForm initialKind={kind} onDone={() => setOpen(false)} />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>
    </AddEntryContext>
  )
}