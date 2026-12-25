// The keys of the space while a plain button of the bars has the focus, as Chromium leaves it after a click there.

import { drawNothing, expect as soon, test } from './open.js'

test.use({ deep: true })

test.beforeEach(() => test.slow())
const expect = soon.configure({ timeout: 30_000 })

const shown = '.space-title[data-task]:not(.space-unseen)'

/** Break: keep every key with a button of the bars, and V shows nothing until the space is clicked. */
test('a button of the bars gives V to the space and keeps Tab', async ({ company, page }) => {
  await company.open()
  await page.evaluate(drawNothing)
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  // Chromium leaves the focus on the button that was clicked; Safari leaves it nowhere.
  await page.getByRole('button', { name: 'View', exact: true }).focus()
  await page.keyboard.down('v')
  await expect(page.locator(shown).first()).toBeVisible()
  await page.keyboard.up('v')
  await expect(page.locator(shown)).toHaveCount(0)
  const before = await page.evaluate(() => document.activeElement?.outerHTML)
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => document.activeElement?.outerHTML)).not.toBe(before)
})

/** Breaks: let a V that goes up under Cmd stay down, or let one that is still held as he comes back name them again. */
test('V names the planets until it goes up, he presses Cmd or he leaves the window', async ({ company, page }) => {
  await company.open()
  await page.evaluate(drawNothing)
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  const named = page.locator(shown)
  await page.keyboard.down('v')
  await expect(named.first()).toBeVisible()
  // A Mac tells of no key that goes up while Cmd is down.
  await page.keyboard.press('Meta')
  await expect(named).toHaveCount(0)
  // Held on, the key only repeats.
  await page.keyboard.down('v')
  await expect(named).toHaveCount(0)
  await page.keyboard.up('v')
  await page.keyboard.down('v')
  await expect(named.first()).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(named).toHaveCount(0)
  await page.keyboard.down('v')
  await expect(named).toHaveCount(0)
  await page.keyboard.up('v')
})
