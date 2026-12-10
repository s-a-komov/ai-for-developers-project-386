import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '@/App'
import {
  EMPTY_AVAILABILITY_FIXTURE,
  MEETING_TYPES_FIXTURE,
  mockApi,
  OWNER_FIXTURE,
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
        'Короткий созвон, чтобы обсудить задачу и понять, подходим ли мы друг другу.',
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
      name: 'Выбрать время',
    })
    expect(bookingLinks).toHaveLength(3)
    expect(bookingLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/book/intro',
      '/book/consultation',
      '/book/deep-dive',
    ])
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

  it('показывает заглушку на вкладке предстоящих встреч', async () => {
    mockApi()
    renderAt('/owner')

    fireEvent.mouseDown(
      await screen.findByRole('tab', { name: 'Предстоящие встречи' }),
    )

    expect(
      await screen.findByText(
        'Предстоящие встречи появятся на следующем этапе.',
      ),
    ).toBeInTheDocument()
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
        'Короткий созвон, чтобы обсудить задачу и понять, подходим ли мы друг другу.',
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
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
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
})
