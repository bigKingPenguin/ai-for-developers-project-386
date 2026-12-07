import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { startServer } from './testServer.ts'

test('владелец видит ту же встречу и контакты, которые подтвердил гость', async (context) => {
  const server = await startServer()
  context.after(server.close)
  const browser = await chromium.launch()
  context.after(() => browser.close())
  const page = await browser.newPage({ baseURL: server.address, timezoneId: 'America/Los_Angeles' })
  page.setDefaultTimeout(5000)
  const title = 'Консультация'
  const description = 'Подготовка к собеседованию'
  const name = 'Тестовый гость'
  const email = 'guest@example.org'

  await page.goto('/manage')
  await page.getByRole('button', { name: 'Создать тип' }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Название').fill(title)
  await form.getByLabel('Описание').fill(description)
  await form.getByLabel('Длительность').selectOption('60')
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await page.getByText('Тип встречи создан', { exact: true }).waitFor()

  await page.goto('/book')
  const type = page.getByRole('listitem').filter({ hasText: description })
  await type.getByRole('button', { name: 'Выбрать' }).click()
  const day = page.getByRole('button', { name: /^\d{4}-\d{2}-\d{2}$/, disabled: false }).first()
  const date = await day.innerText()
  await day.click()
  await page.getByRole('button', { name: '10:00–11:00', exact: true }).click()
  await page.getByLabel('Имя', { exact: true }).fill(name)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByRole('button', { name: 'Проверить данные' }).click()
  const summary = [`${date}, 10:00–11:00`, title, description, `Имя: ${name}`, `Email: ${email}`]
  for (const text of [...summary, '60 минут', 'Часовой пояс: МСК (UTC+3)']) {
    await page.getByText(text, { exact: true }).waitFor()
  }
  await page.getByRole('button', { name: 'Подтвердить бронирование' }).click()
  await page.getByText('Вы записаны', { exact: true }).waitFor()

  await page.goto('/manage')
  await page.getByRole('button', { name: 'Предстоящие встречи' }).click()
  const appointment = page.getByRole('listitem')
  for (const text of summary) await appointment.getByText(text, { exact: true }).waitFor()
  await page.getByText('Часовой пояс: МСК (UTC+3)', { exact: true }).waitFor()
  assert.equal(await appointment.getByText('Сейчас', { exact: true }).count(), 0)
})
