// A phone in a train: the line goes in the middle of something and comes back after 5 seconds or after 5 minutes.
// The page says so in one sentence, keeps what stood there, sends once, and reads anew by itself.
// Held elsewhere already: a read that hangs or gets no answer (reads.spec.ts), the sign of no connection while the
// page follows (reads.spec.ts), a word or a line without an answer that goes again as the same one (say.spec.ts,
// talk.write.spec.ts).

import type { Page } from '@playwright/test'
import { expect, test } from './open.js'
import { about, writing } from './talk.js'

const lost = (page: Page) => page.locator('#lost')

/** Cuts the line: each request fails as on a phone without one, until the call it gives back. */
async function cut(page: Page) {
  let down = true
  await page.route(
    () => true,
    (route) => (down ? route.abort('internetdisconnected') : route.fallback()),
  )
  return () => void (down = false)
}

for (const [gap, ms] of [
  ['5 seconds', 5_000],
  ['5 minutes', 5 * 60_000],
] as const) {
  test.describe(`a line back after ${gap}`, () => {
    test('an open card stays as it was, says that it has no line, and is read anew by itself', async ({ company, page }) => {
      await page.clock.install()
      const { talk } = await writing(company, page)
      await expect(talk.locator('.log')).toContainText('Print the day')
      const back = await cut(page)
      company.move('store')
      await page.clock.runFor(ms)
      await expect(lost(page)).toHaveText('No connection. Trying again.')
      await expect(page.locator('dialog.card')).toBeVisible()
      await expect(talk.locator('.log')).toContainText('Print the day')
      back()
      await page.clock.runFor(10_000)
      await expect(lost(page)).toBeEmpty()
      await expect(page.locator('dialog.card')).toBeVisible()
    })

    test('a line typed while there is none goes out once, when he sends it again', async ({ company, page }) => {
      await page.clock.install()
      const { talk, text, send } = await writing(company, page)
      const back = await cut(page)
      await text.fill('A line on the train')
      await send.click()
      await expect(talk).toContainText('Nothing went out.')
      await expect(text).toHaveValue('A line on the train')
      await page.clock.runFor(ms)
      back()
      await send.click()
      await expect(text).toHaveValue('')
      expect(about(company)).toHaveLength(1)
    })

    test('a file picked while there is none says so, and arrives once when he tries again', async ({ company, page }) => {
      await page.clock.install()
      const { talk } = await writing(company, page)
      const back = await cut(page)
      const picker = page.waitForEvent('filechooser')
      await talk.getByRole('button', { name: 'Add files' }).click()
      await (await picker).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a line') })
      await expect(talk.locator('.field li')).toContainText('It did not arrive.')
      await page.clock.runFor(ms)
      back()
      await talk.locator('.field li').getByRole('button', { name: 'Try again' }).click()
      await expect(talk.locator('.field li')).toContainText('6 bytes')
      expect(company.files.size).toBe(1)
    })
  })
}
