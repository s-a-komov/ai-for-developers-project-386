import { ArrowRightIcon, ClockIcon } from 'lucide-react'
import { Link } from 'react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { MEETING_TYPES } from '@/data/mock'

export function HomePage() {
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <Badge variant="secondary">Запись открыта на 14 дней вперёд</Badge>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          Запишитесь на звонок
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Выберите тип встречи и удобное время. Регистрация не нужна — слот
          закрепляется за вами сразу после подтверждения.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl font-semibold">Типы встреч</h2>
          <span className="text-sm text-muted-foreground">
            {MEETING_TYPES.length} доступно
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MEETING_TYPES.map((meetingType) => (
            <Card key={meetingType.id} className="flex flex-col">
              <CardHeader>
                <CardTitle>{meetingType.title}</CardTitle>
                <CardDescription>{meetingType.description}</CardDescription>
              </CardHeader>

              <CardContent className="mt-auto">
                <Badge variant="outline" className="gap-1">
                  <ClockIcon className="size-3" />
                  {meetingType.durationMinutes} мин
                </Badge>
              </CardContent>

              <CardFooter>
                <Button asChild className="w-full">
                  <Link to={`/book/${meetingType.id}`}>
                    Выбрать время
                    <ArrowRightIcon className="size-4" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
