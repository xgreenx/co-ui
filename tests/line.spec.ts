// A phone in a train: the line goes in the middle of something and comes back after 5 seconds or after 5 minutes.
// The page says so in one sentence, keeps what stood there, sends once, and reads anew by itself.
// Held elsewhere already: a read that hangs or gets no answer (reads.spec.ts), the sign of no connection while the
// page follows (reads.spec.ts), a word or a line without an answer that goes again as the same one (say.spec.ts,
// talk.write.spec.ts).

import type { Page } from '@playwright/test'
import { type Company, expect, test } from './open.js'
import { about, writing } from './talk.js'

const lost = (page: Page) => page.locator('#lost')
const dialog = (page: Page) => page.locator('dialog.say')

/** Opens a card with its chat, and waits a moment after it is drawn for what sends and for the forms' files. */
async function stands(company: Company, page: Page) {
  const loaded = new Set<string>()
  page.on('requestfinished', (request) => loaded.add(new URL(request.url()).pathname))
  const opened = await writing(company, page)
  await page.clock.runFor(1)
  // A page that doesn't load them goes on all the same: what he sees then is what the test asserts.
  const both = () => ['/say/sending.js', '/say/fields.js'].every((file) => loaded.has(file))
  await expect.poll(both, { timeout: 3_000 }).toBe(true).catch(() => {})
  return opened
}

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
      const { talk } = await stands(company, page)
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

    // Break: leave out `setTimeout(says.ready)` in main.js, and his first word finds nothing to send it.
    test('a line typed while there is none goes out once, when he sends it again', async ({ company, page }) => {
      await page.clock.install()
      const { talk, text, send } = await stands(company, page)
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
      const { talk } = await stands(company, page)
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

    // Break: leave out `setTimeout(says.ready)` in main.js, and the form waits for files that can't come.
    test('a form opened while there is none opens, and its word goes out once when he sends it again', async ({ company, page }) => {
      await page.clock.install()
      await stands(company, page)
      const back = await cut(page)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog.card')).toBeHidden()
      await company.unfold()
      await page.getByRole('button', { name: 'New task' }).click()
      const text = dialog(page).getByRole('textbox')
      await text.fill('Seeds on the train')
      await dialog(page).getByRole('button', { name: 'Send', exact: true }).click()
      await expect(dialog(page)).toContainText('Nothing went out.')
      await expect(text).toHaveValue('Seeds on the train')
      await page.clock.runFor(ms)
      back()
      await dialog(page).getByRole('button', { name: 'Send', exact: true }).click()
      await expect(dialog(page).locator('.goes')).toBeVisible()
      expect(company.sent.filter((sent) => sent.send === 'word')).toHaveLength(1)
    })
  })
}

// Break: drop `made = undefined` in say.js's `fetched`, and the form stays "did not load" for the whole visit.
test('the forms that failed to load as the card was drawn load at the next press', async ({ company, page }) => {
  // The clock holds the loads that follow the card's drawing until the two files fail; a route set after the page's own
  // is asked first.
  await page.clock.install()
  await writing(company, page)
  let down = true
  const failed = new Set<string>()
  await page.route((url) => /\/say\/(fields|sending)\.js$/.test(url.pathname), (route) => {
    if (!down) return route.fallback()
    failed.add(new URL(route.request().url()).pathname)
    return route.abort('internetdisconnected')
  })
  await page.clock.runFor(1)
  await expect.poll(() => failed.size).toBe(2)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.card')).toBeHidden()
  down = false
  await company.unfold()
  await page.getByRole('button', { name: 'New task' }).click()
  await expect(dialog(page).getByRole('textbox')).toBeVisible()
})
