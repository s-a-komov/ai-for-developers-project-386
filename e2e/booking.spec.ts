import { expect, test } from '@playwright/test'

test('гость выбирает слот, заполняет форму и видит подтверждение', async ({
  page,
}) => {
  await page.goto('/book')

  await page.getByRole('link', { name: 'Выбрать время' }).first().click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Знакомство' }),
  ).toBeVisible()

  const slot = page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first()
  await expect(slot).toBeVisible()
  await slot.click()

  await expect(
    page.getByRole('heading', { name: 'Запись на встречу' }),
  ).toBeVisible()

  await page.getByLabel('Имя').fill('Анна Тестова')
  await page.getByLabel('Телефон').fill('+7 999 123-45-67')
  await page.getByRole('button', { name: 'Записаться' }).click()

  await expect(
    page.getByRole('heading', { name: 'Вы записаны' }),
  ).toBeVisible()
  await expect(
    page.getByText('Встреча добавлена в календарь владельца.'),
  ).toBeVisible()
  await expect(page.getByText('Анна Тестова')).toBeVisible()
  await expect(page.getByText('+79991234567')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Записаться ещё' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'На главную' })).toBeVisible()
})
