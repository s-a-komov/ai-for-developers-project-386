import { ru } from 'date-fns/locale'
import { useCallback, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { ApiErrorState, LoadingState } from '@/components/api-state'
import { BookingDialog } from '@/components/booking-dialog'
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
import { useAsyncData } from '@/hooks/use-async-data'
import {
  ApiError,
  getAvailability,
  type Availability,
  type Slot,
} from '@/lib/api'
import {
  formatDayLabel,
  formatDuration,
  formatMoscowTime,
  parseDateKey,
  toDateKey,
} from '@/lib/format'

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

function TypeNotFound() {
  return (
    <Card className="mx-auto max-w-md text-center">
      <CardHeader>
        <CardTitle>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Тип встречи не найден
          </h1>
        </CardTitle>
        <CardDescription>Возможно, ссылка устарела.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link to="/book">К выбору типа</Link>
        </Button>
      </CardContent>
    </Card>
  )
}

function NoSlots() {
  return (
    <Card className="mx-auto max-w-md text-center">
      <CardHeader>
        <CardTitle>Свободных слотов нет.</CardTitle>
        <CardDescription>
          В ближайшие 14 дней у этого типа встречи нет свободного времени.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link to="/book">Выберите другой тип встречи</Link>
        </Button>
      </CardContent>
    </Card>
  )
}

interface AvailabilityViewProps {
  availability: Availability
  selectedDate: string | null
  onSelectedDateChange: (date: string) => void
  onRefresh: () => void
}

function AvailabilityView({
  availability,
  selectedDate,
  onSelectedDateChange,
  onRefresh,
}: AvailabilityViewProps) {
  const { meetingType, days } = availability
  const windowStart = days[0]?.date
  const windowEnd = days.at(-1)?.date
  const [activeSlot, setActiveSlot] = useState<Slot | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const datesWithSlots = useMemo(
    () => days.filter((day) => day.slots.length > 0).map((day) => day.date),
    [days],
  )
  const defaultDate = datesWithSlots[0] ?? windowStart
  const activeDate =
    selectedDate && days.some((day) => day.date === selectedDate)
      ? selectedDate
      : defaultDate

  const selectedDay = days.find((day) => day.date === activeDate)
  const totalSlots = days.reduce((sum, day) => sum + day.slots.length, 0)

  function closeDialog() {
    setDialogOpen(false)
    setActiveSlot(null)
  }

  /** 409 и «Записаться ещё» одинаково закрывают диалог и перезапрашивают слоты. */
  function handleDialogFinished() {
    closeDialog()
    onRefresh()
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {meetingType.name}
          </h1>
          <p className="max-w-2xl text-muted-foreground">
            {meetingType.description}
          </p>
          <Badge variant="secondary">
            {formatDuration(meetingType.durationMinutes)}
          </Badge>
        </div>
        <Button asChild variant="outline">
          <Link to="/book">Изменить тип</Link>
        </Button>
      </header>

      {totalSlots === 0 ? <NoSlots /> : null}

      {totalSlots > 0 && windowStart && windowEnd ? (
        <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:items-start">
          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold tracking-tight">
              Выберите дату
            </h2>
            <Card className="w-fit p-2">
              <Calendar
                mode="single"
                locale={ru}
                selected={activeDate ? parseDateKey(activeDate) : undefined}
                defaultMonth={parseDateKey(defaultDate ?? windowStart)}
                onSelect={(date) => {
                  if (date) {
                    onSelectedDateChange(toDateKey(date))
                  }
                }}
                disabled={{
                  before: parseDateKey(windowStart),
                  after: parseDateKey(windowEnd),
                }}
                startMonth={parseDateKey(windowStart)}
                endMonth={parseDateKey(windowEnd)}
                modifiers={{
                  hasSlots: datesWithSlots.map(parseDateKey),
                }}
                modifiersClassNames={{ hasSlots: 'slot-day' }}
              />
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold tracking-tight">
              Свободное время
            </h2>
            {selectedDay ? (
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h3 className="font-heading text-lg font-medium">
                      {formatDayLabel(selectedDay.date, windowStart)}
                    </h3>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedDay.slots.length === 0 ? (
                    <p className="text-muted-foreground">
                      В этот день свободных слотов нет.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selectedDay.slots.map((slot) => (
                        <Button
                          key={slot.start}
                          type="button"
                          variant="outline"
                          onClick={() => {
                            // День клика становится выбранным, чтобы обновление
                            // после 409 не увело календарь на другой день.
                            onSelectedDateChange(selectedDay.date)
                            setActiveSlot(slot)
                            setDialogOpen(true)
                          }}
                        >
                          {formatMoscowTime(slot.start)}
                        </Button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : null}
          </section>
        </div>
      ) : null}

      {activeSlot && selectedDay ? (
        <BookingDialog
          open={dialogOpen}
          onOpenChange={(next) => {
            if (next) {
              setDialogOpen(true)
            } else {
              closeDialog()
            }
          }}
          meetingType={meetingType}
          date={selectedDay.date}
          slot={activeSlot}
          onSlotTaken={handleDialogFinished}
          onBookAnother={handleDialogFinished}
        />
      ) : null}
    </div>
  )
}

export function BookTypePage() {
  const { meetingTypeId = '' } = useParams()
  const [selection, setSelection] = useState<{
    meetingTypeId: string
    date: string | null
  }>({ meetingTypeId, date: null })
  const selectedDate =
    selection.meetingTypeId === meetingTypeId ? selection.date : null
  const load = useCallback(
    (signal: AbortSignal) => getAvailability(meetingTypeId, signal),
    [meetingTypeId],
  )
  const { state, retry } = useAsyncData(load)

  if (state.status === 'loading') {
    return <LoadingState />
  }

  if (state.status === 'error') {
    if (isNotFound(state.error)) {
      return <TypeNotFound />
    }

    return (
      <ApiErrorState
        message="Не удалось загрузить доступность."
        onRetry={retry}
      />
    )
  }

  return (
    <AvailabilityView
      availability={state.data}
      selectedDate={selectedDate}
      onSelectedDateChange={(date) =>
        setSelection({ meetingTypeId, date })
      }
      onRefresh={retry}
    />
  )
}
