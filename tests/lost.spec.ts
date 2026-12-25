// A press that lasts while an answer comes is a press.

import type { Locator, Page } from '@playwright/test'
import { type Company, drawNothing, expect, test } from './open.js'

test.beforeEach(({}, info) => test.skip(info.project.name === 'android', 'its finger has no down and up of its own here'))

/** Presses there, lets one thing more come to wait for him meanwhile, and lets go. */
async function pressed(company: Company, page: Page, what: Locator) {
  await expect(what).toHaveText('5')
  const { x, y, width, height } = (await what.boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  const waits = company.answers['page.waits']!
  company.answers['page.waits'] = { ...waits, items: [...waits.items, { ...structuredClone(waits.items[0]!), n: 77 }] }
  company.move('waits')
  await expect(what).toHaveText('6')
  await page.mouse.up()
}

// Break: put the text in anew with `needs.textContent` in main.js.
test('a press on the red number counts where the number changes before he lets go', async ({ company, page }) => {
  await company.open()
  await pressed(company, page, page.locator('#needs'))
  await expect(page.locator('#card')).toBeVisible()
  expect(page.url()).toContain('#task/')
})

test.describe('in the space', () => {
  test.use({ deep: true })

  // Break: put the number in anew with `replaceChildren` in above.js.
  test('a press on the number at the sun counts where it changes before he lets go', async ({ company, page }) => {
    test.slow()
    await page.addInitScript(drawNothing)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    await expect(page.locator('.space-sun')).toBeVisible({ timeout: 30_000 })
    await pressed(company, page, page.locator('.space-sun'))
    await expect(page.locator('#card')).toBeVisible()
    expect(page.url()).toContain('#task/')
  })
})
