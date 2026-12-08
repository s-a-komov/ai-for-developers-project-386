import { CalendarDaysIcon } from 'lucide-react'
import { Link, NavLink } from 'react-router'

import { ThemeToggle } from '@/components/layout/theme-toggle'
import { cn } from '@/lib/utils'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground',
    isActive ? 'bg-muted text-foreground' : 'text-muted-foreground',
  )

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-4 px-4">
        <Link
          to="/"
          aria-label="Календарь звонков"
          className="flex items-center gap-2 font-heading text-base font-semibold"
        >
          <CalendarDaysIcon className="size-5" />
          <span className="hidden sm:inline">Календарь звонков</span>
        </Link>

        <nav className="ml-auto flex items-center gap-1">
          <NavLink to="/book" className={navLinkClass}>
            Записаться
          </NavLink>
          <NavLink to="/owner" className={navLinkClass}>
            Владельцу
          </NavLink>
        </nav>

        <ThemeToggle />
      </div>
    </header>
  )
}
