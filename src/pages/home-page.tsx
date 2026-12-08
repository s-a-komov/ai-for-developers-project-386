import {
  format,
  getDay,
  getDaysInMonth,
  startOfDay,
  startOfMonth,
} from 'date-fns'
import { ru } from 'date-fns/locale'
import {
  ArrowRightIcon,
  CalendarDaysIcon,
  CheckIcon,
  MousePointerClickIcon,
  UserCheckIcon,
} from 'lucide-react'
import { Link } from 'react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const TIME_CHIPS = ['10:00', '12:30', '15:00']
const TODAY = startOfDay(new Date())

const STEPS = [
  {
    icon: MousePointerClickIcon,
    title: 'Выберите подходящий формат встречи',
    text: 'Формат и длительность встречи зависят от задачи.',
  },
  {
    icon: CalendarDaysIcon,
    title: 'Выберите дату и время',
    text: 'Свободные слоты на 14 дней вперёд.',
  },
  {
    icon: CheckIcon,
    title: 'Подтвердите запись',
    text: 'Без регистрации и лишних шагов.',
  },
]

const RULES = [
  {
    icon: CalendarDaysIcon,
    title: 'Окно записи — 14 дней',
  },
  {
    icon: UserCheckIcon,
    title: 'Регистрация не нужна',
  },
]

function CalendarMock() {
  const monthStart = startOfMonth(TODAY)
  const daysInMonth = getDaysInMonth(TODAY)
  const leadingEmptyDays = (getDay(monthStart) + 6) % 7
  const currentDay = TODAY.getDate()
  const markedDays = new Set(
    [currentDay + 2, currentDay + 5].filter((day) => day <= daysInMonth),
  )

  const cells: Array<number | null> = [
    ...Array.from({ length: leadingEmptyDays }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]

  return (
    <div aria-hidden="true" className="hidden lg:block">
      <Card className="relative overflow-hidden shadow-sm">
        <div className="absolute inset-x-0 top-0 h-1 bg-primary" />

        <CardHeader>
          <CardTitle className="capitalize">
            {format(TODAY, 'LLLL yyyy', { locale: ru })}
          </CardTitle>
          <CardAction>
            <Badge variant="secondary">14 дней</Badge>
          </CardAction>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-7 gap-1 text-center text-[0.7rem] text-muted-foreground">
            {WEEKDAYS.map((weekday) => (
              <span key={weekday}>{weekday}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {cells.map((day, index) => (
              <span
                key={index}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-md',
                  day === null && 'invisible',
                  day === currentDay &&
                    'bg-primary font-medium text-primary-foreground',
                  day !== null && markedDays.has(day) && 'bg-muted font-medium',
                )}
              >
                {day}
              </span>
            ))}
          </div>

          <div className="space-y-2 border-t pt-3">
            <p className="text-xs font-medium text-muted-foreground">
              Свободное время
            </p>
            <div className="flex flex-wrap gap-2">
              {TIME_CHIPS.map((time) => (
                <span
                  key={time}
                  className="rounded-md border px-2.5 py-1 text-xs font-medium"
                >
                  {time}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function HomePage() {
  return (
    <div className="space-y-16">
      <section className="relative overflow-hidden rounded-3xl border bg-card px-6 py-10 sm:px-10 lg:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full bg-primary/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-24 size-72 rounded-full bg-primary/5 blur-3xl"
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-6">
            <h1 className="max-w-2xl font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Запись на звонок за минуту
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Выберите тип встречи и удобное время в ближайшие 14 дней.
              Регистрация не нужна.
            </p>
            <Button asChild size="lg" className="h-11 px-5 text-base">
              <Link to="/book">
                Выбрать время
                <ArrowRightIcon className="size-4" />
              </Link>
            </Button>
          </div>

          <CalendarMock />
        </div>
      </section>

      <section className="space-y-6">
        <div className="space-y-2">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Как это работает
          </h2>
          <p className="max-w-2xl text-muted-foreground">
            Три шага — и время за вами.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step) => (
            <Card key={step.title}>
              <CardHeader>
                <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
                  <step.icon className="size-5" />
                </div>
                <CardTitle className="pt-2">{step.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">{step.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          Правила записи
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {RULES.map((rule) => (
            <Card key={rule.title}>
              <CardContent className="flex items-center gap-3">
                <rule.icon className="size-5 text-muted-foreground" />
                <p className="font-medium">{rule.title}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border bg-muted/30 px-6 py-10 text-center">
        <Button asChild size="lg" className="h-11 px-5 text-base">
          <Link to="/book">
            Выбрать время
            <ArrowRightIcon className="size-4" />
          </Link>
        </Button>
      </section>
    </div>
  )
}
