import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test } from 'vitest'
import { seedCatalog } from './catalogFixture'
import { startServer } from './testServer'

test('новый календарь возвращает пустой каталог в JSON', async ({ onTestFinished }) => {
  const server = await startServer()
  onTestFinished(server.close)
  const response = await fetch(`${server.address}/api/meeting-types`)
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toBe('application/json')
  expect(await response.json()).toEqual([])
})

test('после перезапуска каталог сохраняет все типы, порядок по времени и ID', async ({ onTestFinished }) => {
  const dir = await mkdtemp(join(tmpdir(), 'catalog-http-'))
  onTestFinished(() => rm(dir, { recursive: true, force: true }))
  const dbPath = join(dir, 'calendar.sqlite')
  const initial = await startServer(dbPath)
  try {
    seedCatalog(dbPath)
  } finally {
    await initial.close()
  }
  const db = new DatabaseSync(dbPath)
  try {
    db.exec(`INSERT INTO meeting_types
      (id, title, description, duration_minutes, title_key, description_key, created_at)
      VALUES ('third', 'Введение', 'Первая встреча', 15, 'введение', 'первая встреча', 20)`)
  } finally {
    db.close()
  }
  const server = await startServer(dbPath)
  onTestFinished(server.close)
  const response = await fetch(`${server.address}/api/meeting-types`)
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toBe('application/json')
  expect(await response.json()).toEqual([
    { id: 'third', title: 'Введение', description: 'Первая встреча', durationMinutes: 15 },
    { id: 'second', title: 'Консультация', description: 'Подготовка к собеседованию', durationMinutes: 60 },
    { id: 'first', title: 'Консультация', description: 'Разбор резюме', durationMinutes: 30 },
  ])
})
