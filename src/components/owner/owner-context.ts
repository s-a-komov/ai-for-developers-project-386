import { createContext, useContext } from 'react'

import type { AsyncResource } from '@/hooks/use-async-data'
import type { OwnerProfile } from '@/lib/api'

export const OwnerContext = createContext<AsyncResource<OwnerProfile> | null>(
  null,
)

/** Профиль владельца из общего запроса `GET /api/owner`: футер и кабинет. */
export function useOwner(): AsyncResource<OwnerProfile> {
  const owner = useContext(OwnerContext)

  if (!owner) {
    throw new Error('useOwner must be used within an OwnerProvider')
  }

  return owner
}
