import { SearchXIcon } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <SearchXIcon className="size-12 text-muted-foreground" />
      <h1 className="font-heading text-2xl font-semibold">Страница не найдена</h1>
      <p className="max-w-sm text-muted-foreground">
        Проверьте адрес или вернитесь к списку доступных встреч.
      </p>
      <Button asChild>
        <Link to="/">На главную</Link>
      </Button>
    </div>
  )
}
