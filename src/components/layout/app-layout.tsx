import { Outlet } from 'react-router'

import { AppHeader } from '@/components/layout/app-header'
import { OWNER } from '@/data/mock'

export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground">
          <span>
            {OWNER.name} · {OWNER.timezone}
          </span>
          <span>Учебный проект Хекслета</span>
        </div>
      </footer>
    </div>
  )
}
