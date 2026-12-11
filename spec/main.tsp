import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Booking Calendar API" })
@info(#{ version: "0.1.0" })
namespace BookingCalendar;

/** Единственный владелец календаря и константы расписания для интерфейса. */
model OwnerProfile {
  /** Отображаемое имя владельца. */
  name: string;

  /** Часовой пояс расписания в формате IANA. */
  timezone: string;

  /** Начало рабочего дня по местному времени, `HH:mm`. */
  workdayStart: string;

  /** Конец рабочего дня по местному времени, `HH:mm`. */
  workdayEnd: string;

  /** Шаг сетки стартов слотов в минутах. */
  slotStepMinutes: int32;

  /** Размер окна записи в календарных днях. */
  bookingWindowDays: int32;
}

/** Формат встречи, опубликованный владельцем. */
model MeetingType {
  /** URL-safe идентификатор, заданный владельцем. */
  id: string;

  /** Название типа встречи. */
  name: string;

  /** Описание типа встречи. */
  description: string;

  /** Длительность встречи в минутах. */
  durationMinutes: int32;
}

/** Список типов встреч. */
model MeetingTypeList {
  meetingTypes: MeetingType[];
}

/** Свободный слот: интервал `[start, end)` в UTC ISO. */
model Slot {
  /** Начало слота, UTC ISO. */
  start: string;

  /** Конец слота, UTC ISO. */
  end: string;
}

/** Доступность одного календарного дня. */
model Day {
  /** Московская календарная дата, `YYYY-MM-DD`. */
  date: string;

  /** Свободные старты дня по возрастанию; пустой массив, если слотов нет. */
  slots: Slot[];
}

/** Доступность типа встречи на всё окно записи. */
model Availability {
  /** Тип встречи, для которого посчитаны слоты. */
  meetingType: MeetingType;

  /** Окно записи: 14 дней по возрастанию, включая сегодняшний. */
  days: Day[];
}

/** Тело запроса на создание записи. */
model CreateBookingRequest {
  /** Тип встречи, выбранный гостем. */
  meetingTypeId: string;

  /** Начало слота, UTC ISO. */
  start: string;

  /** Имя гостя. */
  guestName: string;

  /** Телефон гостя. */
  phone: string;
}

/** Созданная запись на встречу. */
model Booking {
  /** Уникальный идентификатор записи (UUID). */
  id: string;

  /** Тип встречи, на который записан гость. */
  meetingTypeId: string;

  /** Название типа встречи на момент ответа. */
  meetingTypeName: string;

  /** Начало записи, UTC ISO. */
  start: string;

  /** Конец записи, UTC ISO; вычисляет сервер. */
  end: string;

  /** Имя гостя после trim. */
  guestName: string;

  /** Телефон гостя в каноническом виде: `+` и цифры. */
  phone: string;

  /** Момент создания записи, UTC ISO. */
  createdAt: string;
}

/** Запись в кабинете владельца. */
model OwnerMeeting {
  /** Уникальный идентификатор записи (UUID). */
  id: string;

  /** Тип встречи, на который записан гость. */
  meetingTypeId: string;

  /** Название типа встречи, разрешённое из хранилища. */
  meetingTypeName: string;

  /** Начало записи, UTC ISO. */
  start: string;

  /** Конец записи, UTC ISO. */
  end: string;

  /** Имя гостя после trim. */
  guestName: string;

  /** Телефон гостя в каноническом виде: `+` и цифры. */
  phone: string;
}

/** Предстоящие встречи владельца по возрастанию начала. */
model OwnerMeetingList {
  meetings: OwnerMeeting[];
}

/** Тело запроса на создание типа встречи. */
model CreateMeetingTypeRequest {
  /** URL-safe идентификатор: строчные латинские буквы, цифры и дефис, 1–64 символа. */
  id: string;

  /** Название, 1–80 символов; уникально без учёта регистра. */
  name: string;

  /** Описание, 1–500 символов. */
  description: string;

  /** Длительность в минутах: 15–180, кратно 15. */
  durationMinutes: int32;
}

/** Ошибка API. */
model ApiError {
  /** Машинный код ошибки. */
  code: string;

  /** Сообщение для пользователя. */
  message: string;

  /** Ошибки по полям формы: имя поля → сообщение. */
  fields?: Record<string>;
}

/** Тело ответа с ошибкой. */
model ApiErrorResponse {
  error: ApiError;
}

/** Ответ для неизвестного типа встречи. */
model MeetingTypeNotFound {
  @statusCode statusCode: 404;
  @body body: ApiErrorResponse;
}

/** Ответ с ошибкой валидации полей. */
model ValidationError {
  @statusCode statusCode: 400;
  @body body: ApiErrorResponse;
}

/** Ответ, когда выбранный старт нельзя занять. */
model SlotUnavailable {
  @statusCode statusCode: 409;
  @body body: ApiErrorResponse;
}

/** Успешно созданная запись. */
model BookingCreated {
  @statusCode statusCode: 201;
  @body body: Booking;
}

@route("/api")
namespace Api {
  /** Профиль единственного владельца и константы расписания. */
  @get
  @route("/owner")
  op getOwner(): OwnerProfile;

  /** Все записи с `end > now`, включая идущую, по возрастанию начала. */
  @get
  @route("/owner/meetings")
  op listOwnerMeetings(): OwnerMeetingList;

  /** Типы встреч по возрастанию длительности, при равенстве — по созданию. */
  @get
  @route("/meeting-types")
  op listMeetingTypes(): MeetingTypeList;

  /** Свободные слоты типа встречи на 14 дней; неизвестный тип — 404. */
  @get
  @route("/meeting-types/{id}/availability")
  op getMeetingTypeAvailability(@path id: string): Availability | MeetingTypeNotFound;

  /** Создаёт тип встречи. */
  @post
  @route("/meeting-types")
  op createMeetingType(
    @body body: CreateMeetingTypeRequest,
  ): {
    @statusCode statusCode: 201;
    @body body: MeetingType;
  } | {
    @statusCode statusCode: 400;
    @body body: ApiErrorResponse;
  } | {
    @statusCode statusCode: 409;
    @body body: ApiErrorResponse;
  };

  /** Создаёт запись; занятый или недопустимый старт — 409, неизвестный тип — 404. */
  @post
  @route("/bookings")
  op createBooking(@body body: CreateBookingRequest): BookingCreated | ValidationError | MeetingTypeNotFound | SlotUnavailable;
}
