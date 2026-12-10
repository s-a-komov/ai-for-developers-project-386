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
}
