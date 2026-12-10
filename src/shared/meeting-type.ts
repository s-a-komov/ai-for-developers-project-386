import type { components } from './api.types.ts'

export type MeetingType = components['schemas']['MeetingType']
export type CreateMeetingTypeRequest =
  components['schemas']['CreateMeetingTypeRequest']

export const MEETING_TYPE_ID_MAX_LENGTH = 64
export const MEETING_TYPE_NAME_MAX_LENGTH = 80
export const MEETING_TYPE_DESCRIPTION_MAX_LENGTH = 500
export const MEETING_TYPE_MIN_DURATION_MINUTES = 15
export const MEETING_TYPE_MAX_DURATION_MINUTES = 180
export const MEETING_TYPE_DURATION_STEP_MINUTES = 15

/** URL-safe slug: строчные латинские буквы, цифры и дефис, без дефиса по краям. */
export const MEETING_TYPE_ID_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/

/** Варианты длительности для формы создания типа встречи. */
export const MEETING_TYPE_DURATIONS: number[] = Array.from(
  {
    length:
      (MEETING_TYPE_MAX_DURATION_MINUTES - MEETING_TYPE_MIN_DURATION_MINUTES) /
        MEETING_TYPE_DURATION_STEP_MINUTES +
      1,
  },
  (_, index) =>
    MEETING_TYPE_MIN_DURATION_MINUTES +
    index * MEETING_TYPE_DURATION_STEP_MINUTES,
)

/** Тексты ошибок создания типа встречи; клиент и сервер используют одни правила. */
export const MEETING_TYPE_MESSAGES = {
  idRequired: 'Укажите идентификатор',
  idTooLong: `Идентификатор не длиннее ${MEETING_TYPE_ID_MAX_LENGTH} символов`,
  idFormat:
    'Идентификатор: строчные латинские буквы, цифры и дефис, без пробелов',
  nameRequired: 'Укажите название',
  nameTooLong: `Название не длиннее ${MEETING_TYPE_NAME_MAX_LENGTH} символов`,
  descriptionRequired: 'Укажите описание',
  descriptionTooLong: `Описание не длиннее ${MEETING_TYPE_DESCRIPTION_MAX_LENGTH} символов`,
  durationInvalid: 'Длительность — от 15 до 180 минут с шагом 15',
  idTaken: 'Такой идентификатор уже занят',
  nameTaken: 'Тип с таким названием уже есть',
} as const

export type MeetingTypeFieldErrors = Partial<
  Record<'id' | 'name' | 'description' | 'durationMinutes', string>
>

export type CreateMeetingTypeValidation =
  | { ok: true; meetingType: MeetingType }
  | { ok: false; fields: MeetingTypeFieldErrors }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Проверяет тело запроса на создание типа встречи и возвращает нормализованное
 * значение (строки обрезаны по краям). Ошибки — по полям формы.
 */
export function validateCreateMeetingType(
  input: unknown,
): CreateMeetingTypeValidation {
  const record = isRecord(input) ? input : {}

  const id = typeof record.id === 'string' ? record.id.trim() : ''
  const name = typeof record.name === 'string' ? record.name.trim() : ''
  const description =
    typeof record.description === 'string' ? record.description.trim() : ''
  const durationMinutes =
    typeof record.durationMinutes === 'number'
      ? record.durationMinutes
      : Number.NaN

  const fields: MeetingTypeFieldErrors = {}

  if (id.length === 0) {
    fields.id = MEETING_TYPE_MESSAGES.idRequired
  } else if (id.length > MEETING_TYPE_ID_MAX_LENGTH) {
    fields.id = MEETING_TYPE_MESSAGES.idTooLong
  } else if (!MEETING_TYPE_ID_PATTERN.test(id)) {
    fields.id = MEETING_TYPE_MESSAGES.idFormat
  }

  if (name.length === 0) {
    fields.name = MEETING_TYPE_MESSAGES.nameRequired
  } else if (name.length > MEETING_TYPE_NAME_MAX_LENGTH) {
    fields.name = MEETING_TYPE_MESSAGES.nameTooLong
  }

  if (description.length === 0) {
    fields.description = MEETING_TYPE_MESSAGES.descriptionRequired
  } else if (description.length > MEETING_TYPE_DESCRIPTION_MAX_LENGTH) {
    fields.description = MEETING_TYPE_MESSAGES.descriptionTooLong
  }

  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < MEETING_TYPE_MIN_DURATION_MINUTES ||
    durationMinutes > MEETING_TYPE_MAX_DURATION_MINUTES ||
    durationMinutes % MEETING_TYPE_DURATION_STEP_MINUTES !== 0
  ) {
    fields.durationMinutes = MEETING_TYPE_MESSAGES.durationInvalid
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields }
  }

  return {
    ok: true,
    meetingType: { id, name, description, durationMinutes },
  }
}
