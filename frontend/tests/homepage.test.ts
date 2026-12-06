// @vitest-environment happy-dom
import { createApp } from 'vue'
import { afterEach, expect, test } from 'vitest'
import App from '../src/App.vue'

let app: ReturnType<typeof createApp>

function openPage(path: string) {
  history.replaceState(null, '', path)
  document.body.innerHTML = '<div id="app"></div>'
  app = createApp(App)
  app.mount('#app')
}

afterEach(() => app.unmount())

test('с главной можно перейти в каталог типов встреч и в управление встречами', () => {
  openPage('/')
  expect(document.title).toBe('By Appointment Only')
  expect([...document.querySelectorAll('main h2')].map(heading => heading.textContent)).toEqual([
    'Запись на встречу',
    'Управление встречами',
  ])
  expect(document.querySelector('main')?.textContent).toContain('У важных людей нет свободного времени. У них есть слоты.')
  const links = [...document.querySelectorAll('main a')]
  expect(links.map(link => [link.textContent.trim(), link.getAttribute('href')])).toEqual([
    ['Записаться', '/book'],
    ['Управление', '/manage'],
  ])
})

test.each([
  ['/book', 'Каталог типов встреч', 'Выбор типа встречи и запись на встречу пока недоступны.'],
  ['/b%6Fok', 'Каталог типов встреч', 'Выбор типа встречи и запись на встречу пока недоступны.'],
  ['/manage', 'Управление встречами', 'Создание типов встреч и просмотр предстоящих записей пока недоступны.'],
])('по адресу %s доступны сообщение раздела и возврат на главную', (path, title, message) => {
  openPage(path)
  expect(document.title).toBe(`${title} — By Appointment Only`)
  expect(document.querySelector('h1')?.textContent).toBe(title)
  expect(document.querySelector('main')?.textContent).toContain(message)
  const back = document.querySelector('main a')
  expect(back?.textContent.trim()).toBe('На главную')
  expect(back?.getAttribute('href')).toBe('/')
})
