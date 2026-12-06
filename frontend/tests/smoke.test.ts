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

    for (const path of ['/unknown', '/manage/unknown', '/missing.svg']) {
      const response = await fetch(`${address}${path}`, { signal, redirect: 'error' })
      expect(response.status, path).toBe(404)
    }
  } finally {
    output.close()
    server.kill()
    await closed
  }
})
