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

/** Тело ошибки API. */
model ApiError {
  error: {
    /** Машиночитаемый код ошибки. */
    code: string;

    /** Человекочитаемое сообщение. */
    message: string;

    /** Ошибки валидации по полям. */
    fields?: Record<string>;
  };
}

/** Ответ для неизвестного типа встречи. */
model MeetingTypeNotFound {
  @statusCode statusCode: 404;
  @body body: ApiError;
}

@route("/api")
namespace Api {
  /** Профиль единственного владельца и константы расписания. */
  @get
  @route("/owner")
  op getOwner(): OwnerProfile;

  /** Типы встреч по возрастанию длительности, при равенстве — по созданию. */
  @get
  @route("/meeting-types")
  op listMeetingTypes(): MeetingTypeList;

  /** Свободные слоты типа встречи на 14 дней; неизвестный тип — 404. */
  @get
  @route("/meeting-types/{id}/availability")
  op getMeetingTypeAvailability(@path id: string): Availability | MeetingTypeNotFound;
}
