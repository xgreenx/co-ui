// A phone in a train: the line goes in the middle of something and comes back after 5 seconds or after 5 minutes.
// The page says so in one sentence, keeps what stood there, sends once, and reads anew by itself.
// Held elsewhere already: a read that hangs or gets no answer (reads.spec.ts), the sign of no connection while the
// page follows (reads.spec.ts), a word or a line without an answer that goes again as the same one (say.spec.ts,
// talk.write.spec.ts).

import type { Page } from '@playwright/test'
import { type Company, drawNothing, expect, test } from './open.js'
import { about, answering, writing } from './talk.js'

const lost = (page: Page) => page.locator('#lost')
const dialog = (page: Page) => page.locator('dialog.say')

/** Waits for what sends and for the forms, with their styles, once `opens` is through. */
async function stands<T>(page: Page, opens: () => Promise<T>) {
  const asked = new Set<string>()
  page.on('request', (request) => asked.add(new URL(request.url()).pathname))
  const opened = await opens()
  await page.clock.runFor(100)
  // The page has to ask for each by itself; a busy machine takes its time.
  const files = ['/say/sending.js', '/say/fields.js', '/say/field.css', '/ask.css']
  await expect.poll(() => files.filter((file) => !asked.has(file)), { timeout: 15_000 }).toEqual([])
  // A script is there once all that it imports is, and a style once it counts.
  await page.evaluate(async () => {
    await Promise.all(['/say/sending.js', '/say/fields.js'].map((script) => import(script)))
  })
  for (const file of ['/say/field.css', '/ask.css'])
    await expect.poll(() => page.evaluate((file) => [...document.styleSheets].some((one) => one.href?.endsWith(file) && one.media.mediaText === 'all'), file)).toBe(true)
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
      const { talk } = await stands(page, () => writing(company, page))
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
      const { talk, text, send } = await stands(page, () => writing(company, page))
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
      const { talk } = await stands(page, () => writing(company, page))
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

    test('a form opened while there is none opens, and its word goes out once when he sends it again', async ({ company, page }) => {
      await page.clock.install()
      await stands(page, () => writing(company, page))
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

// Break: drop `coming = undefined` in once.js, and the form stays "did not load" for the whole visit.
test('the forms that failed to load as the card was drawn load at the next press', async ({ company, page }) => {
  company.missing = { files: ['say/fields.js'], told: true }
  const failed = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/say/fields.js'))
  await writing(company, page)
  await failed
  company.missing = null
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.card')).toBeHidden()
  await company.unfold()
  await page.getByRole('button', { name: 'New task' }).click()
  await expect(dialog(page).getByRole('textbox')).toBeVisible()
})

/** Leaves the card, and the page of it that stands open. */
async function leaves(page: Page) {
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.card')).toBeHidden()
}

// Breaks, each red in its own case: leave `ready()` out of `enter` in main.js, out of `enlist`, or out of `tools`.
for (const [where, deep, opens] of [
  ['the bare space', true, async (company, page) => {
    await company.open()
    await expect(page.locator('.space-sky canvas')).toBeVisible()
  }],
  // The lists in the space's place bring the forms along; no other view does.
  ['another view without 3D', false, async (company, page) => {
    await company.open('/#disk')
    await expect(page.locator('#disk')).toBeVisible()
  }],
  ['a card before the space came', true, async (company, page) => {
    company.missing = { files: ['space/systems.js'], told: false }
    await writing(company, page)
  }],
] satisfies [string, boolean, (company: Company, page: Page) => Promise<void | unknown>][])
  test.describe(`a line that breaks over ${where}`, () => {
    test.use({ deep })

    test(`leaves "New task", whose word goes out once when the line is back: ${where}`, async ({ company, page }) => {
      answering(company)
      await page.addInitScript(drawNothing)
      await page.clock.install()
      await stands(page, () => opens(company, page))
      const back = await cut(page)
      if (await page.locator('dialog.card').isVisible()) await leaves(page)
      await company.unfold()
      await page.getByRole('button', { name: 'New task' }).click()
      await dialog(page).getByRole('textbox').fill('Seeds on the train')
      const send = dialog(page).getByRole('button', { name: 'Send', exact: true })
      await send.click()
      await expect(dialog(page)).toContainText('Nothing went out.')
      // In one step: the space behind would go through each frame of it.
      await page.clock.fastForward(5_000)
      back()
      await send.click()
      await expect(dialog(page).locator('.goes')).toBeVisible()
      expect(company.sent.filter((sent) => sent.send === 'word')).toHaveLength(1)
    })
  })
