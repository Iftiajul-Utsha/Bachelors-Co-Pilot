import { toast } from '@/components/ui/toast'
import { friendlyError } from './errors'

export const notify = {
  saved: (title: string, description?: string) => toast.add({ title, description, type: 'success' }),
  error: (error: unknown) => toast.add({ title: friendlyError(error), type: 'error' }),
}
