import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import App from '@/App'

describe('smoke', () => {
  it('поднимается и отвечает: рендерит главную страницу', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Запишитесь на звонок',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: /календарь звонков/i }),
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole('link', { name: /выбрать время/i }),
    ).toHaveLength(3)
  })
})
