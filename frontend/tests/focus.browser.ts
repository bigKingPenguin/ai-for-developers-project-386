import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

function luminance(pixel: number[]) {
  const [red, green, blue] = pixel.slice(0, 3).map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

test('Tab последовательно выделяет ссылки контрастной обводкой', async (context) => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  context.after(() => server.close())
  const browser = await chromium.launch({ channel: 'chrome' })
  context.after(() => browser.close())
  const page = await browser.newPage({ baseURL: server.resolvedUrls!.local[0] })

  for (const [path, labels] of [
    ['/', ['Записаться', 'Управление']],
    ['/book', ['На главную']],
    ['/manage', ['На главную']],
  ] as const) {
    await page.goto(path)
    for (const label of labels) {
      const link = page.getByRole('link', { name: label, exact: true })
      await link.waitFor()
      await page.keyboard.press('Tab')
      const focus = await link.evaluate(async (element) => {
        await Promise.all(element.getAnimations().map(animation => animation.finished))
        const style = getComputedStyle(element)
        // Обводка с отступом находится на фоне карточки или самой страницы.
        const card = element.closest('[data-slot="card"]')
        const canvas = document.createElement('canvas').getContext('2d')!
        canvas.fillStyle = getComputedStyle(document.body).backgroundColor
        canvas.fillRect(0, 0, 2, 1)
        if (card) {
          canvas.fillStyle = getComputedStyle(card).backgroundColor
          canvas.fillRect(0, 0, 2, 1)
        }
        canvas.fillStyle = style.outlineColor
        canvas.fillRect(1, 0, 1, 1)
        return {
          visible: element.matches(':focus-visible'),
          outline: [style.outlineStyle, style.outlineWidth, style.outlineOffset],
          background: [...canvas.getImageData(0, 0, 1, 1).data],
          stroke: [...canvas.getImageData(1, 0, 1, 1).data],
        }
      })
      assert.ok(focus.visible, `${path}: ${label}`)
      assert.deepEqual(focus.outline, ['solid', '2px', '2px'])
      const background = luminance(focus.background)
      const stroke = luminance(focus.stroke)
      const contrast = (Math.max(background, stroke) + 0.05) / (Math.min(background, stroke) + 0.05)
      assert.ok(contrast >= 3, `${path}: контраст обводки «${label}» ${contrast.toFixed(2)}:1`)
    }
  }
})
