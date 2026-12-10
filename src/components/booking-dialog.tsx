import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  ApiError,
  createBooking,
  type Booking,
  type MeetingType,
  type Slot,
} from '@/lib/api'
import { formatMoscowDate, formatMoscowTime } from '@/lib/format'

const PHONE_PATTERN = /^\+\d[\d\s()-]*$/

interface BookingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  meetingType: MeetingType
  date: string
  slot: Slot
  /** 409: слот заняли; родитель закрывает диалог и перезапрашивает доступность. */
  onSlotTaken: () => void
  /** «Записаться ещё»: закрыть и показать актуальные слоты. */
  onBookAnother: () => void
}

function validateForm(guestName: string, phone: string) {
  const errors: Record<string, string> = {}
  const trimmedName = guestName.trim()
  const trimmedPhone = phone.trim()

  if (!trimmedName) {
    errors.guestName = 'Укажите имя'
  } else if (trimmedName.length > 80) {
    errors.guestName = 'Имя не длиннее 80 символов'
  }

  if (!trimmedPhone) {
    errors.phone = 'Укажите телефон'
  } else {
    const digits = trimmedPhone.replace(/\D/g, '')
    if (
      !PHONE_PATTERN.test(trimmedPhone) ||
      digits.length < 10 ||
      digits.length > 15
    ) {
      errors.phone = 'Телефон в формате +7 900 123-45-67'
    }
  }

  return errors
}

export function BookingDialog({
  open,
  onOpenChange,
  meetingType,
  date,
  slot,
  onSlotTaken,
  onBookAnother,
}: BookingDialogProps) {
  const [guestName, setGuestName] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [booking, setBooking] = useState<Booking | null>(null)

  function reset() {
    setGuestName('')
    setPhone('')
    setErrors({})
    setFormError(null)
    setSubmitting(false)
    setBooking(null)
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      reset()
    }

    onOpenChange(next)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (submitting) {
      return
    }

    const nextErrors = validateForm(guestName, phone)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    setSubmitting(true)
    setFormError(null)

    try {
      const created = await createBooking({
        meetingTypeId: meetingType.id,
        start: slot.start,
        guestName: guestName.trim(),
        phone: phone.trim(),
      })
      setBooking(created)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error('Этот слот только что заняли. Выберите другое время.')
        reset()
        onSlotTaken()
        return
      }

      if (
        error instanceof ApiError &&
        error.code === 'VALIDATION_ERROR' &&
        error.fields
      ) {
        setErrors(error.fields)
      } else {
        setFormError('Не удалось записаться. Попробуйте ещё раз.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function handleBookAnother() {
    reset()
    onOpenChange(false)
    onBookAnother()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        {booking ? (
          <>
            <DialogHeader>
              <DialogTitle>Вы записаны</DialogTitle>
              <DialogDescription>
                Встреча добавлена в календарь владельца.
              </DialogDescription>
            </DialogHeader>

            <dl className="space-y-3">
              <div className="space-y-1">
                <dt className="text-sm font-medium">Когда</dt>
                <dd className="text-muted-foreground">
                  {booking.meetingTypeName} · {formatMoscowDate(date)},{' '}
                  {formatMoscowTime(booking.start)}–
                  {formatMoscowTime(booking.end)}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium">Имя</dt>
                <dd className="text-muted-foreground">{booking.guestName}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium">Телефон</dt>
                <dd className="text-muted-foreground">{booking.phone}</dd>
              </div>
            </dl>

            <DialogFooter>
              <Button variant="outline" onClick={handleBookAnother}>
                Записаться ещё
              </Button>
              <Button asChild>
                <Link to="/">На главную</Link>
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Запись на встречу</DialogTitle>
              <DialogDescription>
                {meetingType.name} · {formatMoscowDate(date)},{' '}
                {formatMoscowTime(slot.start)}–{formatMoscowTime(slot.end)}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="guest-name">Имя</Label>
                <Input
                  id="guest-name"
                  placeholder="Как к вам обращаться"
                  autoComplete="name"
                  value={guestName}
                  onChange={(event) => {
                    setGuestName(event.target.value)
                    if (errors.guestName) {
                      setErrors((current) => {
                        const { guestName: _ignored, ...rest } = current
                        return rest
                      })
                    }
                  }}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.guestName)}
                  aria-describedby={
                    errors.guestName ? 'guest-name-error' : undefined
                  }
                />
                {errors.guestName ? (
                  <p id="guest-name-error" className="text-sm text-destructive">
                    {errors.guestName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="guest-phone">Телефон</Label>
                <Input
                  id="guest-phone"
                  type="tel"
                  placeholder="+7 900 123-45-67"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value)
                    if (errors.phone) {
                      setErrors((current) => {
                        const { phone: _ignored, ...rest } = current
                        return rest
                      })
                    }
                  }}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={
                    errors.phone ? 'guest-phone-error' : undefined
                  }
                />
                {errors.phone ? (
                  <p id="guest-phone-error" className="text-sm text-destructive">
                    {errors.phone}
                  </p>
                ) : null}
              </div>

              {formError ? (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              ) : null}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={submitting}
                >
                  Отмена
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Записываем…' : 'Записаться'}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
