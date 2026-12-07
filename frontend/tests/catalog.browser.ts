import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { seedCatalog } from './catalogFixture.ts'
import { startServer } from './testServer.ts'

test('перенаправление на пустой JSON-каталог показывает ошибку чтения', async (context) => {
  const server = await startServer()
  context.after(server.close)
  const browser = await chromium.launch()
  context.after(() => browser.close())
  const page = await browser.newPage({ baseURL: server.address })
  page.setDefaultTimeout(5000)
  await page.route('/api/meeting-types', route => route.fulfill({
    status: 302,
    headers: { location: '/api/meeting-types?redirected' },
  }))
  await page.goto('/book')
  const result = page.getByText('Пока нет форматов встреч').or(page.getByRole('alert'))
  assert.equal(await result.innerText(), 'Не удалось загрузить форматы встреч')
})

test('гость видит оба типа встречи по прямой ссылке и свежие данные после обновления', async (context) => {
  const server = await startServer()
  context.after(server.close)
  const { dbPath } = server
  seedCatalog(dbPath)
  const browser = await chromium.launch()
  context.after(() => browser.close())
  const page = await browser.newPage({ baseURL: server.address })
  page.setDefaultTimeout(5000)
  await page.goto('/book')
  await page.getByText('Подготовка к собеседованию', { exact: true }).waitFor()
  const cards = page.getByRole('listitem')
  for (const [description, minutes] of [['Подготовка к собеседованию', 60], ['Разбор резюме', 30]]) {
    await page.getByRole('button', { name: `Выбрать: Консультация, ${description}, ${minutes} минут`, exact: true }).waitFor()
  }
  assert.deepEqual((await cards.allInnerTexts()).map(text => text.split(/\n+/)), [
    ['Консультация', 'Подготовка к собеседованию', '60 минут', 'Выбрать'],
    ['Консультация', 'Разбор резюме', '30 минут', 'Выбрать'],
  ])
  const db = new DatabaseSync(dbPath)
  try {
    db.prepare(`UPDATE meeting_types SET title = 'Новая  встреча', title_key = 'новая  встреча',
      description = ?, description_key = ? WHERE id = ?`)
      .run('Новое описание', 'новое описание', 'z')
  } finally {
    db.close()
  }
  await page.reload()
  await cards.nth(1).getByText('Новое описание', { exact: true }).waitFor()
  assert.equal(await cards.nth(1).getByRole('heading').innerText(), 'Новая  встреча')
  assert.equal(await page.getByText('Разбор резюме', { exact: true }).count(), 0)
})
