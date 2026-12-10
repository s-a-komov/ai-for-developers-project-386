# Тулчейн TypeSpec и генерация TypeScript-типов

Исследование по тикету [#9](https://github.com/s-a-komov/ai-for-developers-project-386/issues/9). Дата проверки: 2026-12-10. Окружение: Node 26.13.0, pnpm 12.6.0 (пины проекта в [`mise.toml`](https://github.com/s-a-komov/ai-for-developers-project-386/blob/main/mise.toml)).

## Кратко

- Брать **TypeSpec 1.19.0**: `@typespec/compiler`, `@typespec/http`, `@typespec/openapi`, `@typespec/openapi3` одной версии. Все требуют Node `>=22.0.0`, поэтому Node 26 подходит; компиляция проверена на Node 26.13.0 и pnpm 12.6.0.
- Эмитить **OpenAPI 3.1.0**: у `@typespec/openapi3` версия по умолчанию — `3.0.0`, её нужно явно переключить опцией `openapi-versions: ["3.1.0"]`.
- Контракт — это `spec/main.tsp` + закоммиченный `spec/openapi.yaml`. TypeScript-типы генерировать из OpenAPI через **`openapi-typescript@7.13.0`**, закрепив точную версию.
- Дрейф ловить двумя проверками: `tsp compile spec` + `git diff --exit-code -- spec/openapi.yaml` (спека пересобрана) и `openapi-typescript ... --check` (TS-типы соответствуют спеке).
- Главный риск: `openapi-typescript` с 2026-09-19 в maintenance mode и больше не обновляется ([issue #2874](https://github.com/openapi-ts/openapi-typescript/issues/2874)). Для этого проекта это приемлемо, если закрепить 7.13.0 и не обновлять автоматически; при необходимости миграции — см. раздел «Альтернативы».

## Версии и совместимость

| Пакет | Версия | Опубликован | Node engines | Роль |
| --- | --- | --- | --- | --- |
| [`@typespec/compiler`](https://www.npmjs.com/package/@typespec/compiler/v/1.19.0) | 1.19.0 | 2026-12-09 | `>=22.0.0` | компилятор и `tsp` CLI |
| [`@typespec/http`](https://www.npmjs.com/package/@typespec/http/v/1.19.0) | 1.19.0 | 2026-12-09 | `>=22.0.0` | HTTP-привязка: `@route`, `@get`, `@post`, `@statusCode`, `@body` |
| [`@typespec/openapi`](https://www.npmjs.com/package/@typespec/openapi/v/1.19.0) | 1.19.0 | 2026-12-09 | `>=22.0.0` | `@info`, `@operationId`, `@oneOf` и метаданные OpenAPI |
| [`@typespec/openapi3`](https://www.npmjs.com/package/@typespec/openapi3/v/1.19.0) | 1.19.0 | 2026-12-09 | `>=22.0.0` | эмиттер OpenAPI 3.0/3.1/3.2 |
| [`openapi-typescript`](https://www.npmjs.com/package/openapi-typescript/v/7.13.0) | 7.13.0 | 2026-02-11 | не задан; README рекомендует Node 20+ | OpenAPI → TypeScript |

Источники версий и `engines` — карточки пакетов в npm и реестр npm: например, [`@typespec/compiler/latest`](https://registry.npmjs.org/@typespec/compiler/latest), [`@typespec/openapi3/latest`](https://registry.npmjs.org/@typespec/openapi3/latest), [`openapi-typescript/latest`](https://registry.npmjs.org/openapi-typescript/latest). Релиз 1.19.0: [release notes](https://typespec.io/release-notes/typespec-1-19-0/).

Проверено на практике: `pnpm add` + `tsp compile` проходят на Node 26.13.0 / pnpm 12.6.0. TypeSpec официально поддерживает pnpm: «Any package manager that produce a `node_modules` directory should work», в списке есть pnpm ([Package Manager](https://typespec.io/docs/handbook/package-manager/)).

Важно: `@typespec/openapi` — обязательный peer `@typespec/openapi3`, но pnpm не делает его прямым зависимым проекта. Если импортировать `@typespec/openapi` в `main.tsp`, его нужно установить явно, иначе компилятор выдаст `import-not-found`. Остальные peer-зависимости `@typespec/openapi3` (`sse`, `events`, `streams`, `versioning`, `json-schema`, `xml`) помечены как optional ([реестр npm](https://registry.npmjs.org/@typespec/openapi3/latest)).

## OpenAPI 3.1

Эмиттер поддерживает `3.0.0`, `3.1.0` и `3.2.0`; по умолчанию включён только `3.0.0`. Версия задаётся опцией `openapi-versions` ([Emitter options](https://typespec.io/docs/emitters/openapi3/reference/emitter/#openapi-versions)):

```yaml
options:
  "@typespec/openapi3":
    openapi-versions: ["3.1.0"]
```

После компиляции первая строка `spec/openapi.yaml` — `openapi: 3.1.0` (проверено). Для 3.1 доступны возможности, которых нет в 3.0, например `enum-strategy: annotated` с `const`-вариантами ([там же](https://typespec.io/docs/emitters/openapi3/reference/emitter/#enum-strategy)); для текущего контракта это не требуется.

## Структура `spec/`

```
spec/
  tspconfig.yaml   # проект TypeSpec и настройки эмиттера
  main.tsp         # entrypoint: service, models, operations
  openapi.yaml     # сгенерированный и закоммиченный контракт
```

`tspconfig.yaml` лежит рядом с `main.tsp`. `kind: project` делает `spec/` корнем TypeSpec-проекта, а `entrypoint` задаёт точку входа; тогда достаточно команды `tsp compile spec` ([Configuration: Project Configuration](https://typespec.io/docs/handbook/configuration/configuration/#project-configuration)).

### Минимальный `spec/tspconfig.yaml`

```yaml
kind: project
entrypoint: main.tsp
warn-as-error: true

emit:
  - "@typespec/openapi3"

options:
  "@typespec/openapi3":
    emitter-output-dir: "{project-root}"
    output-file: "openapi.yaml"
    openapi-versions: ["3.1.0"]
```

- `{project-root}` — папка, где лежит `tspconfig.yaml`, то есть `spec/` ([Variable interpolation](https://typespec.io/docs/handbook/configuration/configuration/#built-in-variables)). Поэтому `openapi.yaml` оказывается в `spec/`.
- `file-type` не нужен: YAML — значение по умолчанию и выводится из расширения `output-file` ([Emitter options: file-type](https://typespec.io/docs/emitters/openapi3/reference/emitter/#file-type)).
- `warn-as-error: true` рекомендуется для CI, чтобы предупреждения не проходили незамеченными ([Configuration: warn-as-error](https://typespec.io/docs/handbook/configuration/configuration/#warn-as-error---treating-warnings-as-errors)).

### Пример `spec/main.tsp`

Пример иллюстративный и повторяет форму контракта из карты; это не продуктовый код.

```tsp
import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Booking Calendar API" })
@info(#{ version: "0.1.0" })
namespace BookingCalendar;

@error
model ApiError {
  code: string;
  message: string;
}

model MeetingType {
  id: string;
  name: string;
  durationMinutes: int32;
}

model Slot {
  start: utcDateTime;
  end: utcDateTime;
}

model CreateBookingRequest {
  meetingTypeId: string;
  start: utcDateTime;
  guestName: string;
  guestContact: string;
}

model Booking {
  id: string;
  meetingTypeId: string;
  start: utcDateTime;
  end: utcDateTime;
  guestName: string;
  guestContact: string;
}

@route("/api")
namespace Api {
  @get
  @route("/meeting-types")
  op listMeetingTypes(): MeetingType[];

  @get
  @route("/slots")
  op listSlots(@query from: utcDateTime, @query to: utcDateTime): Slot[];

  @post
  @route("/bookings")
  op createBooking(@body body: CreateBookingRequest):
    | { @statusCode statusCode: 201; @body booking: Booking }
    | { @statusCode statusCode: 400; @body error: ApiError }
    | { @statusCode statusCode: 409; @body error: ApiError };
}
```

Две ловушки 1.19.0:

- В `@service` в 1.19.0 осталась только опция `title`; `version` туда передавать нельзя. Версия OpenAPI-документа задаётся через `@info(#{ version: "0.1.0" })` из `@typespec/openapi`. См. исходники пакетов: [`compiler/lib/std/decorators.tsp`](https://unpkg.com/@typespec/compiler@1.19.0/lib/std/decorators.tsp) и [`openapi/lib/decorators.tsp`](https://unpkg.com/@typespec/openapi@1.19.0/lib/decorators.tsp), а также документацию [`@service`](https://typespec.io/docs/standard-library/built-in-decorators/#@service) и [`@info`](https://typespec.io/docs/libraries/openapi/reference/decorators/#@info).
- Префикс `/api` задан через `@route("/api")`; прокси Vite на `/api` тогда совпадает с контрактом без дополнительного `@server`.

## Команды

Установка (точные версии, без диапазонов):

```bash
mise exec -- pnpm add -D \
  @typespec/compiler@1.19.0 \
  @typespec/http@1.19.0 \
  @typespec/openapi@1.19.0 \
  @typespec/openapi3@1.19.0

mise exec -- pnpm add -D openapi-typescript@7.13.0
```

Сборка контракта и генерация типов:

```bash
mise exec -- pnpm exec tsp compile spec
mise exec -- pnpm exec openapi-typescript spec/openapi.yaml -o src/shared/api.types.ts
```

`src/shared/api.types.ts` — предложение; путь можно согласовать со структурой `server/` и `src/`, чтобы файл могли импортировать обе стороны. Файл генерируется и коммитится, руками не правится (в шапке openapi-typescript пишет `Do not make direct changes to the file`).

## Генерация TypeScript-типов

`openapi-typescript` читает YAML/JSON локально или по URL, валидирует схему через Redocly CLI и выдаёт один `.ts`-файл с `paths`, `components`, `operations` ([CLI](https://openapi-ts.dev/cli)). Поддерживаются OpenAPI 3.0 и 3.1, включая `discriminator` ([README](https://github.com/openapi-ts/openapi-typescript#readme)).

Проверено на выходе TypeSpec 1.19.0 (OpenAPI 3.1.0):

- ошибки 400/409 типизированы как `components["schemas"]["ApiError"]` в соответствующих status-кодах; 404 работает так же;
- `utcDateTime` превращается в `string` с комментарием `/** Format: date-time */`;
- дискриминированный union (`@discriminator("kind")` + литералы `kind` в вариантах) превращается в union вариантов с литеральными `kind: "email"` / `kind: "sms"`, то есть сужение по `kind` работает.

### Совместимость с TypeScript 7

У `openapi-typescript@7.13.0` peer — `typescript: ^5.x`, а проект на `typescript@~7.0.2`. На практике:

- `pnpm install` проходит, pnpm автоматически ставит вложенный `typescript@5.9.3` для генератора; в консоли будет предупреждение о peer-зависимости.
- `pnpm peers check` завершается с кодом 1 (`unmet peer typescript`, installed 7.0.2, wanted ^5.x).
- Сгенерированный файл компилируется проектом на TypeScript 7.0.2 в `strict` + `noUncheckedIndexedAccess` (проверено `tsc --noEmit`).

Если в CI включат `strictPeerDependencies: true`, установка начнёт падать. Варианты: ослабить правило для конкретного пакета через `peerDependencyRules.allowedVersions` / `overrides` ([pnpm settings](https://pnpm.io/settings#peerdependencyrules)) или запускать генератор изолированно. По умолчанию `strictPeerDependencies` выключен ([pnpm settings](https://pnpm.io/settings#strictpeerdependencies)), поэтому достаточно зафиксировать версию и не включать строгий режим.

## Проверка дрейфа в CI

Две независимые проверки:

1. **Спека не разошлась с TypeSpec.** Пересобрать и убедиться, что закоммиченный YAML не изменился:

   ```bash
   mise exec -- pnpm exec tsp compile spec
   git diff --exit-code -- spec/openapi.yaml
   ```

2. **TS-типы не разошлись с OpenAPI.** Встроенный флаг `--check` сравнивает текущий вывод с файлом и выходит с кодом 1 с сообщением `Generated types are not up-to-date!` ([CLI flags](https://openapi-ts.dev/cli#flags); поведение проверено: 0 без изменений, 1 после правки файла):

   ```bash
   mise exec -- pnpm exec openapi-typescript spec/openapi.yaml \
     -o src/shared/api.types.ts --check
   ```

Дополнительно `mise run typecheck` (`tsc -b`) проверяет, что сгенерированные типы компилируются. Эти три шага можно добавить в `mise run check` или отдельную CI-задачу; workflow-файлы в рамках этого тикета не меняются.

## Насколько типов достаточно

- **Тела ошибок.** `@error`-модели и union по `@statusCode` дают в OpenAPI отдельные response-схемы для 400/404/409; openapi-typescript типизирует их по статус-коду. Для проекта с ошибками 400/404/409 этого достаточно ([Handling Errors](https://typespec.io/docs/getting-started/getting-started-rest/03-handling-errors/)).
- **Дискриминированные union.** `@discriminator("kind")` на базовой модели и литеральные значения в наследниках дают в OpenAPI `discriminator` и варианты с `allOf`; openapi-typescript разворачивает их в union с литеральными `kind`. Для ошибок и ответов это работает, но если нужен именно «конверт» с полем `value`, в TypeSpec есть `@discriminated` ([Built-in decorators](https://typespec.io/docs/standard-library/built-in-decorators/#@discriminated)).
- **Даты.** `utcDateTime` — это `string` + `format: date-time` ([Type Mapping](https://typespec.io/docs/emitters/openapi3/openapi/#type-mapping)); в TypeScript получается обычный `string`, а `format` остаётся только комментарием. То есть типы **не** дают ни `Date`, ни брендированный ISO-тип и не валидируют формат в рантайме. Для проекта это нормально, если на границе API работать с ISO-строками; если нужна более строгая типизация, можно добавить ручной бренд `type IsoDateTime = string & { readonly __brand: "IsoDateTime" }` и использовать его в обёртках над сгенерированными типами.

## Риски и альтернативы

- **`openapi-typescript` не развивается.** 2026-09-19 автор объявил maintenance mode: обновлений, включая security-патчи, не будет ([issue #2874](https://github.com/openapi-ts/openapi-typescript/issues/2874)). Пакет MIT, без сложного дерева зависимостей, генерация детерминированная. Рекомендация: закрепить `7.13.0`, коммитить lockfile и не обновлять автоматически; при появлении проблемы мигрировать.
- **Официальный TS-эмиттер TypeSpec.** `@typespec/http-client-js` 0.16.5 существует, но в документации помечен как **preview** и генерирует HTTP-клиент, а не только типы ([docs](https://typespec.io/docs/emitters/clients/http-client-js/reference/), [npm](https://www.npmjs.com/package/@typespec/http-client-js/v/0.16.5)). Для чистой генерации типов он избыточен и менее предсказуем.
- **Другие генераторы.** `@hey-api/openapi-ts` 0.99.0 (Node `>=22.18`, peer TypeScript `>=5.5.3 || >=6.0.0`) и `orval` 8.52.0 (Node `>=22.18`, релиз 2026-12-05) — живые альтернативы, но генерируют SDK/клиенты и не дают такого же простого `--check` «только типы». Если `openapi-typescript` перестанет удовлетворять, это первые кандидаты на миграцию.
- **pnpm 12 и свежие релизы.** У pnpm 12 `minimumReleaseAge` по умолчанию 1440 минут (сутки), поэтому версия, опубликованная меньше суток назад, может потребовать записи в `minimumReleaseAgeExclude` ([pnpm settings](https://pnpm.io/settings#minimumreleaseage)). Так и произошло с 1.19.0 (опубликован 2026-12-09): pnpm 12.6.0 сам добавил точные исключения в `pnpm-workspace.yaml`. Это нормально; главное — закоммитить `pnpm-workspace.yaml` и lockfile. Через сутки после релиза исключения можно не добавлять.

## Рекомендация для контракта

1. Описывать API в `spec/main.tsp`, используя TypeSpec 1.19.0 и `@typespec/openapi3` с `openapi-versions: ["3.1.0"]`.
2. Коммитить `spec/openapi.yaml` как артефакт контракта; ревьюить диффы YAML вместе с `.tsp`.
3. Генерировать `src/shared/api.types.ts` через `openapi-typescript@7.13.0` и коммитить его.
4. В проверках держать `tsp compile` + `git diff --exit-code spec/openapi.yaml`, `openapi-typescript --check` и `tsc -b`.
5. Воспринимать OpenAPI как единственный машинночитаемый контракт, а TypeSpec — как источник; TS-типы — производная, а не ручной код.

## Источники

- TypeSpec, OpenAPI3 emitter options: <https://typespec.io/docs/emitters/openapi3/reference/emitter/>
- TypeSpec, конфигурация и `{project-root}`: <https://typespec.io/docs/handbook/configuration/configuration/>
- TypeSpec, маппинг типов (в т.ч. `utcDateTime`): <https://typespec.io/docs/emitters/openapi3/openapi/#type-mapping>
- TypeSpec, обработка ошибок: <https://typespec.io/docs/getting-started/getting-started-rest/03-handling-errors/>
- TypeSpec, `@service`, `@discriminator`, `@discriminated`: <https://typespec.io/docs/standard-library/built-in-decorators/>
- TypeSpec, `@info` и метаданные OpenAPI: <https://typespec.io/docs/libraries/openapi/reference/decorators/>
- TypeSpec, поддержка пакетных менеджеров: <https://typespec.io/docs/handbook/package-manager/>
- TypeSpec 1.19.0 release notes: <https://typespec.io/release-notes/typespec-1-19-0/>
- npm registry, `@typespec/compiler@1.19.0`: <https://registry.npmjs.org/@typespec/compiler/latest>
- npm registry, `@typespec/http@1.19.0`: <https://registry.npmjs.org/@typespec/http/latest>
- npm registry, `@typespec/openapi@1.19.0`: <https://registry.npmjs.org/@typespec/openapi/latest>
- npm registry, `@typespec/openapi3@1.19.0`: <https://registry.npmjs.org/@typespec/openapi3/latest>
- npm registry, `openapi-typescript@7.13.0`: <https://registry.npmjs.org/openapi-typescript/latest>
- `openapi-typescript` CLI и `--check`: <https://openapi-ts.dev/cli>
- `openapi-typescript` README (3.0/3.1, discriminators, Node): <https://github.com/openapi-ts/openapi-typescript#readme>
- `openapi-typescript` maintenance mode: <https://github.com/openapi-ts/openapi-typescript/issues/2874>
- `@typespec/http-client-js` (preview): <https://typespec.io/docs/emitters/clients/http-client-js/reference/>
- pnpm settings, `minimumReleaseAge`: <https://pnpm.io/settings#minimumreleaseage>
- pnpm settings, `strictPeerDependencies`: <https://pnpm.io/settings#strictpeerdependencies>
- pnpm settings, `peerDependencyRules`: <https://pnpm.io/settings#peerdependencyrules>
