// A press that lasts while an answer comes is a press, and the answer is drawn right after it.
// Break of each: leave `await lifted()` out of source.js.

import type { Locator, Page } from '@playwright/test'
import { type Company, drawNothing, expect, rest, test } from './open.js'
import { writing } from './talk.js'

test.beforeEach(({}, info) => test.skip(info.project.name === 'android', 'its finger has no down and up of its own here'))

/** One more thing waits for him, above all others. */
function another(company: Company) {
  const waits = company.answers['page.waits']!
  company.answers['page.waits'] = { ...waits, items: [{ ...structuredClone(waits.items[0]!), n: 77, what: 'Open on Mondays too?' }, ...waits.items] }
  company.move('waits')
}

/** Presses there and holds it until the page is told of a change that came meanwhile. */
async function holds(company: Company, page: Page, what: Locator) {
  await what.hover()
  await page.mouse.down()
  const told = page.waitForResponse(/page\.follow/)
  another(company)
  await told
  // Nothing tells that the page draws nothing.
  await page.waitForTimeout(300)
}

const needs = (page: Page) => page.locator('#needs')

test('the red number', async ({ company, page }) => {
  await company.open()
  await expect(needs(page)).toHaveText('5')
  await holds(company, page, needs(page))
  await expect(needs(page)).toHaveText('5')
  await page.mouse.up()
  await expect(page.locator('#card')).toBeVisible()
  await expect(needs(page)).toHaveText('6')
})

for (const [name, what, sent] of [
  ['yes', 'Offer delivery', { send: 'ask', word: { says: 'answer', item: 1, text: 'yes' } }],
  ['Merge', 'Merge the calendar', { send: 'press', item: 2 }],
] as const)
  test(`"${name}" on a line of what waits`, async ({ company, page }) => {
    await company.open('/#waits')
    await rest(page)
    await holds(company, page, page.locator('#waits .waits-line').filter({ hasText: what }).locator('.quick').getByRole('button', { name }))
    await page.mouse.up()
    await expect.poll(() => company.sent).toMatchObject([sent])
    await expect(page.locator('#waits')).toContainText('Open on Mondays too?')
  })

test('"Merge" on the card', async ({ company, page }) => {
  await company.open('/#task/T-0001/needs')
  await rest(page)
  await holds(company, page, page.locator('#card .ask', { hasText: 'Merge the calendar' }).locator('.press'))
  await page.mouse.up()
  await expect.poll(() => company.sent).toMatchObject([{ send: 'press', item: 2 }])
})

test('"Send" in the chat', async ({ company, page }) => {
  const { text, send } = await writing(company, page)
  await text.fill('It works.')
  await holds(company, page, send)
  await page.mouse.up()
  await expect.poll(() => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))).toMatchObject([{ text: 'It works.' }])
})

// Breaks: leave `blur` out of `ENDS` in finger.js, or `contextmenu`.
for (const taken of ['blur', 'contextmenu', 'pointercancel'])
  test(`a press that ends with ${taken} holds nothing back`, async ({ company, page }) => {
    await company.open()
    await holds(company, page, needs(page))
    await expect(needs(page)).toHaveText('5')
    await page.evaluate((type) => dispatchEvent(new Event(type)), taken)
    await expect(needs(page)).toHaveText('6')
  })

test.describe('in the space', () => {
  test.use({ deep: true })

  test('the number at the sun', async ({ company, page }) => {
    await page.addInitScript(drawNothing)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    const sun = page.locator('.space-sun:not(.space-unseen)')
    await expect(sun).toHaveText('5')
    await holds(company, page, sun)
    await page.mouse.up()
    await expect(page).toHaveURL(/#waits$/)
  })
})

test.describe('in the space', () => {
  test.use({ deep: true })

  // Break: put the number in anew with `replaceChildren` in above.js.
  test('a press on the number at the sun counts where it changes before he lets go', async ({ company, page }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    const sun = page.locator('.space-sun:not(.space-unseen)')
    await expect(sun).toBeVisible({ timeout: 30_000 })
    await holds(company, page, sun)
    await page.mouse.up()
    await expect(page.locator('#card')).toBeVisible()
    expect(page.url()).toContain('#task/')
  })
})
