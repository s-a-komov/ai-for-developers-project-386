import { Link } from 'react-router'

import { ApiErrorState, LoadingState } from '@/components/api-state'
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
  const { state, retry } = useAsyncData(getMeetingTypes)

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

      {state.status === 'loading' ? <LoadingState /> : null}

      {state.status === 'error' ? (
        <ApiErrorState
          message="Не удалось загрузить типы встреч."
          onRetry={retry}
        />
      ) : null}

      {state.status === 'success' && state.data.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          Пока нет доступных типов встреч.
        </p>
      ) : null}

      {state.status === 'success' && state.data.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.data.map((meetingType) => (
            <Card key={meetingType.id} className="flex flex-col">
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
                  <Link to={`/book/${meetingType.id}`}>Выбрать время</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  )
}
