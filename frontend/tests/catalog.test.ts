// @vitest-environment happy-dom
import { createApp } from 'vue'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../src/App.vue'

const list = vi.hoisted(() => vi.fn())
vi.mock('../src/api/generated', () => ({ listMeetingTypes: list }))
let app: ReturnType<typeof createApp>

function openCatalog() {
  history.replaceState(null, '', '/book')
  document.body.innerHTML = '<div id="app"></div>'
  app = createApp(App)
  app.mount('#app')
}

const text = () => document.querySelector('main')!.textContent
const success = (data: unknown) => ({ response: Response.json(data), data })

afterEach(() => {
  app.unmount()
  list.mockReset()
})

test('гость отличает загрузку от пустого каталога', async () => {
  let resolve!: (value: unknown) => void
  const pending = new Promise(done => { resolve = done })
  list.mockReturnValueOnce(pending)
  openCatalog()
  expect(text()).toContain('Загружаем типы встреч…')
  expect(text()).not.toContain('Пока нет типов встреч')
  resolve(success([]))
  await vi.waitFor(() => expect(text()).toContain('Пока нет типов встреч'))
  expect(text()).not.toContain('Загружаем типы встреч…')
})

test.each([
  ['ошибка сервера', new Error('Сервис недоступен')],
  ['неожиданный статус', { response: Response.json([], { status: 201 }), data: [] }],
  ['HTML', { response: new Response('[]', { headers: { 'Content-Type': 'text/html' } }), data: [] }],
  ['нет массива', success({})],
  ['неполные данные', success([{ id: '', title: 'Встреча' }])],
  ['недопустимая длительность', success([{ id: 'one', title: 'Встреча', description: 'Вводная', durationMinutes: 45 }])],
])('%s: гость видит ошибку и повторяет только чтение', async (_, result) => {
  if (result instanceof Error) list.mockRejectedValueOnce(result)
  else list.mockResolvedValueOnce(result)
  list.mockResolvedValueOnce(success([
    { id: 'private-id', title: 'Консультация', description: 'Разбор резюме', durationMinutes: 30 },
  ]))
  openCatalog()
  await vi.waitFor(() => expect(text()).toContain('Не удалось загрузить типы встреч'))
  expect(text()).not.toContain('Пока нет типов встреч')
  const button = document.querySelector<HTMLButtonElement>('main button')!
  expect(button.textContent.trim()).toBe('Попробовать снова')
  button.click()
  await vi.waitFor(() => expect(text()).toContain('Разбор резюме'))
  expect(list).toHaveBeenCalledTimes(2)
  expect(text()).not.toContain('private-id')
  expect(text()).not.toContain('Попробовать снова')
})
