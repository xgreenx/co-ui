// The space under a thumb, on a phone: an eye held in place of V, "The whole" in place of Z, the red number in place of Tab.

import type { Page } from '@playwright/test'
import { type Company, drawNothing, expect as soon, test } from './open.js'

test.use({ deep: true, deviceScaleFactor: 1 })
test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, 'a mouse has the keys')
  test.slow()
})
const expect = soon.configure({ timeout: 30_000 })

const named = (page: Page) => page.locator('.space-title[data-task]:not(.space-unseen)')

/** Puts one finger on a button and answers what lifts it. */
async function hold(page: Page, name: string) {
  const { x, y, width, height } = (await page.getByRole('button', { name, exact: true }).boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
  return () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** Opens the space with nothing drawn; the planets stand still, so a name keeps its place. */
async function enter(page: Page, company: Company) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // The page keeps to its lists where a finger points.
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (query) => real(query === '(pointer: coarse)' ? 'not all' : query)
  })
  await company.open()
  await page.evaluate(drawNothing)
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect(page.locator('.space-thumb')).toBeVisible()
}

// Break: leave the window's edge out of what `write` covers in space.js: names reach past the right edge.
test('a held eye names the planets in sight, cuts none at the edge and counts the others', async ({ company, page }) => {
  const { tasks } = company.answers['page.tasks']!
  const few = tasks.length
  while (tasks.length < 39) tasks.push({ ...structuredClone(tasks[tasks.length % few]!), id: `T-1${tasks.length}` })
  await enter(page, company)
  await expect(named(page)).toHaveCount(0)
  const lift = await hold(page, 'Names, while held')
  await expect.poll(() => named(page).count()).toBeGreaterThan(few)
  const { width } = page.viewportSize()!
  const cards = await named(page).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().right))
  expect(Math.max(...cards)).toBeLessThanOrEqual(width)
  await expect(page.locator('.space-thumb b')).toHaveText(`+${39 - cards.length}`)
  await lift()
  await expect(named(page)).toHaveCount(0)
  await expect(page.locator('.space-thumb b')).toBeEmpty()
})

// Breaks: leave `pressed.next()` out of space.js: the sun's number leads to the list. Leave out the listener on the
// numbers beside the space: the one in the corner opens a card.
test('the red numbers lead from one planet that waits to the next, and "The whole" leads back', async ({ company, page }) => {
  await enter(page, company)
  await page.locator('.space-sun').tap()
  await expect(named(page)).toHaveCount(1)
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveCount(0)
  const first = await named(page).getAttribute('data-task')
  await page.locator('#needs').tap()
  await expect(page.locator(`.space-title[data-task="${first}"]:not(.space-unseen)`)).toHaveCount(0)
  await expect(named(page)).toHaveCount(1)
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'The whole', exact: true }).tap()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect(named(page)).toHaveCount(0)
})
