// Nothing but his own hand moves what he reads, nor takes the keyboard from it. Safari before 27 keeps no place by
// itself, so the browser's own way to do so is off here.

import type { Page } from '@playwright/test'
import { type Company, expect as soon, rest, test } from './open.js'

const expect = soon.configure({ timeout: 10_000 })
const WORDS = 'The calendar of the shop shows each day that an order may be driven, and a day that is closed stands grey in it until somebody opens it for a season. '

test.beforeEach(({ company }) => {
  test.slow()
  company.styled = (css) => `${css}\n* { overflow-anchor: none !important; }`
  const waits = company.answers['page.waits']!
  const [one] = waits.items
  waits.items = Array.from({ length: 40 }, (_, i) => ({
    ...structuredClone(one!), n: i + 1, mark: `m${i}`, what: `Question ${i + 1}: ${WORDS.slice(0, 60 + (i * 37) % 90)}`,
    details: { ...structuredClone(one!.details!), why: WORDS.repeat(1 + (i % 4)) },
  }))
})

/** Where he reads: the address, and each thing there. */
const PLACES = {
  'the list': { path: '/#waits', item: '#waits .waits-line' },
  'the list, one open': { path: '/#waits/1', item: '#waits .waits-line' },
  "the card's page": { path: '/#task/T-0001', item: '#card .page .asks > .ask' },
}

/** What happens while he reads. */
const HAPPENS: Record<string, (company: Company, page: Page) => unknown> = {
  'the same answer comes': (company) => company.move('waits'),
  'the first leaves': (company) => {
    company.answers['page.waits']!.items.shift()
    company.move('waits')
  },
  'all that he sees above it leave': (company) => {
    company.answers['page.waits']!.items.splice(5, 16)
    company.move('waits')
  },
  'the first grows': (company) => {
    const [first] = company.answers['page.waits']!.items
    first!.what += WORDS.repeat(5)
    first!.details!.why += WORDS.repeat(9)
    company.move('waits')
  },
  'what may be shown changes': (company) => company.move('unnamed'),
  'the server starts anew': (company) => company.starts(),
  'one read gets no answer': (company) => {
    delete company.answers['page.waits']
    company.move('waits')
  },
}

const top = (page: Page, item: string, words: string) => page.locator(item).filter({ hasText: words }).evaluate((one) => one.getBoundingClientRect().top)

// Breaks: make the change in `steady` alone, or let `lines` take the first two of `seen`; scroll in `update` of waits.js or in
// `stay` of card.js; leave `minHeight` out of views.js.
for (const [where, { path, item }] of Object.entries(PLACES))
  for (const [what, happens] of Object.entries(HAPPENS)) {
    test(`${where} stands still as ${what}`, async ({ company, page }) => {
      await company.open(path)
      if (where === "the card's page") await page.locator('#card .needs').getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
      await expect(page.locator(item).nth(38)).toBeAttached()
      await rest(page)
      const one = page.locator(item).filter({ hasText: 'Question 22:' })
      await one.evaluate((it) => it.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(500)
      const was = await top(page, item, 'Question 22:')
      company.reads()
      await happens(company, page)
      await expect.poll(() => company.reads()).toContain('page.waits')
      const moved = async () => Math.abs((await top(page, item, 'Question 22:')) - was)
      await expect.poll(moved).toBeLessThan(2)
      await page.waitForTimeout(800)
      expect(await moved()).toBeLessThan(2)
    })
  }

// Break: let the browser open it by itself.
test('a question that he opens stays under his hand as the one above it folds', async ({ company, page }) => {
  await company.open('/#waits/3')
  const line = (n: number) => page.locator('#waits .waits-line').filter({ hasText: `Question ${n}:` })
  await expect(line(3).locator('details').first()).toHaveAttribute('open')
  const title = line(5).locator('summary').first()
  await title.evaluate((it) => it.scrollIntoView({ block: 'center' }))
  await rest(page)
  const was = (await title.boundingBox())!.y
  await title.click()
  await expect(line(5).locator('details').first()).toHaveAttribute('open')
  await expect(line(3).locator('details').first()).not.toHaveAttribute('open')
  expect(Math.abs((await title.boundingBox())!.y - was)).toBeLessThan(2)
  await title.press('Enter')
  await expect(line(5).locator('details').first()).not.toHaveAttribute('open')
})

// Break: clear the height of the open view alone in views.js.
test('a list that he leaves while all is read anew keeps no height of its own', async ({ company, page }) => {
  await company.open('/#waits')
  await expect(page.locator('#waits .waits-line').nth(38)).toBeAttached()
  await rest(page)
  await page.evaluate(() => {
    const list = document.querySelector<HTMLElement>('#waits')!
    const sees = new MutationObserver(() => {
      if (!list.style.minHeight) return
      sees.disconnect()
      location.hash = '#missed'
    })
    sees.observe(list, { attributes: true, attributeFilter: ['style'] })
  })
  company.move('unnamed')
  await expect(page).toHaveURL(/#missed$/)
  await expect(page.locator('#waits .waits-line').nth(38)).toBeAttached()
  await expect(page.locator('#waits')).toHaveCSS('min-height', /^(0px|auto)$/)
})

// Break: focus the way back in `open` of card.js each time.
test('a card that is built anew takes the keyboard only where it had it', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  await page.locator('#card .needs').getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
  const has = () => page.evaluate(() => document.activeElement?.closest('#card .page') !== null)
  const anew = async () => {
    const old = await page.locator('#card .page').elementHandle()
    company.move('unnamed')
    await expect.poll(() => old!.evaluate((it) => it.isConnected)).toBe(false)
    await expect(page.locator('#card .page .asks > .ask').nth(38)).toBeAttached()
    await rest(page)
  }
  await expect.poll(has).toBe(true)
  await anew()
  expect(await has()).toBe(true)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await anew()
  expect(await has()).toBe(false)
})
