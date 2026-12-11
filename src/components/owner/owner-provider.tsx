import type { ReactNode } from 'react'

import { OwnerContext } from '@/components/owner/owner-context'
import { useAsyncData } from '@/hooks/use-async-data'
import { getOwner } from '@/lib/api'

/** Один запрос профиля владельца на всё приложение: футер и `/owner`. */
export function OwnerProvider({ children }: { children: ReactNode }) {
  const owner = useAsyncData(getOwner)

  return <OwnerContext.Provider value={owner}>{children}</OwnerContext.Provider>
}
