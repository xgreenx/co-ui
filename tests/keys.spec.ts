// The keys of the space while a plain button of the bars has the focus, as it has after the view was chosen there.

import { drawNothing, expect, test, turn } from './open.js'

test.beforeEach(() => test.slow())

const shown = '.space-title[data-task]:not(.space-unseen)'

/** Break: keep every key with a button of the bars, and V shows nothing until the space is clicked. */
test('a button of the bars gives V to the space and keeps Tab', async ({ company, page }) => {
  await company.open()
  await page.evaluate(drawNothing)
  await turn(page, '3D')
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  const button = await page.evaluate(() => document.activeElement?.matches('button, a[href]'))
  expect(button, 'the focus stays on the button that opened the view').toBe(true)
  await page.keyboard.down('v')
  await expect(page.locator(shown).first()).toBeVisible()
  await page.keyboard.up('v')
  await expect(page.locator(shown)).toHaveCount(0)
  const before = await page.evaluate(() => document.activeElement?.outerHTML)
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => document.activeElement?.outerHTML)).not.toBe(before)
})
