import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '@/App'
import {
  EMPTY_AVAILABILITY_FIXTURE,
  MEETING_TYPES_FIXTURE,
  mockApi,
  OWNER_FIXTURE,
  OWNER_MEETINGS_FIXTURE,
  requestMethod,
  requestUrl,
  SPARSE_AVAILABILITY_FIXTURE,
  type MockApiOptions,
} from '@/test/mock-api'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
}

function dayButton(isoDate: string): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(
    `[data-day="${isoDate}"] button`,
  )

  if (!button) {
    throw new Error(`Day button not found: ${isoDate}`)
  }

  return button
}

describe('smoke', () => {
  beforeEach(() => {
    mockApi()
  })

  it('поднимается и отвечает: рендерит лендинг и ведёт на запись', () => {
    renderAt('/')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Запись на звонок за минуту',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: /календарь звонков/i }),
    ).toBeInTheDocument()

    const bookingLinks = screen.getAllByRole('link', {
      name: /выбрать время/i,
    })

    expect(bookingLinks).toHaveLength(2)

    for (const link of bookingLinks) {
      expect(link).toHaveAttribute('href', '/book')
    }
  })
})

describe('/book', () => {
  it('показывает типы встреч с описанием и длительностью', async () => {
    mockApi()
    renderAt('/book')

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Выберите тип встречи',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Свободные слоты на 14 дней вперёд. Регистрация не нужна.',
      ),
    ).toBeInTheDocument()

    const names = await screen.findAllByRole('heading', { level: 2 })
    expect(names.map((heading) => heading.textContent)).toEqual([
      'Знакомство',
      'Консультация',
      'Разбор задачи',
    ])

    expect(
      screen.getByText(
        'Короткая встреча, чтобы обсудить задачу и понять, подходим ли мы друг другу.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Подробная консультация по вашему вопросу.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Глубокий разбор задачи с планом дальнейших шагов.'),
    ).toBeInTheDocument()

    expect(screen.getByText('30 минут')).toBeInTheDocument()
    expect(screen.getByText('60 минут')).toBeInTheDocument()
    expect(screen.getByText('90 минут')).toBeInTheDocument()

    const bookingLinks = screen.getAllByRole('link', {
      name: /Выбрать время/,
    })
    expect(bookingLinks).toHaveLength(3)
    expect(bookingLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/book/intro',
      '/book/consultation',
      '/book/deep-dive',
    ])

    expect(screen.getByRole('link', { name: /Знакомство/ })).toHaveAttribute(
      'href',
      '/book/intro',
    )
  })

  it('показывает загрузку, пока типы не пришли', async () => {
    mockApi({ meetingTypes: 'pending' })
    renderAt('/book')

    expect(await screen.findByRole('status')).toHaveTextContent('Загрузка…')
  })

  it('показывает пустое состояние, когда типов нет', async () => {
    mockApi({ meetingTypes: [] })
    renderAt('/book')

    expect(
      await screen.findByText('Пока нет доступных типов встреч.'),
    ).toBeInTheDocument()
  })

  it('показывает ошибку и повторяет запрос по кнопке «Повторить»', async () => {
    mockApi({ meetingTypesFailures: 1 })
    renderAt('/book')

    expect(
      await screen.findByText('Не удалось загрузить типы встреч.'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Знакомство' }),
    ).toBeInTheDocument()
  })
})

describe('/owner', () => {
  it('показывает имя владельца, вкладки и типы встреч', async () => {
    mockApi()
    renderAt('/owner')

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Кабинет владельца',
      }),
    ).toBeInTheDocument()

    expect(await screen.findByText(OWNER_FIXTURE.name)).toBeInTheDocument()

    expect(screen.getByRole('tab', { name: 'Типы встреч' })).toBeInTheDocument()
    expect(
      screen.getByRole('tab', { name: 'Предстоящие встречи' }),
    ).toBeInTheDocument()

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Все типы' }),
    ).toBeInTheDocument()

    const names = await screen.findAllByRole('heading', { level: 3 })
    expect(names.map((heading) => heading.textContent)).toEqual(
      MEETING_TYPES_FIXTURE.map((meetingType) => meetingType.name),
    )
  })

  it('показывает предстоящие встречи таблицей и карточками', async () => {
    mockApi()
    renderAt('/owner')

    fireEvent.mouseDown(
      await screen.findByRole('tab', { name: 'Предстоящие встречи' }),
    )

    const table = await screen.findByRole('table')
    expect(
      within(table).getByRole('columnheader', { name: 'Тип встречи' }),
    ).toBeInTheDocument()
    expect(
      within(table).getByRole('columnheader', { name: 'Когда' }),
    ).toBeInTheDocument()
    expect(
      within(table).getByRole('columnheader', { name: 'Гость' }),
    ).toBeInTheDocument()
    expect(
      within(table).getByRole('columnheader', { name: 'Телефон' }),
    ).toBeInTheDocument()

    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(OWNER_MEETINGS_FIXTURE.length + 1)

    const firstMeeting = OWNER_MEETINGS_FIXTURE[0]!
    const firstRow = rows[1]!
    expect(within(firstRow).getByText('Знакомство')).toBeInTheDocument()
    expect(
      within(firstRow).getByText('11 декабря, 12:00–12:30'),
    ).toBeInTheDocument()
    expect(within(firstRow).getByText('Анна Петрова')).toBeInTheDocument()
    expect(within(firstRow).getByText('+79001234567')).toBeInTheDocument()

    const cards = screen.getByTestId('owner-meeting-cards')
    const cardItems = within(cards).getAllByRole('listitem')
    expect(cardItems).toHaveLength(OWNER_MEETINGS_FIXTURE.length)

    const firstCard = cardItems[0]!
    expect(within(firstCard).getByText('Знакомство')).toBeInTheDocument()
    expect(
      within(firstCard).getByText('11 декабря, 12:00–12:30'),
    ).toBeInTheDocument()
    expect(within(firstCard).getByText(firstMeeting.guestName)).toBeInTheDocument()
    expect(within(firstCard).getByText(firstMeeting.phone)).toBeInTheDocument()
  })

  it('показывает пустое состояние, когда встреч нет', async () => {
    mockApi({ ownerMeetings: [] })
    renderAt('/owner')

    fireEvent.mouseDown(
      await screen.findByRole('tab', { name: 'Предстоящие встречи' }),
    )

    expect(
      await screen.findByText('Предстоящих встреч нет.'),
    ).toBeInTheDocument()
  })

  it('показывает загрузку, пока встречи не пришли', async () => {
    mockApi({ ownerMeetings: 'pending' })
    renderAt('/owner')

    fireEvent.mouseDown(
      await screen.findByRole('tab', { name: 'Предстоящие встречи' }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent('Загрузка…')
  })

  it('показывает ошибку и повторяет запрос встреч', async () => {
    mockApi({ ownerMeetingsFailures: 1 })
    renderAt('/owner')

    fireEvent.mouseDown(
      await screen.findByRole('tab', { name: 'Предстоящие встречи' }),
    )

    expect(
      await screen.findByText('Не удалось загрузить встречи.'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByRole('table')).toBeInTheDocument()
  })

  it('показывает ошибку профиля владельца и повторяет запрос', async () => {
    mockApi({ ownerFailures: 1 })
    renderAt('/owner')

    expect(
      await screen.findByText('Не удалось загрузить профиль владельца.'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText(OWNER_FIXTURE.name)).toBeInTheDocument()
  })
})

describe('/book/:meetingTypeId', () => {
  it('открывается по прямой ссылке и показывает тип, календарь и слоты', async () => {
    mockApi()
    renderAt('/book/intro')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Знакомство' }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Короткая встреча, чтобы обсудить задачу и понять, подходим ли мы друг другу.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('30 минут')).toBeInTheDocument()

    const changeTypeLink = screen.getByRole('link', {
      name: 'Изменить тип',
    })
    expect(changeTypeLink).toHaveAttribute('href', '/book')

    expect(
      screen.getByRole('heading', { level: 2, name: 'Выберите дату' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Свободное время' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Сегодня')).toBeInTheDocument()

    expect(screen.getByRole('button', { name: '09:00' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '09:30' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10:00' })).toBeInTheDocument()
  })

  it('помечает дни со слотами и блокирует дни вне 14-дневного окна', async () => {
    mockApi()
    renderAt('/book/intro')

    await screen.findByRole('heading', { level: 1, name: 'Знакомство' })

    expect(document.querySelector('[data-day="2026-12-11"]')).toHaveClass(
      'slot-day',
    )
    expect(document.querySelector('[data-day="2026-12-13"]')).toHaveClass(
      'slot-day',
    )
    expect(document.querySelector('[data-day="2026-12-12"]')).not.toHaveClass(
      'slot-day',
    )

    expect(dayButton('2026-12-10')).toBeDisabled()
    expect(dayButton('2026-12-11')).toBeEnabled()
    expect(dayButton('2026-12-24')).toBeEnabled()
    expect(dayButton('2026-12-25')).toBeDisabled()
  })

  it('показывает пустой день и заголовок выбранной даты', async () => {
    mockApi()
    renderAt('/book/intro')

    await screen.findByRole('heading', { level: 1, name: 'Знакомство' })

    fireEvent.click(dayButton('2026-12-12'))

    expect(
      await screen.findByText('В этот день свободных слотов нет.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Завтра')).toBeInTheDocument()

    fireEvent.click(dayButton('2026-12-13'))

    expect(
      screen.getByRole('button', { name: '12:00' }),
    ).toBeInTheDocument()
    expect(screen.getByText('13 декабря')).toBeInTheDocument()
  })

  it('показывает отдельное состояние, когда слотов нет во всём окне', async () => {
    mockApi({ availability: EMPTY_AVAILABILITY_FIXTURE })
    renderAt('/book/intro')

    expect(await screen.findByText('Свободных слотов нет.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Выберите другой тип встречи' }),
    ).toHaveAttribute('href', '/book')
  })

  it('показывает состояние «Тип встречи не найден» для неизвестного id', async () => {
    mockApi()
    renderAt('/book/unknown')

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Тип встречи не найден',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Возможно, ссылка устарела.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'К выбору типа' }),
    ).toHaveAttribute('href', '/book')
  })

  it('показывает загрузку, пока доступность не пришла', async () => {
    mockApi({ availability: 'pending' })
    renderAt('/book/intro')

    expect(await screen.findByRole('status')).toHaveTextContent('Загрузка…')
  })

  it('показывает ошибку и повторяет запрос доступности', async () => {
    mockApi({ availabilityFailures: 1 })
    renderAt('/book/intro')

    expect(
      await screen.findByText('Не удалось загрузить доступность.'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Знакомство' }),
    ).toBeInTheDocument()
  })
})

describe('форма записи', () => {
  async function openBookingDialog(time = '09:00') {
    renderAt('/book/intro')

    await screen.findByRole('heading', { level: 1, name: 'Знакомство' })
    fireEvent.click(screen.getByRole('button', { name: time }))

    expect(
      await screen.findByRole('heading', { name: 'Запись на встречу' }),
    ).toBeInTheDocument()
  }

  function fillForm(name: string, phone: string) {
    fireEvent.change(screen.getByLabelText('Имя'), {
      target: { value: name },
    })
    fireEvent.change(screen.getByLabelText('Телефон'), {
      target: { value: phone },
    })
  }

  it('открывается по клику на слот и валидирует имя и телефон', async () => {
    mockApi()
    await openBookingDialog()

    expect(
      screen.getByText('Знакомство · 11 декабря, 09:00–09:30'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    expect(await screen.findByText('Укажите имя')).toBeInTheDocument()
    expect(screen.getByText('Укажите телефон')).toBeInTheDocument()

    fillForm('а'.repeat(81), '12-34')
    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    expect(
      await screen.findByText('Имя не длиннее 80 символов'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Телефон в формате +7 900 123-45-67'),
    ).toBeInTheDocument()
  })

  it('после успешной отправки показывает подтверждение с деталями', async () => {
    mockApi({ booking: 'success' })
    await openBookingDialog()

    fillForm('  Анна Петрова  ', '+7 900 123-45-67')
    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    expect(await screen.findByText('Вы записаны')).toBeInTheDocument()
    expect(
      screen.getByText('Встреча добавлена в календарь владельца.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Знакомство · 11 декабря, 09:00–09:30'),
    ).toBeInTheDocument()
    expect(screen.getByText('Анна Петрова')).toBeInTheDocument()
    expect(screen.getByText('+79001234567')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Записаться ещё' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'На главную' }),
    ).toBeInTheDocument()
  })

  it('блокирует кнопку и показывает «Записываем…» на время запроса', async () => {
    mockApi({ booking: 'pending' })
    await openBookingDialog()

    fillForm('Анна Петрова', '+7 900 123-45-67')
    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    const pendingButton = await screen.findByRole('button', {
      name: 'Записываем…',
    })
    expect(pendingButton).toBeDisabled()
  })

  it('при 409 показывает тост, закрывает диалог, обновляет слоты и сохраняет день', async () => {
    mockApi({ booking: 'conflict' })
    renderAt('/book/intro')

    await screen.findByRole('heading', { level: 1, name: 'Знакомство' })
    fireEvent.click(dayButton('2026-12-13'))
    fireEvent.click(screen.getByRole('button', { name: '12:00' }))

    await screen.findByRole('heading', { name: 'Запись на встречу' })
    fillForm('Анна Петрова', '+7 900 123-45-67')
    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    expect(
      await screen.findByText(
        'Этот слот только что заняли. Выберите другое время.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('heading', { name: 'Запись на встречу' }),
    ).not.toBeInTheDocument()

    expect(
      await screen.findByRole('button', { name: '12:30' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '12:00' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('13 декабря')).toBeInTheDocument()
  })

  it('при 409 сохраняет день клика, даже если дата не выбиралась в календаре', async () => {
    mockApi({
      availability: SPARSE_AVAILABILITY_FIXTURE,
      booking: 'conflict',
    })
    renderAt('/book/intro')

    await screen.findByRole('heading', { level: 1, name: 'Знакомство' })
    fireEvent.click(screen.getByRole('button', { name: '09:00' }))

    await screen.findByRole('heading', { name: 'Запись на встречу' })
    fillForm('Анна Петрова', '+7 900 123-45-67')
    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))

    expect(
      await screen.findByText(
        'Этот слот только что заняли. Выберите другое время.',
      ),
    ).toBeInTheDocument()

    expect(await screen.findByText('Сегодня')).toBeInTheDocument()
    expect(
      screen.getByText('В этот день свободных слотов нет.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('13 декабря')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '12:00' }),
    ).not.toBeInTheDocument()
  })

  it('«Записаться ещё» закрывает подтверждение и обновляет доступность', async () => {
    mockApi({ booking: 'success' })
    await openBookingDialog()

    fillForm('Анна Петрова', '+7 900 123-45-67')
    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))
    await screen.findByText('Вы записаны')

    fireEvent.click(screen.getByRole('button', { name: 'Записаться ещё' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Знакомство' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('Вы записаны'),
    ).not.toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: '09:30' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '09:00' }),
    ).not.toBeInTheDocument()
  })

  it('«На главную» возвращает на лендинг', async () => {
    mockApi({ booking: 'success' })
    await openBookingDialog()

    fillForm('Анна Петрова', '+7 900 123-45-67')
    fireEvent.click(screen.getByRole('button', { name: 'Записаться' }))
    await screen.findByText('Вы записаны')

    fireEvent.click(screen.getByRole('link', { name: 'На главную' }))

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Запись на звонок за минуту',
      }),
    ).toBeInTheDocument()
  })
})

describe('футер', () => {
  it('берёт имя владельца из GET /api/owner', async () => {
    mockApi({
      owner: { ...OWNER_FIXTURE, name: 'Тестовый Владелец' },
    })
    renderAt('/')

    expect(
      await screen.findByText('Тестовый Владелец · Europe/Moscow'),
    ).toBeInTheDocument()
  })

  it('запрашивает профиль владельца один раз для футера и кабинета', async () => {
    const fetchMock = mockApi()
    renderAt('/owner')

    await screen.findByText(OWNER_FIXTURE.name)

    const ownerRequests = fetchMock.mock.calls.filter(([input]) =>
      requestUrl(input).endsWith('/api/owner'),
    )
    expect(ownerRequests).toHaveLength(1)
  })
})

describe('/owner — создание типа встречи', () => {
  function fillForm(values: {
    id?: string
    name?: string
    description?: string
    durationMinutes?: string
  }) {
    if (values.id !== undefined) {
      fireEvent.change(screen.getByLabelText('Идентификатор'), {
        target: { value: values.id },
      })
    }

    if (values.name !== undefined) {
      fireEvent.change(screen.getByLabelText('Название'), {
        target: { value: values.name },
      })
    }

    if (values.description !== undefined) {
      fireEvent.change(screen.getByLabelText('Описание'), {
        target: { value: values.description },
      })
    }

    if (values.durationMinutes !== undefined) {
      fireEvent.change(screen.getByLabelText('Длительность'), {
        target: { value: values.durationMinutes },
      })
    }
  }

  async function openOwnerForm(options: MockApiOptions = {}) {
    const fetchMock = mockApi(options)
    renderAt('/owner')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Новый тип встречи',
      }),
    ).toBeInTheDocument()

    return fetchMock
  }

  it('показывает ошибки полей и не отправляет пустую форму', async () => {
    const fetchMock = await openOwnerForm()

    fireEvent.click(screen.getByRole('button', { name: 'Создать тип' }))

    expect(await screen.findByText('Укажите идентификатор')).toBeInTheDocument()
    expect(screen.getByText('Укажите название')).toBeInTheDocument()
    expect(screen.getByText('Укажите описание')).toBeInTheDocument()

    const postCalls = fetchMock.mock.calls.filter(
      ([, init]) => init?.method === 'POST',
    )
    expect(postCalls).toHaveLength(0)
  })

  it('создаёт тип, очищает форму, показывает тост и добавляет тип на /book', async () => {
    await openOwnerForm()

    fillForm({
      id: 'workshop',
      name: 'Воркшоп',
      description: 'Практическая встреча с разбором.',
      durationMinutes: '45',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Создать тип' }))

    expect(await screen.findByText('Тип встречи создан')).toBeInTheDocument()

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Воркшоп' }),
    ).toBeInTheDocument()

    const ownerNames = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent)
    expect(ownerNames).toEqual([
      'Знакомство',
      'Воркшоп',
      'Консультация',
      'Разбор задачи',
    ])

    expect(screen.getByLabelText('Идентификатор')).toHaveValue('')
    expect(screen.getByLabelText('Название')).toHaveValue('')
    expect(screen.getByLabelText('Описание')).toHaveValue('')

    cleanup()
    renderAt('/book')

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Воркшоп' }),
    ).toBeInTheDocument()
  })

  it('показывает inline-ошибку при 409 и сохраняет введённые значения', async () => {
    await openOwnerForm()

    fillForm({
      id: 'intro',
      name: 'Другой формат',
      description: 'Описание другого формата.',
      durationMinutes: '30',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Создать тип' }))

    expect(
      await screen.findByText('Такой идентификатор уже занят'),
    ).toBeInTheDocument()

    expect(screen.getByLabelText('Идентификатор')).toHaveValue('intro')
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Другой формат' }),
    ).not.toBeInTheDocument()
  })

  it('блокирует отправку, пока запрос выполняется', async () => {
    const fetchMock = await openOwnerForm({ createPending: true })

    fillForm({
      id: 'workshop',
      name: 'Воркшоп',
      description: 'Практическая встреча с разбором.',
      durationMinutes: '45',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Создать тип' }))

    const pendingButton = await screen.findByRole('button', {
      name: 'Создаём…',
    })

    expect(pendingButton).toBeDisabled()
    expect(pendingButton).toHaveAttribute('aria-busy', 'true')
    expect(
      fetchMock.mock.calls.filter(
        ([input, init]) => requestMethod(input, init) === 'POST',
      ),
    ).toHaveLength(1)
  })
})
