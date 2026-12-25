// Reads that get no answer, or a late one: each ends, says so, and goes out again by itself.

import type { Page } from '@playwright/test'
import { expect, test } from './open.js'

const garden = /^Garden shop/
const lost = (page: Page) => page.locator('#lost')
const never = new Promise<void>(() => {})

/** Has a read that hangs end after a second; the longer waits stay as they are. */
const hurry = (page: Page) =>
  page.addInitScript(() => {
    const within = AbortSignal.timeout.bind(AbortSignal)
    AbortSignal.timeout = (ms) => within(ms === 15_000 ? 1_000 : ms)
  })

// Break: give a read no end, and the page says "Reading the tasks…" for good; or let it not ask again, and it stays without them.
test('a read that hangs ends, says so, and is made again by itself', async ({ company, page }) => {
  await hurry(page)
  company.held['page.tasks'] = never
  await company.open()
  await expect(page.locator('#priorities')).toContainText('The tasks can’t be read right now.')
  await expect(page.locator('#needs')).not.toBeEmpty()
  delete company.held['page.tasks']
  await expect(page.getByRole('button', { name: garden })).toBeVisible({ timeout: 10_000 })
  await expect(lost(page)).toBeEmpty()
})

// Break: await all parts together, and what waits stays as it was until the tasks end; or wait for the names, and nothing is drawn.
test('a read that hangs holds no other back', async ({ company, page }) => {
  company.held['page.look'] = never
  company.held['page.members'] = never
  await company.open()
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
  const waits = company.answers['page.waits']
  if (!waits) throw new Error('nothing waits')
  waits.items = []
  waits.blockers = []
  waits.hidden = 0
  company.move('waits')
  await expect(page.locator('#needs')).toBeHidden()
})

// Break: put an empty answer in place of what was read, and the tasks go away with one that failed.
test('what was read stays without an answer, and the page says so', async ({ company, page }) => {
  await company.open()
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
  const tasks = company.answers['page.tasks']
  delete company.answers['page.tasks']
  company.move('prs')
  await expect(lost(page)).toHaveText('The tasks can’t be updated right now. You see the last state.', { timeout: 15_000 })
  await expect(lost(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
  company.answers['page.tasks'] = tasks
  await expect(lost(page)).toBeEmpty({ timeout: 10_000 })
})

// Break: begin a read anew at each change, and one that hangs never ends while the company works on.
test('a change does not begin a read on its way anew, and is read after it', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  company.reads()
  const late = Promise.withResolvers<void>()
  company.held['page.members'] = late.promise
  const asked: string[] = []
  const members = () => (asked.push(...company.reads()), asked.filter((name) => name === 'page.members').length)
  company.move('staff')
  await expect.poll(members).toBe(1)
  for (const waits of [1, 2]) {
    company.move('staff', 'waits')
    await expect.poll(() => (members(), asked.filter((name) => name === 'page.waits').length)).toBe(waits)
  }
  expect(members()).toBe(1)
  late.resolve()
  await expect.poll(members).toBe(2)
})

// Break: tell of each read that failed, whatever stands open, and a view that was left still speaks.
test('a view that was left says nothing of its read', async ({ company, page }) => {
  await company.open('/#notes')
  await expect(page.locator('#notes li').first()).toBeVisible()
  delete company.answers['page.notes']
  company.move('store')
  await expect(lost(page)).toContainText('The notes')
  await page.evaluate(() => { location.hash = '#' })
  await expect(lost(page)).toBeEmpty()
})

// Break: give the card's reads no end, and it says "Reading the history…" for good.
test('the history on a card ends its read and makes it again', async ({ company, page }) => {
  await hurry(page)
  company.held['page.history'] = never
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await expect(card).toContainText('The history can’t be read right now.')
  delete company.held['page.history']
  await expect(card).not.toContainText('The history can’t be read right now.', { timeout: 10_000 })
  await expect(card.locator('.past li').first()).toBeVisible()
})

// Break: keep the marks of a read that the hidden page broke off, and the change is not read when the page is back.
test('a read that a hidden page broke off is made when it is back', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  const hide = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  company.held['page.waits'] = never
  company.reads()
  company.move('waits')
  await expect.poll(() => company.reads()).toContain('page.waits')
  await hide(true)
  delete company.held['page.waits']
  await hide(false)
  await expect.poll(() => company.reads()).toContain('page.waits')
})

// Break: leave the words out, and a phone shows an old page as if it were new.
test('the page says when it has no connection', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  await page.route('**/answers/page.follow*', (route) => route.abort())
  company.move('staff')
  await expect(lost(page)).toHaveText('No connection. Trying again.')
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
  await page.unroute('**/answers/page.follow*')
  await expect(lost(page)).toBeEmpty({ timeout: 10_000 })
})

// The reading by itself, on a page without its script. Break: leave `old = began` out of `answered` in reading.js, and
// what stood before the press is drawn once more.
test('a read that began before a press was answered is made again, not drawn', async ({ company, page }) => {
  company.missing = { file: 'main.js', told: true }
  await company.open()
  const waits = company.answers['page.waits']
  if (!waits) throw new Error('nothing waits')
  waits.hidden = 1
  const late = Promise.withResolvers<void>()
  company.held['page.waits'] = late.promise
  const reading = await page.evaluateHandle(async () => {
    const { reader } = await import('/reading.js' as string) as typeof import('../page/reading.js')
    const drawn: (number | undefined)[] = []
    const it = reader({
      draw: () => drawn.push(it.parts().waits?.hidden),
      tell() {},
      done() {},
      view: () => 'shape',
      shape: () => ({ update() {}, close() {} }),
      card: () => undefined,
    })
    it.visible()
    return { it, drawn }
  })
  await expect.poll(() => company.reads()).toContain('page.waits')
  waits.hidden = 2
  await reading.evaluate(({ it }) => it.answered(Promise.resolve()))
  delete company.held['page.waits']
  late.resolve()
  const drawn = () => reading.evaluate(({ drawn }) => [...new Set(drawn)].filter((hidden) => hidden !== undefined))
  await expect.poll(drawn).toContain(2)
  expect(await drawn()).toEqual([2])
})

// Breaks: send no tag, and what did not change comes whole again; take a 304 for a failed read, and the page says it can't read.
test('what did not change does not come again, and what did is drawn', async ({ company, page }) => {
  await company.open()
  const task = page.getByRole('button', { name: garden })
  await expect(task).toBeVisible()
  const again = () => page.waitForResponse((response) => response.url().endsWith('/answers/page.waits'))

  const same = again()
  company.move('waits')
  expect((await same).status()).toBe(304)
  await expect(page.locator('#needs')).not.toBeEmpty()
  await expect(lost(page)).toBeEmpty()

  const waits = company.answers['page.waits']
  if (!waits) throw new Error('nothing waits')
  waits.items = []
  waits.blockers = []
  waits.hidden = 0
  const other = again()
  company.move('waits')
  expect((await other).status()).toBe(200)
  await expect(page.locator('#needs')).toBeHidden()
})
