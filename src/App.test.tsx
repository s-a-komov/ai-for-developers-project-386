import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import App from '@/App'

afterEach(cleanup)

describe('smoke', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
  })

  it('поднимается и отвечает: рендерит лендинг и ведёт на запись', () => {
    render(<App />)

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

  it('показывает заглушку страницы записи', async () => {
    window.history.pushState({}, '', '/book')

    render(<App />)

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Страница записи в разработке',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: /на главную/i }),
    ).toHaveAttribute('href', '/')
  })

  it('показывает заглушку кабинета владельца', async () => {
    window.history.pushState({}, '', '/owner')

    render(<App />)

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Кабинет владельца в разработке',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Управление типами встреч и предстоящими встречами появится на следующем этапе.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: /на главную/i }),
    ).toHaveAttribute('href', '/')

    expect(
      screen.queryByRole('tab', { name: 'Типы встреч' }),
    ).not.toBeInTheDocument()
  })
})
