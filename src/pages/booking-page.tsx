import { ru } from 'date-fns/locale'
import { startOfDay } from 'date-fns'
import { ArrowLeftIcon, CalendarX2Icon, ClockIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { MEETING_TYPES } from '@/data/mock'
import { cn } from '@/lib/utils'

const TIME_SLOTS = [
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '14:00',
  '14:30',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '18:30',
]

export function BookingPage() {
  const { meetingTypeId } = useParams()
  const meetingType = MEETING_TYPES.find((type) => type.id === meetingTypeId)

  const [date, setDate] = useState<Date | undefined>()
  const [slot, setSlot] = useState<string | undefined>()
  const [today] = useState(() => startOfDay(new Date()))

  if (!meetingType) {
    return (
      <Card className="mx-auto max-w-md text-center">
        <CardHeader>
          <CalendarX2Icon className="mx-auto size-10 text-muted-foreground" />
          <CardTitle>Тип встречи не найден</CardTitle>
          <CardDescription>
            Возможно, ссылка устарела. Выберите встречу на главной странице.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to="/">К списку встреч</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/">
          <ArrowLeftIcon className="size-4" />
          Все встречи
        </Link>
      </Button>

      <div className="space-y-2">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {meetingType.title}
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          {meetingType.description}
        </p>
        <Badge variant="outline" className="gap-1">
          <ClockIcon className="size-3" />
          {meetingType.durationMinutes} мин
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <Card className="w-fit">
          <CardContent className="p-2">
            <Calendar
              mode="single"
              locale={ru}
              selected={date}
              onSelect={(nextDate) => {
                setDate(nextDate)
                setSlot(undefined)
              }}
              disabled={{ before: today }}
              className="rounded-lg"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Свободное время</CardTitle>
            <CardDescription>
              {date
                ? date.toLocaleDateString('ru-RU', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })
                : 'Сначала выберите дату в календаре'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {TIME_SLOTS.map((time) => (
                <Button
                  key={time}
                  type="button"
                  variant={slot === time ? 'default' : 'outline'}
                  disabled={!date}
                  className={cn(!date && 'opacity-50')}
                  onClick={() => setSlot(time)}
                >
                  {time}
                </Button>
              ))}
            </div>

            <Button
              type="button"
              className="w-full"
              disabled={!date || !slot}
              onClick={() =>
                toast.info('Каркас готов', {
                  description: `Форма записи на ${slot} появится на следующем шаге.`,
                })
              }
            >
              Продолжить
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
