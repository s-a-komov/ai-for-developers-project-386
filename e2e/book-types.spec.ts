import { expect, test } from '@playwright/test'

test('гость видит три демо-типа встреч', async ({ page }) => {
  await page.goto('/book')

  await expect(
    page.getByRole('heading', { level: 1, name: 'Выберите тип встречи' }),
  ).toBeVisible()

  await expect(
    page.getByRole('heading', { level: 2, name: 'Знакомство' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Консультация' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Разбор задачи' }),
  ).toBeVisible()

  await expect(page.getByText('30 минут')).toBeVisible()
  await expect(page.getByText('60 минут')).toBeVisible()
  await expect(page.getByText('90 минут')).toBeVisible()

  await expect(page.getByRole('link', { name: 'Выбрать время' })).toHaveCount(
    3,
  )
})
