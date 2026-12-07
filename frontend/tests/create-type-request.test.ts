import { request } from 'node:http'
import { expect, test } from 'vitest'
import { startServer } from './testServer'

// Один клиент умеет как указывать точную длину, так и отправлять chunked без неё.
function post(url: string, raw: string, mediaType?: string, chunked = false) {
  const headers: Record<string, string> = {}
  if (mediaType) headers['Content-Type'] = mediaType
  if (!chunked) headers['Content-Length'] = String(Buffer.byteLength(raw))
  return new Promise<{ status: number | undefined, type: string | undefined, body: unknown }>((resolve, reject) => {
    const req = request(url, { method: 'POST', headers }, res => {
      res.setEncoding('utf8')
      let text = ''
      res.on('data', chunk => { text += chunk })
      res.on('error', reject)
      res.on('end', () => {
        try { resolve({ status: res.statusCode, type: res.headers['content-type'], body: JSON.parse(text) }) }
        catch (error) { reject(error) }
      })
    })
    req.on('error', reject)
    req.write(raw)
    req.end()
  })
}

const valid = { title: 'Встреча', description: 'Обсуждение', durationMinutes: 30 }
const json = 'application/json'
const fieldError = (field: string, code: string) => ({ code: 'validation_failed', fields: [{ field, code }] })

test('структура тела, тип содержимого и ошибки полей различаются на реальном HTTP-входе', async ({ onTestFinished }) => {
  const server = await startServer()
  onTestFinished(server.close)
  const url = `${server.address}/api/meeting-types`
  for (const raw of ['', 'null', '[]', '"текст"', '3', '{', `${JSON.stringify(valid)} {}`, JSON.stringify({ ...valid, id: 'my-id' })]) {
    expect(await post(url, raw, json), raw).toEqual({ status: 400, type: json, body: { code: 'invalid_request' } })
  }
  for (const media of [undefined, 'text/plain', 'application/jsonx']) {
    expect(await post(url, JSON.stringify(valid), media)).toEqual({ status: 415, type: json, body: { code: 'unsupported_media_type' } })
  }
  for (const field of ['title', 'description', 'durationMinutes'] as const) {
    const { [field]: omitted, ...missing } = valid
    expect(omitted).toBeDefined()
    expect(await post(url, JSON.stringify(missing), json)).toEqual({ status: 422, type: json, body: fieldError(field, 'required') })
    for (const value of [null, {}, false]) {
      expect(await post(url, JSON.stringify({ ...valid, [field]: value }), json)).toEqual({ status: 422, type: json, body: fieldError(field, 'invalid_type') })
    }
  }
  const empty = await post(url, '{}', json)
  expect(empty).toMatchObject({ status: 422, type: json, body: { code: 'validation_failed' } })
  const fields = (empty.body as { fields: { field: string, code: string }[] }).fields
  expect(fields.length).toBeGreaterThan(0)
  expect(new Set(fields.map(f => f.field)).size).toBe(fields.length)
  for (const f of fields) {
    expect(Object.keys(valid)).toContain(f.field)
    expect(f.code).toBe('required')
  }
  for (const [value, code] of [['30', 'invalid_type'], [30.5, 'invalid_type'], [45, 'unsupported_duration']] as const) {
    expect(await post(url, JSON.stringify({ ...valid, durationMinutes: value }), json)).toEqual({
      status: 422, type: json, body: fieldError('durationMinutes', code),
    })
  }
  // Это дробь в JSON, даже если преобразование во float64 округлило бы её до 30.
  expect(await post(url, JSON.stringify(valid).replace(':30}', ':30.00000000000000001}'), json)).toEqual({
    status: 422, type: json, body: fieldError('durationMinutes', 'invalid_type'),
  })
  expect(await (await fetch(url)).json()).toEqual([])
  for (const [encoded, minutes] of [['3e1', 30], ['60.00', 60]] as const) {
    const raw = JSON.stringify(valid).replace(':30}', `:${encoded}}`)
    expect(await post(url, raw, json)).toEqual({ status: 201, type: json, body: { ...valid, durationMinutes: minutes, id: expect.any(String) } })
  }
})

test.for([false, true])('предел фактических байтов проверяется до декодирования (chunked: %s)', async (chunked, { onTestFinished }) => {
  const server = await startServer()
  onTestFinished(server.close)
  const url = `${server.address}/api/meeting-types`
  const payload = JSON.stringify(valid)
  const exact = ' '.repeat(16384 - Buffer.byteLength(payload)) + payload
  const oversized = await post(url, exact + ' ', json, chunked)
  expect(oversized).toEqual({ status: 413, type: json, body: { code: 'request_body_too_large' } })
  expect(await (await fetch(url)).json()).toEqual([])
  const accepted = await post(url, exact, json, chunked)
  expect(accepted).toEqual({ status: 201, type: json, body: { ...valid, id: expect.any(String) } })
  expect(await (await fetch(url)).json()).toEqual([accepted.body])
})
