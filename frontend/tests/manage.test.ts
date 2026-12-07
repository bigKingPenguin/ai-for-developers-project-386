// @vitest-environment happy-dom
import { createApp, nextTick } from 'vue'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../src/App.vue'
import examples from '../../contract/examples/meeting-type-text.json'

const { list, create, upcoming } = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), upcoming: vi.fn() }))
vi.mock('../src/api/generated', () => ({ listMeetingTypes: list, createMeetingType: create, listUpcomingAppointments: upcoming }))
let app: ReturnType<typeof createApp>
const text = () => document.querySelector('main')!.textContent
const button = (label: string) => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === label)!
const input = (field: string) => document.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`dialog [name="${field}"]`)!
const success = (data: unknown, status = 200) => ({ response: Response.json(data, { status }), data })
const item = { id: 'opaque', title: 'Встреча', description: 'Первый разговор', durationMinutes: 30 }
const appointment = {
  id: 'first', meetingType: item, date: '2026-12-15', start: '10:30', end: '11:00',
  guestName: 'Анна', guestEmail: 'anna@example.org', isCurrent: true,
}

function openManage() {
  history.replaceState(null, '', '/manage')
  document.body.innerHTML = '<div id="app"></div>'
  app = createApp(App)
  app.mount('#app')
}

async function openForm() {
  button('Создать тип').click()
  await nextTick()
  expect(document.querySelector('dialog[open]')).not.toBeNull()
}

function enter(field: string, value: string) {
  const control = input(field)
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
}

function submit() {
  document.querySelector('dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }))
}

afterEach(() => {
  app.unmount()
  vi.resetAllMocks()
})

async function openUpcoming() {
  list.mockResolvedValue(success([]))
  openManage()
  await vi.waitFor(() => expect(text()).toContain('Вы ещё не создали ни одного типа встречи'))
  expect(upcoming).not.toHaveBeenCalled()
  button('Предстоящие встречи').click()
  await nextTick()
}

test('при открытии предстоящих встреч загрузка сменяется пустым списком', async () => {
  let resolve!: (value: unknown) => void
  upcoming.mockReturnValue(new Promise(done => { resolve = done }))
  await openUpcoming()
  expect(text()).toContain('Загружаем предстоящие встречи…')
  expect(text()).not.toContain('Предстоящих встреч нет')
  resolve(success([]))
  await vi.waitFor(() => expect(text()).toContain('Предстоящих встреч нет'))
  expect(list).toHaveBeenCalledTimes(1)
  expect(upcoming).toHaveBeenCalledTimes(1)
})

test.each([
  ['сбой сети', new Error()],
  ['HTML', { data: [], response: new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }) }],
  ['неожиданный статус', success([], 201)],
  ['нет массива', success({})],
  ['неполный тип', success([{ ...appointment, meetingType: { id: 'opaque' } }])],
  ['нет контакта', success([{ ...appointment, guestEmail: null }])],
  ['неверная дата', success([{ ...appointment, date: '2026-02-31' }])],
  ['неверный интервал', success([{ ...appointment, end: '09:00' }])],
  ['нет статуса встречи', success([{ ...appointment, isCurrent: undefined }])],
])('%s: ошибка предстоящих встреч, повтор только чтения, видны контакты и «Сейчас»', async (_, result) => {
  if (result instanceof Error) upcoming.mockRejectedValueOnce(result)
  else upcoming.mockResolvedValueOnce(result)
  upcoming.mockResolvedValueOnce(success([
    appointment, { ...appointment, id: 'second', start: '11:00', end: '11:30', isCurrent: false },
  ]))
  await openUpcoming()
  await vi.waitFor(() => expect(text()).toContain('Не удалось загрузить предстоящие встречи'))
  expect(text()).not.toContain('Предстоящих встреч нет')
  button('Попробовать снова').click()
  await vi.waitFor(() => expect(document.querySelectorAll('li')).toHaveLength(2))
  const [current, future] = document.querySelectorAll('li')
  for (const value of ['Сейчас', '2026-12-15', '10:30–11:00', item.title, item.description, appointment.guestName, appointment.guestEmail]) {
    expect(current.textContent).toContain(value)
  }
  expect(future.textContent).not.toContain('Сейчас')
  expect(list).toHaveBeenCalledTimes(1)
  expect(upcoming).toHaveBeenCalledTimes(2)
  expect(create).not.toHaveBeenCalled()
})

test('после создания владелец видит успех; при ошибке списка повторяет лишь GET', async () => {
  list.mockResolvedValueOnce(success([])).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(success([item]))
  let resolve!: (value: unknown) => void
  create.mockReturnValueOnce(new Promise(done => { resolve = done }))
  openManage()
  expect(text()).toContain('Загружаем типы встреч…')
  await vi.waitFor(() => expect(text()).toContain('Вы ещё не создали ни одного типа встречи'))
  await openForm()
  expect(input('title').value).toBe('')
  expect(input('description').value).toBe('')
  expect(input('durationMinutes').value).toBe('30')
  expect([...document.querySelectorAll('dialog option')].map(o => o.getAttribute('value'))).toEqual(['15', '30', '60'])
  enter('title', item.title)
  enter('description', item.description)
  submit()
  submit()
  await nextTick()
  expect(button('Сохраняем…').disabled).toBe(true)
  expect(create).toHaveBeenCalledTimes(1)
  resolve(success(item, 201))
  await vi.waitFor(() => expect(text()).toContain('Не удалось загрузить типы встреч'))
  expect(text()).toContain('Тип встречи создан')
  expect(document.querySelector('dialog[open]')).toBeNull()
  button('Попробовать снова').click()
  await vi.waitFor(() => expect(text()).toContain(item.description))
  expect(text()).toContain('30 минут')
  expect(button('Выбрать')).toBeUndefined()
  expect(create).toHaveBeenCalledTimes(1)
  expect(list).toHaveBeenCalledTimes(3)
  await openForm()
  expect([input('title').value, input('description').value, input('durationMinutes').value]).toEqual(['', '', '30'])
})

test.each(examples)('$name: форма и API используют общие примеры текста', async e => {
  list.mockResolvedValue(success([]))
  create.mockImplementation(({ body }) => success({ ...body, id: item.id }, 201))
  openManage()
  await openForm()
  enter('title', item.title)
  enter('description', item.description)
  const normalized = e.text.repeat(e.repeat ?? 1)
  const raw = (e.prefix ?? '') + normalized + (e.suffix ?? '')
  enter(e.field, raw)
  submit()
  await nextTick()
  if (e.error) {
    expect(create).not.toHaveBeenCalled()
    expect(input(e.field).value).toBe(raw)
    expect(input(e.field).getAttribute('aria-invalid')).toBe('true')
    const hint = document.getElementById(input(e.field).getAttribute('aria-describedby')!)!.textContent
    if (e.error === 'too_long') expect(hint).toContain(e.field === 'title' ? '100' : '500')
    if (e.error === 'must_be_single_line') expect(hint).toContain('одну строку')
    if (e.error === 'required') expect(hint).toContain('Заполните')
    enter(e.field, 'Исправлено')
    submit()
  } else {
    expect(create.mock.calls[0][0].body[e.field]).toBe(normalized)
  }
  await vi.waitFor(() => expect(text()).toContain('Тип встречи создан'))
  expect(create).toHaveBeenCalledTimes(1)
})

const refused = (status: number, error: unknown) => ({ response: Response.json(error, { status }), error })
const duplicate = 'Тип встречи с таким названием, описанием и длительностью уже существует'
const unavailable = 'Не удалось создать тип встречи. Попробуйте ещё раз'

test.each([
  ['полный дубликат', refused(409, { code: 'duplicate_meeting_type' }), duplicate],
  ['сбой сети', new Error(), unavailable],
  ['неожиданная пара', refused(500, { code: 'duplicate_meeting_type' }), unavailable],
  ['409 с запрещённым fields', refused(409, { code: 'duplicate_meeting_type', fields: null }), unavailable],
  ['пустой успех', success({}, 201), unavailable],
  ['ответ с другим названием', success({ ...item, title: 'Другой тип' }, 201), unavailable],
  ['ответ с другим описанием', success({ ...item, description: 'Другие сведения' }, 201), unavailable],
  ['ответ с другой длительностью', success({ ...item, durationMinutes: 60 }, 201), unavailable],
  ['неизвестное поле', refused(422, { code: 'validation_failed', fields: [{ field: 'end', code: 'required' }] }), unavailable],
  ['причина другого поля', refused(422, { code: 'validation_failed', fields: [{ field: 'description', code: 'unsupported_duration' }] }), unavailable],
])('%s: остаются ввод и сообщение формы, POST не повторяется', async (_, result, expected) => {
  list.mockResolvedValue(success([]))
  if (result instanceof Error) create.mockRejectedValue(result)
  else create.mockResolvedValue(result)
  openManage()
  await openForm()
  enter('title', item.title)
  enter('description', item.description)
  submit()
  await vi.waitFor(() => expect(text()).toContain(expected))
  expect(input('title').value).toBe(item.title)
  expect(input('description').value).toBe(item.description)
  expect(document.querySelector('dialog [aria-invalid=true]')).toBeNull()
  expect(create).toHaveBeenCalledTimes(1)
  expect(list).toHaveBeenCalledTimes(1)
})

test('422 от SDK показывает ошибку только у нужного поля и позволяет исправить ввод', async () => {
  list.mockResolvedValue(success([]))
  create.mockResolvedValueOnce(refused(422, { code: 'validation_failed', fields: [{ field: 'durationMinutes', code: 'unsupported_duration' }] }))
    .mockResolvedValueOnce(success({ ...item, durationMinutes: 60 }, 201))
  openManage()
  await openForm()
  enter('title', item.title)
  enter('description', item.description)
  submit()
  await vi.waitFor(() => expect(input('durationMinutes').getAttribute('aria-invalid')).toBe('true'))
  expect(document.querySelectorAll('dialog [aria-invalid=true]')).toHaveLength(1)
  expect(input('title').value).toBe(item.title)
  input('durationMinutes').value = '60'
  input('durationMinutes').dispatchEvent(new Event('change'))
  submit()
  await vi.waitFor(() => expect(text()).toContain('Тип встречи создан'))
  expect(create.mock.calls[1][0].body.durationMinutes).toBe(60)
})
