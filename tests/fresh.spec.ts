import type { Page } from '@playwright/test'
import { type Company, expect, test } from './open.js'

/** Longer than a hand rests before the page counts as left alone. */
const LEFT_ALONE = 21_000

/** Marks this load of the page; a new load has no mark. */
const mark = (page: Page) => page.evaluate(() => { document.documentElement.dataset.old = 'yes' })
const old = (page: Page) => page.locator('html[data-old]')

/** The page is left alone so many times as long as it waits for; no picture is drawn meanwhile. */
async function leaves(page: Page, times: number) {
  for (let time = 0; time < times; time++) await page.clock.fastForward(LEFT_ALONE)
}

/** The time runs until the page has loaded anew, and little further: the new load has its own limits. */
const loadsAnew = (page: Page) => expect.poll(async () => {
  await page.clock.fastForward(LEFT_ALONE / 4)
  return old(page).count()
}, { intervals: [50] }).toBe(0)

/** The server starts again with other files. */
function installs(company: Company) {
  company.sum = 'b'.repeat(64)
  company.move('store')
}

async function open(company: Company, page: Page, path: string) {
  await page.clock.install()
  await company.open(path)
  await expect(page.locator('#priorities .orbits select').first()).toBeAttached()
  await mark(page)
}

// Breaks: leave `changed()` out of `read` in source.js; leave `back()` out of main.js; leave the first sum out of the
// comparison, and the page loads again and again; in Safari, end at the first `scrollTo`.
test('a page left open loads the new one by itself, once, and stands where it stood', async ({ company, page }) => {
  await page.setViewportSize({ width: 393, height: 340 })
  await open(company, page, '/#priorities')
  await page.mouse.move(100, 200)
  await page.evaluate(() => scrollTo(0, 150))
  // Other news of the same page changes nothing.
  company.move('store')
  await leaves(page, 1)
  await expect(old(page)).toHaveCount(1)
  await page.mouse.move(120, 200)
  installs(company)
  await page.clock.fastForward(LEFT_ALONE / 2)
  await expect(old(page)).toHaveCount(1)
  await loadsAnew(page)
  await expect(page).toHaveURL(/#priorities$/)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(150)
  await mark(page)
  await leaves(page, 3)
  await expect(old(page)).toHaveCount(1)
})

// Breaks: leave the open dialog, the text in a field, or `busy` of send.js out of what holds a load back.
test('a card, a text that is being written and a press on its way hold the new page back', async ({ company, page }) => {
  await open(company, page, '/#priorities')
  await page.locator('#priorities .name').first().click()
  const card = page.locator('dialog.card')
  await expect(card).toBeVisible()
  installs(company)
  await leaves(page, 3)
  await expect(card).toBeVisible()
  await expect(old(page)).toHaveCount(1)
  // A text that was begun and left is no less lost.
  await page.evaluate(() => {
    const field = document.createElement('textarea')
    field.id = 'begun'
    document.body.append(field)
    field.value = 'yes, from July'
  })
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
  await leaves(page, 3)
  await expect(old(page)).toHaveCount(1)
  // So is a press on its way, in both its steps, and one that got no answer and can be sent again.
  const asked = Promise.withResolvers<{ ask: { sentence: string, mark: string } }>()
  const lost = Promise.withResolvers<undefined>()
  company.press = (sent) => (sent.send === 'ask' ? asked.promise : lost.promise)
  await page.locator('#priorities .orbits select').first().selectOption('Later')
  await expect.poll(() => company.sent.length).toBe(1)
  await page.evaluate(() => {
    document.getElementById('begun')!.remove()
    ;(document.activeElement as HTMLElement).blur()
  })
  await leaves(page, 2)
  await expect(old(page)).toHaveCount(1)
  asked.resolve({ ask: { sentence: 'To Later', mark: 'c4' } })
  await expect.poll(() => company.sent.length).toBe(2)
  await leaves(page, 2)
  await expect(old(page)).toHaveCount(1)
  lost.resolve(undefined)
  const again = page.getByRole('button', { name: 'Send it again' })
  await expect(again).toBeVisible()
  await leaves(page, 3)
  await expect(old(page)).toHaveCount(1)
  company.press = () => ({ said: { id: 'W-0001', sentence: 'To Later', undoable: true } })
  await again.click()
  await expect(page.locator('#priorities aside')).toContainText('Moved.')
  await loadsAnew(page)
})
