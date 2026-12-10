import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '@/App'
import {
  MEETING_TYPES_FIXTURE,
  mockApi,
  OWNER_FIXTURE,
} from '@/test/mock-api'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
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
