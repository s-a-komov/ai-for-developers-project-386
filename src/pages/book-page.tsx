import { Link } from 'react-router'

import { AsyncContent } from '@/components/async-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card'
import { useAsyncData } from '@/hooks/use-async-data'
import { getMeetingTypes } from '@/lib/api'
import { formatDuration } from '@/lib/format'

export function BookPage() {
  const meetingTypes = useAsyncData(getMeetingTypes)

  return (
    <div className="space-y-8">
      <header className="space-y-2 text-center">
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Выберите тип встречи
        </h1>
        <p className="text-muted-foreground">
          Свободные слоты на 14 дней вперёд. Регистрация не нужна.
        </p>
      </header>

      <AsyncContent
        resource={meetingTypes}
        errorMessage="Не удалось загрузить типы встреч."
        isEmpty={(types) => types.length === 0}
        empty={
          <p className="py-10 text-center text-muted-foreground">
            Пока нет доступных типов встреч.
          </p>
        }
      >
        {(types) => (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {types.map((meetingType) => (
              <Link
                key={meetingType.id}
                to={`/book/${meetingType.id}`}
                className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Card className="flex h-full flex-col transition-colors group-hover:bg-muted/50">
                  <CardHeader>
                    <h2 className="font-heading text-base leading-snug font-medium">
                      {meetingType.name}
                    </h2>
                    <CardDescription>{meetingType.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <Badge variant="secondary">
                      {formatDuration(meetingType.durationMinutes)}
                    </Badge>
                    <Button asChild variant="outline">
                      <span>Выбрать время</span>
                    </Button>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </AsyncContent>
    </div>
  )
}
