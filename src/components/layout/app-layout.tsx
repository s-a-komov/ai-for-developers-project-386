import { Outlet } from 'react-router'

import { AppHeader } from '@/components/layout/app-header'
import { useOwner } from '@/components/owner/owner-context'
import { OwnerProvider } from '@/components/owner/owner-provider'

export function AppLayout() {
  return (
    <OwnerProvider>
      <Layout />
    </OwnerProvider>
  )
}

function Layout() {
  const owner = useOwner()

  const ownerLabel =
    owner.state.status === 'success'
      ? `${owner.state.data.name} · ${owner.state.data.timezone}`
      : 'Календарь звонков'

  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground">
          <span>{ownerLabel}</span>
          <span>Учебный проект Хекслета</span>
        </div>
      </footer>
    </div>
  )
}
