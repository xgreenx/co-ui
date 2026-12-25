// The keys of the space while a plain button of the bars has the focus, as Chromium leaves it after a click there.

import { drawNothing, expect, test, turn } from './open.js'

test.beforeEach(() => test.slow())

const shown = '.space-title[data-task]:not(.space-unseen)'

/** Break: keep every key with a button of the bars, and V shows nothing until the space is clicked. */
test('a button of the bars gives V to the space and keeps Tab', async ({ company, page }) => {
  await company.open()
  await page.evaluate(drawNothing)
  await turn(page, '3D')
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
