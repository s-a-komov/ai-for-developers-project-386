# Арифметика времени и часовой пояс

- Тикет: [#4 «Арифметика времени и часовой пояс»](https://github.com/s-a-komov/ai-for-developers-project-386/issues/4)
- Дата: 2026-12-10
- Статус: research
- Проверено на: Node.js 26.13.0 (V8 14.6.202.34-node.40, tzdata 2026e), TypeScript 7.0.2

## Кратко

1. **Temporal в Node 26 доступен нативно и включён по умолчанию.** Это не флаг и не полифил: `typeof Temporal === 'object'` в Node 26.13.0. Предложение TC39 находится в статусе Stage 4 (завершено); Node 26 — первый Node с Temporal, включённым по умолчанию.
2. **TypeScript 7 типизирует Temporal**, но типы лежат в `lib.esnext.temporal.d.ts` и подключаются только вместе с lib `esnext.temporal` (или `ESNext`). В текущей конфигурации проекта (`lib: ["ES2023", "DOM"]`) имени `Temporal` нет — компилятор выдаёт `TS2304`.
3. **Europe/Moscow не требует обработки перехода на летнее время для текущих и будущих дат.** С 2014-10-26 это постоянный UTC+3 без DST по базе IANA tzdb. Но смещение `+03:00` нельзя хардкодить: правила зоны менялись (2011–2014 был UTC+4) и могут измениться снова; источником истины должен оставаться IANA-идентификатор `Europe/Moscow`.
4. **Рекомендация для спецификации:** на сервере (Node 26) считать слоты через **Temporal** (`Temporal.ZonedDateTime` для московского рабочего дня, `Temporal.Instant` для хранения и сравнения), хранить и передавать моменты как **UTC ISO** (`...Z`), а на клиенте отображать через **`Intl.DateTimeFormat` с `timeZone: 'Europe/Moscow'`**. **`date-fns-tz` не нужен.** Temporal на клиенте не использовать: Safari его ещё не поставляет.

## 1. Temporal в Node 26

### 1.1. Доступность

Node.js 26.0.0 (2026-05-05) прямо указывает Temporal в числе ключевых изменений: «The Temporal API is now enabled by default in Node.js 26» ([Node.js 26.0.0 release notes, раздел Temporal API](https://nodejs.org/en/blog/release/v26.0.0#temporal-api); тот же текст в [CHANGELOG_V26.md](https://github.com/nodejs/node/blob/main/doc/changelogs/CHANGELOG_V26.md#2600)). Коммит, включивший поведение по умолчанию, — `build: enable Temporal by default` ([nodejs/node#61806](https://github.com/nodejs/node/pull/61806)).

Локальная проверка на версии из `mise.toml`:

```text
$ mise exec -- node -p "process.version + ' | V8 ' + process.versions.v8 + ' | Temporal=' + typeof Temporal"
v26.13.0 | V8 14.6.202.34-node.40 | Temporal=object
```

То есть в закреплённой проектом версии Node 26.13.0 Temporal уже есть без CLI-флагов. `mise.toml` фиксирует `node = "26.13.0"` ([mise.toml](../../mise.toml)).

### 1.2. Статус и поддержка платформ

Temporal — это языковая возможность ECMAScript, а не отдельный API Node.js. Предложение TC39 имеет статус **Stage 4** и готовится к слиянию в ECMA-262 и ECMA-402 ([tc39/proposal-temporal, README, Status](https://github.com/tc39/proposal-temporal#status)). Там же перечислен статус поставки:

- Node.js 26 — поставлен (2026-05-05);
- Chrome 144 — поставлен (2026-01-13);
- Firefox 139 — поставлен (2025-05-27);
- JavaScriptCore/Safari — ещё не поставлен (открытый баг WebKit).

MDN на 2026-11-25 помечает Temporal как **«Limited availability»**: «This feature is not Baseline because it does not work in some of the most widely-used browsers» ([MDN: Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal)).

**Следствие для проекта.** Серверный код под Node 26 может использовать Temporal без полифила. Клиентский код SPA — нет: в Safari глобального `Temporal` не будет. Если Temporal когда-нибудь понадобится в браузере, это осознанное решение с полифилом (`@js-temporal/polyfill` или `temporal-polyfill` из [списка TC39](https://github.com/tc39/proposal-temporal#polyfills)), а не «просто импорт».

## 2. Типизация в TypeScript 7

В проекте стоит `typescript@~7.0.2` ([package.json](../../package.json)); фактически установлен 7.0.2. В поставке TypeScript 7 есть файл `lib.esnext.temporal.d.ts` ([TypeScript v7.0.2: src/lib/esnext.temporal.d.ts](https://github.com/microsoft/TypeScript/blob/v7.0.2/src/lib/esnext.temporal.d.ts)), а `lib.esnext.d.ts` ссылается на него строкой `/// <reference lib="esnext.temporal" />` ([TypeScript v7.0.2: src/lib/esnext.d.ts](https://github.com/microsoft/TypeScript/blob/v7.0.2/src/lib/esnext.d.ts)).

Проверка компилятором проекта:

| `lib` | Результат |
| --- | --- |
| `["ES2023", "DOM"]` (текущий `tsconfig.app.json`) | `TS2304: Cannot find name 'Temporal'`, `TS2503: Cannot find namespace 'Temporal'` |
| `["ESNext", "DOM"]` | компилируется |
| `["ES2023", "DOM", "esnext.temporal"]` | компилируется |

Таким образом, **отдельный пакет `@types/temporal` не нужен**. Достаточно добавить lib. Минимальный вариант для серверного `tsconfig`:

```json
"lib": ["ES2023", "esnext.temporal"]
```

`ESNext` тоже работает, но тянет все будущие lib-файлы; точечный `esnext.temporal` точнее. `target` можно оставить `ES2023`: Temporal — это глобальный объект времени выполнения, транспилировать нечего.

**Практическое следствие.** Серверный `tsconfig` должен включать `esnext.temporal`; клиентский `tsconfig.app.json` можно не трогать, если клиент не использует Temporal. Общие типы API не должны содержать `Temporal.*`: на границе — обычные строки ISO. Иначе типам Temporal придётся появиться и в клиентской сборке, а вместе с ними — соблазн вызвать Temporal в браузере.

## 3. Europe/Moscow и летнее время

### 3.1. Что говорит база IANA

В актуальной базе tzdb зона `Europe/Moscow` заканчивается так ([eggert/tz, файл `europe`, Zone Europe/Moscow](https://github.com/eggert/tz/blob/main/europe)):

```text
3:00  Russia  MSK/MSD  2011 Mar 27  2:00s
4:00  -       MSK      2014 Oct 26  2:00s
3:00  -       MSK
```

Читается это так:

- до 2011-03-27 действовали правила с переходом на летнее время (`MSK/MSD`);
- с 2011-03-27 по 2014-10-26 Москва жила на постоянном UTC+4 (`4:00 - MSK`);
- с 2014-10-26 02:00 стандартного времени — постоянный UTC+3 (`3:00 - MSK`), без правил DST.

То есть **для дат после 2014-10-26 в Москве нет перехода на летнее время**. Это не «в России никогда не было DST»: история была, и правила менялись. Поэтому `+03:00` — это следствие текущих данных tzdb, а не константа языка.

### 3.2. Проверка во время выполнения

`Intl` в Node 26.13.0 (tzdata 2026e) для января и июля 2026 года даёт одно и то же смещение:

```text
2026-01-15T12:00:00Z -> 15/01/2026, 15:00 GMT+03:00
2026-07-15T12:00:00Z -> 15/07/2026, 15:00 GMT+03:00
```

Temporal сохраняет настенное время при переходе через зиму/лето:

```text
2026-01-15T09:00:00+03:00[Europe/Moscow]
2026-07-15T09:00:00+03:00[Europe/Moscow]
```

Версия tzdata в рантайме: `process.versions.tz === '2026e'`. Официальные сборки Node.js включают полный ICU по умолчанию ([Node.js: Internationalization support](https://nodejs.org/docs/latest-v26.x/api/intl.html)), поэтому данные зон доступны без дополнительных настроек.

### 3.3. Вывод

- **DST-логика для Europe/Moscow не нужна.** 30-минутная сетка и ограничение «не позже 18:00» считаются одинаково в любой день года.
- **Хардкод `+03:00` всё равно нежелателен.** Для 14-дневного окна вероятность изменения правил мала, но tzdb — внешние данные, а не свойство кода. Правильно хранить IANA-идентификатор `Europe/Moscow` и получать смещение из Temporal/Intl. Это также бесплатно защищает от исторических дат в тестах и от будущих политических изменений.

## 4. Рекомендуемый подход

### 4.1. Роли инструментов

| Слой | Инструмент | Почему |
| --- | --- | --- |
| Серверная арифметика слотов | `Temporal.ZonedDateTime`, `Temporal.Instant`, `Temporal.PlainDate` | Нативно в Node 26, типизировано в TS 7, DST-safe по построению |
| Хранение и передача моментов | UTC ISO-строка (`Temporal.Instant.toString()`) | Однозначный момент без привязки к часовому поясу |
| Отображение в браузере | `Intl.DateTimeFormat` с `timeZone: 'Europe/Moscow'` | Baseline Widely available, работает в Safari, не требует Temporal |
| `date-fns` | Календарные/UI-задачи, если уже используется | Не является API моментов и зон; для зон есть отдельные пакеты |
| `date-fns-tz` | Не добавлять | Дублирует Temporal; не нужен при выбранном подходе |

### 4.2. Константы домена

Спецификация должна зафиксировать одну зону и одну сетку:

```text
TIME_ZONE          = "Europe/Moscow"
WORKDAY_START      = 09:00
WORKDAY_END        = 18:00
SLOT_STEP_MINUTES  = 30
BOOKING_WINDOW_DAYS = 14
DURATION_MIN/MAX   = 15/180, шаг 15
```

Часовой пояс — константа приложения, а не параметр запроса: несколько часовых поясов явно вне области (карта #1).

### 4.3. Генерация слотов

Алгоритм, который стоит предписать:

1. **«Сегодня» — по Москве, не по UTC и не по локальной зоне сервера:**
   ```text
   today = Temporal.Now.zonedDateTimeISO("Europe/Moscow").toPlainDate()
   ```
2. Для каждого `offset` от 0 до 13:
   ```text
   date = today.add({ days: offset })
   ```
   Это 14 календарных дней включительно: `today` … `today + 13`.
3. Начало и конец рабочего дня — `Temporal.ZonedDateTime` в `Europe/Moscow`:
   ```text
   dayStart = Temporal.ZonedDateTime.from({
     year: date.year, month: date.month, day: date.day,
     hour: 9, minute: 0, timeZone: "Europe/Moscow"
   })
   dayEnd = Temporal.ZonedDateTime.from({
     year: date.year, month: date.month, day: date.day,
     hour: 18, minute: 0, timeZone: "Europe/Moscow"
   })
   ```
4. Кандидаты — только по 30-минутной сетке от 09:00:
   ```text
   start = dayStart.add({ minutes: 30 * k })
   end   = start.add({ minutes: durationMinutes })
   ```
   Кандидат годится, если `Temporal.ZonedDateTime.compare(end, dayEnd) <= 0`.
   Примеры: 17:30 + 30 = 18:00 — годится; 18:00 + 15 — уже нет.
5. Скрыть уже начавшиеся слоты: `Temporal.ZonedDateTime.compare(start, Temporal.Now.zonedDateTimeISO("Europe/Moscow")) > 0` (строго в будущем).
6. Пересечения с записями проверять по **моментам**, а не по строкам:
   ```text
   slotStart = start.toInstant()
   slotEnd   = end.toInstant()
   ```
   Запись хранится как `Temporal.Instant` (из UTC ISO). Пересечение —
   `Temporal.Instant.compare(slotStart, bookingEnd) < 0 && Temporal.Instant.compare(bookingStart, slotEnd) < 0`
   (полуинтервал `[start, end)`).
   Тогда `09:00–09:30` и `09:30–10:00` не пересекаются: следующая встреча может начинаться ровно в момент окончания предыдущей.
7. В DTO отдавать:
   ```text
   { start: start.toInstant().toString(), end: end.toInstant().toString(), date: date.toString() }
   ```
   `date` в формате `YYYY-MM-DD` — московская календарная дата; она избавляет клиент от повторного вычисления дня.

`Temporal.ZonedDateTime.add` выполняет календарную арифметику для дат и точную для времени, автоматически учитывая правила зоны, то есть является DST-safe ([MDN: Temporal.ZonedDateTime.prototype.add](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/add)). Для Москвы после 2014 года это просто «плюс 30 минут», но API остаётся корректным, если правила изменятся.

### 4.4. Ловушка «сегодня по UTC»

Если брать дату из `new Date().toISOString().slice(0, 10)` или выводить её из `Temporal.Now.instant()` без зоны, окно записи будет сдвигаться на сутки каждый вечер. Проверка:

```text
2026-12-10T21:30:00Z -> UTC date 2026-12-10, Moscow date 2026-12-11
```

С 21:00 до 24:00 UTC (00:00–03:00 по Москве) UTC-дата отстаёт от московской. Для «окна начиная с сегодняшнего дня» это ошибка: гость увидит вчерашний день и потеряет доступные слоты. Поэтому `today` берётся только через `Temporal.Now.zonedDateTimeISO("Europe/Moscow")`.

### 4.5. Хранение и сериализация

- Хранить момент как UTC ISO-строку с `Z`. `Temporal.Instant.toString()` по умолчанию использует UTC и возвращает RFC 9557-строку вида `2021-08-01T10:40:12.345Z` ([MDN: Temporal.Instant.prototype.toString](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/Instant/toString)).
- Пример для слота 09:00 MSK: `2026-12-10T06:00:00Z`. Обратный разбор — `Temporal.Instant.from(value)`; при неверной строке бросается `RangeError`, его нужно превращать в 400.
- **Не хранить** «настенное» время без смещения (`2026-12-10T09:00:00`) как момент: оно неоднозначно без зоны.
- В памяти сервера можно хранить строку или epoch-миллисекунды; главное — на границе API и в записи остаётся UTC ISO.

### 4.6. Отображение в браузере

Клиенту не нужен Temporal: он получает UTC ISO и форматирует его с явной зоной.

```text
new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Moscow",
  dateStyle: "long",
  timeStyle: "short"
}).format(new Date(iso))
```

`Intl.DateTimeFormat` с опцией `timeZone` — Baseline Widely available с сентября 2017 года ([MDN: Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#timezone)). Без `timeZone` `toLocaleString()` использует зону устройства, и гость из другого пояса увидит не московское время.

Для группировки по дням надёжнее брать `date` из DTO (сервер уже посчитал московскую дату). Если клиент вычисляет её сам, использовать `formatToParts` с `timeZone`, а не разрезать локализованную строку.

### 4.7. Что проверить тестами

- Зимняя и летняя дата дают `+03:00` и одинаковое настенное время (январь/июль).
- `2026-12-10T21:30:00Z` — это `2026-12-11` по Москве; окно начинается с 11-го, а не с 10-го.
- Граница 18:00: `17:30 + 30` допустим, `18:00 + 15` — нет.
- Смежность: запись `09:00–09:30` не блокирует слот `09:30–10:00`.
- Прошедший/начавшийся слот скрыт.
- Round-trip: `Instant.from(instant.toString())` равен исходному моменту.

## 5. Рассмотренные альтернативы

### 5.1. `date-fns-tz`

`date-fns-tz` — отдельный пакет для зон поверх `date-fns`; он использует `Intl` и не включает данные зон в бандл ([date-fns-tz README](https://github.com/marnusw/date-fns-tz#readme)). Актуальная версия 3.2.0 имеет peer-зависимость `date-fns: "^3.0.0 || ^4.0.0"` ([registry.npmjs.org/date-fns-tz/latest](https://registry.npmjs.org/date-fns-tz/latest)), то есть совместима с установленной в проекте `date-fns@4.4.0` ([package.json](../../package.json)).

Плюсы: знакомый API, не нужен Temporal, работает и в браузере. Минусы: лишняя зависимость; основные хелперы возвращают обычный `Date` (или строку), который снова смешивает момент и локальность; типизированной зоны/`Instant` нет; арифметику всё равно нужно дисциплинированно строить вокруг UTC. Для сервера на Node 26 это шаг назад по сравнению с нативным Temporal. **Рекомендация: не добавлять.** Это допустимый fallback, если по какой-то причине Temporal недоступен.

### 5.2. Только `Intl`

`Intl.DateTimeFormat` умеет форматировать момент в зоне, но не умеет прибавлять 30 минут, сравнивать интервалы и строить календарную сетку. Использовать его для арифметики — значит вручную разбирать части даты и снова собирать `Date`, что и порождает ошибки. **Intl — только для отображения** (и как источник смещения, если очень нужно), не для расчёта слотов.

### 5.3. Полифил Temporal на клиенте

Возможен, но не нужен: клиент только показывает уже посчитанные сервером UTC-моменты. Полифил увеличит бандл и добавит второй источник истины. Если в будущем появится клиентская арифметика со слотами, решение о полифиле принимается отдельно.

## 6. Что предписать спецификации

1. Серверный слой (`server/`) использует **Temporal**; `date-fns-tz` не добавляется.
2. В серверном `tsconfig` включить `"lib": ["ES2023", "esnext.temporal"]` (или `ESNext`); клиентский `tsconfig.app.json` не менять.
3. Часовой пояс — константа `Europe/Moscow`; смещение `+03:00` в коде не хардкодить.
4. «Сегодня» и окно 14 дней считать через `Temporal.Now.zonedDateTimeISO("Europe/Moscow")`, а не через UTC-дату.
5. Старты — по 30-минутной сетке от 09:00; `end <= 18:00`; пересечения — по полуинтервалам `[start, end)`; смежность разрешена.
6. Моменты хранить и передавать как UTC ISO (`Temporal.Instant.toString()`); в DTO — строки, не объекты Temporal.
7. На клиенте форматировать через `Intl.DateTimeFormat` с `timeZone: "Europe/Moscow"`; Temporal в браузерном коде не использовать.
8. Тесты из §4.7 включить в критерии приёмки.

## 7. Источники

| Утверждение | Первоисточник |
| --- | --- |
| Temporal включён в Node 26 по умолчанию | [Node.js 26.0.0 release notes](https://nodejs.org/en/blog/release/v26.0.0#temporal-api), [CHANGELOG_V26.md](https://github.com/nodejs/node/blob/main/doc/changelogs/CHANGELOG_V26.md#2600), [nodejs/node#61806](https://github.com/nodejs/node/pull/61806) |
| Temporal — Stage 4; статус поставки в Node/Chrome/Firefox/Safari | [tc39/proposal-temporal README](https://github.com/tc39/proposal-temporal#status) |
| Temporal не Baseline, ограниченная поддержка браузеров | [MDN: Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) |
| Типы Temporal в TypeScript 7 | [TypeScript v7.0.2: lib.esnext.temporal.d.ts](https://github.com/microsoft/TypeScript/blob/v7.0.2/src/lib/esnext.temporal.d.ts), [lib.esnext.d.ts](https://github.com/microsoft/TypeScript/blob/v7.0.2/src/lib/esnext.d.ts) |
| Правила зоны Europe/Moscow | [eggert/tz: europe](https://github.com/eggert/tz/blob/main/europe) (Zone Europe/Moscow) |
| Полный ICU в официальных сборках Node | [Node.js: Internationalization support](https://nodejs.org/docs/latest-v26.x/api/intl.html) |
| Семантика `ZonedDateTime.add` (DST-safe) | [MDN: Temporal.ZonedDateTime.prototype.add](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/add) |
| Формат UTC-строки `Instant.toString()` | [MDN: Temporal.Instant.prototype.toString](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/Instant/toString) |
| `Intl.DateTimeFormat` и `timeZone` | [MDN: Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#timezone) |
| Совместимость `date-fns-tz` с date-fns 4 | [date-fns-tz README](https://github.com/marnusw/date-fns-tz#readme), [npm registry](https://registry.npmjs.org/date-fns-tz/latest) |
| Версии проекта (Node, TS, date-fns) | [mise.toml](../../mise.toml), [package.json](../../package.json) |

## 8. Как проверялось

```text
$ mise exec -- node -p "process.version + ' | V8 ' + process.versions.v8 + ' | tz ' + process.versions.tz + ' | Temporal=' + typeof Temporal"
v26.13.0 | V8 14.6.202.34-node.40 | tz 2026e | Temporal=object

$ mise exec -- node -e "..."   # Intl для 2026-01-15 и 2026-07-15
2026-01-15T12:00:00Z -> 15/01/2026, 15:00 GMT+03:00
2026-07-15T12:00:00Z -> 15/07/2026, 15:00 GMT+03:00

$ mise exec -- node -e "..."   # Temporal: слот 09:00 MSK
2026-12-10T09:00:00+03:00[Europe/Moscow] -> 2026-12-10T06:00:00Z
2026-12-10T09:30:00+03:00[Europe/Moscow] -> 2026-12-10T06:30:00Z

$ mise exec -- pnpm exec tsc -p <temp>/tsconfig.json   # lib ES2023 без temporal
error TS2304: Cannot find name 'Temporal'.

$ mise exec -- pnpm exec tsc -p <temp>/tsconfig.json   # lib ES2023 + esnext.temporal
(успешно)
```

Код продукта в рамках этого тикета не менялся; документ фиксирует только исследование и рекомендацию.
