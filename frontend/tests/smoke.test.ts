import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

test('собранный сервер открывает публичные страницы и возвращает 404 для неизвестных адресов', async () => {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const server = spawn('./build/server', ['-addr', '127.0.0.1:0'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const closed = once(server, 'close')
  const output = createInterface({ input: server.stdout })
  const signal = AbortSignal.timeout(4000)

  try {
    const [line] = await Promise.race([
      once(output, 'line', { signal }),
      closed.then(([code]) => { throw new Error(`Сервер завершился: ${code}`) }),
    ])
    const address = /^Listening on (http:\/\/127\.0\.0\.1:\d+)$/.exec(line)?.[1]
    if (!address) throw new Error(`Неожиданный адрес сервера: ${line}`)

    for (const path of ['/', '/book', '/manage', '/b%6Fok']) {
      const response = await fetch(`${address}${path}`, { signal, redirect: 'error' })
      expect(response.status, path).toBe(200)
      expect(response.headers.get('content-type')).toContain('text/html')
      expect(await response.text()).toContain('<title>By Appointment Only</title>')
    }

    const index = await fetch(address, { signal })
    const asset = /<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/.exec(await index.text())?.[1]
    if (!asset) throw new Error('В HTML не найден скрипт сборки')
    const script = await fetch(`${address}${asset}`, { signal, redirect: 'error' })
    expect(script.status).toBe(200)
    expect(script.headers.get('content-type')).toContain('javascript')

    for (const path of ['/unknown', '/manage/unknown', '/missing.svg', '/assets', '/assets/', '/index']) {
      const response = await fetch(`${address}${path}`, { signal, redirect: 'error' })
      expect(response.status, path).toBe(404)
    }
  } finally {
    output.close()
    server.kill()
    await closed
  }
})
