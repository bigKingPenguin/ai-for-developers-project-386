import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { seedCatalog } from './catalogFixture.ts'
import { startServer } from './testServer.ts'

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
  assert.deepEqual((await cards.allInnerTexts()).map(text => text.split(/\n+/)), [
    ['Консультация', 'Подготовка к собеседованию', '60 минут'],
    ['Консультация', 'Разбор резюме', '30 минут'],
  ])
  const db = new DatabaseSync(dbPath)
  try {
    db.prepare('UPDATE meeting_types SET description = ?, description_key = ? WHERE id = ?')
      .run('Новое описание', 'новое описание', 'first')
  } finally {
    db.close()
  }
  await page.reload()
  await cards.nth(1).getByText('Новое описание', { exact: true }).waitFor()
  assert.equal(await page.getByText('Разбор резюме', { exact: true }).count(), 0)
})
