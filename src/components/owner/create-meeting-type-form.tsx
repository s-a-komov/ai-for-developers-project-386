import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, createMeetingType, type MeetingType } from '@/lib/api'
import { formatDuration } from '@/lib/format'
import {
  MEETING_TYPE_DURATIONS,
  validateCreateMeetingType,
  type MeetingTypeFieldErrors,
} from '@/shared/meeting-type'

const DEFAULT_DURATION_MINUTES = '30'

interface FormValues {
  id: string
  name: string
  description: string
  durationMinutes: string
}

const EMPTY_FORM: FormValues = {
  id: '',
  name: '',
  description: '',
  durationMinutes: DEFAULT_DURATION_MINUTES,
}

export function CreateMeetingTypeForm({
  onCreated,
}: {
  onCreated: (meetingType: MeetingType) => void
}) {
  const [values, setValues] = useState<FormValues>(EMPTY_FORM)
  const [errors, setErrors] = useState<MeetingTypeFieldErrors>({})
  const [pending, setPending] = useState(false)

  function update(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      if (current[field] === undefined) {
        return current
      }

      const next = { ...current }
      delete next[field]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (pending) {
      return
    }

    const validation = validateCreateMeetingType({
      ...values,
      durationMinutes: Number(values.durationMinutes),
    })

    if (!validation.ok) {
      setErrors(validation.fields)
      return
    }

    setErrors({})
    setPending(true)

    try {
      const created = await createMeetingType(validation.meetingType)
      setValues(EMPTY_FORM)
      onCreated(created)
      toast.success('Тип встречи создан')
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.fields !== undefined &&
        Object.keys(error.fields).length > 0
      ) {
        setErrors(error.fields)
      } else if (error instanceof ApiError && error.status === 409) {
        toast.error(error.message)
      } else {
        toast.error('Не удалось создать тип встречи.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="meeting-type-id">Идентификатор</Label>
          <Input
            id="meeting-type-id"
            name="id"
            value={values.id}
            onChange={(event) => update('id', event.target.value)}
            placeholder="intro-call"
            autoComplete="off"
            disabled={pending}
            aria-invalid={errors.id !== undefined}
            aria-describedby={
              errors.id === undefined ? undefined : 'meeting-type-id-error'
            }
          />
          {errors.id === undefined ? null : (
            <p
              id="meeting-type-id-error"
              className="text-sm text-destructive"
            >
              {errors.id}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="meeting-type-name">Название</Label>
          <Input
            id="meeting-type-name"
            name="name"
            value={values.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="Знакомство"
            autoComplete="off"
            disabled={pending}
            aria-invalid={errors.name !== undefined}
            aria-describedby={
              errors.name === undefined ? undefined : 'meeting-type-name-error'
            }
          />
          {errors.name === undefined ? null : (
            <p
              id="meeting-type-name-error"
              className="text-sm text-destructive"
            >
              {errors.name}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="meeting-type-description">Описание</Label>
        <Textarea
          id="meeting-type-description"
          name="description"
          value={values.description}
          onChange={(event) => update('description', event.target.value)}
          placeholder="Коротко о формате встречи"
          disabled={pending}
          aria-invalid={errors.description !== undefined}
          aria-describedby={
            errors.description === undefined
              ? undefined
              : 'meeting-type-description-error'
          }
        />
        {errors.description === undefined ? null : (
          <p
            id="meeting-type-description-error"
            className="text-sm text-destructive"
          >
            {errors.description}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="meeting-type-duration">Длительность</Label>
        <select
          id="meeting-type-duration"
          name="durationMinutes"
          value={values.durationMinutes}
          onChange={(event) => update('durationMinutes', event.target.value)}
          disabled={pending}
          aria-invalid={errors.durationMinutes !== undefined}
          aria-describedby={
            errors.durationMinutes === undefined
              ? undefined
              : 'meeting-type-duration-error'
          }
          className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:invalid:border-destructive/50"
        >
          {MEETING_TYPE_DURATIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {formatDuration(minutes)}
            </option>
          ))}
        </select>
        {errors.durationMinutes === undefined ? null : (
          <p
            id="meeting-type-duration-error"
            className="text-sm text-destructive"
          >
            {errors.durationMinutes}
          </p>
        )}
      </div>

      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? 'Создаём…' : 'Создать тип'}
      </Button>
    </form>
  )
}
