// Reads that get no answer, or a late one: each ends, says so, and goes out again by itself.

import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Page } from '@playwright/test'
import { expect, hurry, test } from './open.js'

const garden = /^Garden shop/
const lost = (page: Page) => page.locator('#lost')
const never = new Promise<void>(() => {})
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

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
  company.held['page.switches'] = never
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
  await hurry(page)
  await company.open()
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
  const tasks = company.answers['page.tasks']
  delete company.answers['page.tasks']
  company.move('prs')
  await expect(lost(page)).toHaveText('The tasks can’t be updated right now. You see the last state.', { timeout: 15_000 })
  await expect(lost(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
  company.answers['page.tasks'] = tasks
  company.move('prs')
  await expect(lost(page)).toBeEmpty({ timeout: 10_000 })
})

// Break: begin a read anew at each change, and one that hangs never ends while the company works on.
test('a change does not begin a read on its way anew, and is read after it', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  company.reads()
  const late = Promise.withResolvers<void>()
  company.held['page.switches'] = late.promise
  const asked: string[] = []
  const switches = () => (asked.push(...company.reads()), asked.filter((name) => name === 'page.switches').length)
  company.move('quiet')
  await expect.poll(switches).toBe(1)
  for (const waits of [1, 2]) {
    company.answers['page.waits']!.hidden = 10 + waits
    company.move('quiet', 'waits')
    await expect.poll(() => (switches(), asked.filter((name) => name === 'page.waits').length)).toBe(waits)
  }
  expect(switches()).toBe(1)
  late.resolve()
  await expect.poll(switches).toBe(2)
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
  company.held['page.waits'] = never
  company.reads()
  company.answers['page.waits']!.hidden = 7
  company.move('waits')
  await expect.poll(() => company.reads()).toContain('page.waits')
  await hide(page, true)
  delete company.held['page.waits']
  await hide(page, false)
  await expect.poll(() => company.reads()).toContain('page.waits')
})

// Break: leave the words out, and a phone shows an old page as if it were new.
test('the page says when it has no connection', async ({ company, page }) => {
  await hurry(page)
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  await page.route('**/answers/page.follow*', (route) => route.abort())
  company.move('staff')
  await expect(lost(page)).toHaveText('No connection. Trying again.')
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
  await page.unroute('**/answers/page.follow*')
  await expect(lost(page)).toBeEmpty({ timeout: 10_000 })
})

// The reading by itself, on a page without its script. Break: leave the ask under way as a press is answered,
// and what stood before the press is drawn once more.
test('what co told before a press was answered is not drawn after it', async ({ company, page }) => {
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

// From a real server, since WebKit takes no 304 from a test. Breaks: send no tag; take a 304 for a failed read; name
// the tag of another address; or give the object of the read before, which tells nobody that he read again.
test('what did not change does not come again', async ({ page }) => {
  let notes = 'one'
  const sent: string[] = []
  const server = createServer(async (asked, answer) => {
    const { pathname, search } = new URL(asked.url ?? '/', 'http://page.test')
    answer.setHeader('cache-control', 'no-store')
    if (pathname.endsWith('.js')) return answer.setHeader('content-type', 'text/javascript').end(await readFile(new URL(`../page${pathname}`, import.meta.url)))
    if (!pathname.startsWith('/answers/')) return answer.setHeader('content-type', 'text/html').end('')
    const etag = `W/"${notes}"`
    const held = asked.headers['if-none-match']
    sent.push(`${search} ${held ?? 'none'}`)
    answer.setHeader('etag', etag).setHeader('page-sum', 'a')
    if (held === etag) return answer.writeHead(304).end()
    answer.setHeader('content-type', 'application/json').end(JSON.stringify({ notes }))
  })
  await once(server.listen(0, '127.0.0.1'), 'listening')
  try {
    await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
    const source = await page.evaluateHandle(async () => {
      const { read } = await import('/source.js' as string) as typeof import('../page/source.js')
      const ask = (fields?: Record<string, string>) => read('page.notes', new AbortController().signal, fields)
      return { ask, first: await ask() }
    })
    expect(await source.evaluate(async ({ ask, first }) => {
      const again = await ask()
      return [again, again === first]
    })).toEqual([{ notes: 'one' }, false])
    notes = 'two'
    expect(await source.evaluate(({ ask }) => ask())).toEqual({ notes: 'two' })
    expect(await source.evaluate(({ ask }) => ask({ task: 'other' }))).toEqual({ notes: 'two' })
    expect(sent).toEqual([' none', ' W/"one"', ' W/"one"', '?task=other none'])
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

// Breaks: read an open view again at every change in the company; or never.
test('an open view is read again once something of its own changed', async ({ company, page }) => {
  await company.open('/#notes')
  await expect(page.locator('#notes li').first()).toBeVisible()
  await expect(page.locator('#read')).toContainText('Read at')
  company.reads()
  const waits = page.waitForResponse((response) => response.url().includes('topics=waits'))
  company.answers['page.waits']!.hidden = 7
  company.move('waits', 'staff', 'runs')
  await waits
  company.answers['page.notes']!.notes.splice(1)
  company.move('store')
  await expect(page.locator('#notes li')).toHaveCount(1)
  expect(company.reads().filter((name) => name === 'page.notes')).toEqual(['page.notes'])
})

/** Hides the page and shows it again in one go. */
const blink = (page: Page) =>
  page.evaluate(() => {
    for (const hidden of [true, false]) {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }
  })

// Break: note only once the browser has told it that the hidden page broke off the read.
for (const [view, part, mark, shown] of [
  ['merges', 'page.merge_titles', 'prs', '#merges a'],
  ['notes', 'page.notes', 'store', '#notes li'],
] as const) {
  test(`an open view of the ${view} is read again though the page was hidden for no time at all`, async ({ company, page }) => {
    await page.clock.install({ time: '2026-05-04T10:20:00Z' })
    await company.open(`/#${view}`)
    await expect(page.locator('#read')).toContainText('Read at')
    await expect(page.locator(shown).first()).toBeVisible()
    const before = await page.locator('#read').innerText()
    company.held[part] = never
    await page.clock.runFor(60_000)
    const asked = page.waitForRequest(`**/answers/${part}`)
    company.move(mark)
    await asked
    // All else is read: no mark that moved before brings an answer to the page that is back.
    await expect(page.locator('#read')).not.toHaveText(before)
    delete company.held[part]
    company.reads()
    await blink(page)
    await expect.poll(() => company.reads()).toContain(part)
  })
}

// Breaks: take a read that the hidden page broke off for one that was answered, in the views; in the titles of the merges; or wait
// for the next mark once the page is back.
for (const [view, part, mark] of [['notes', 'page.notes', 'store'], ['merges', 'page.merge_titles', 'prs']] as const) {
  test(`what an open view of the ${view} missed while the page was hidden is read when it is back`, async ({ company, page }) => {
    await page.clock.install({ time: '2026-05-04T10:20:00Z' })
    await company.open(`/#${view}`)
    await expect(page.locator('#read')).toContainText('Read at')
    const before = await page.locator('#read').innerText()
    await expect(view === 'notes' ? page.locator('#notes li').first() : page.getByRole('link', { name: 'Print the menu for summer' })).toBeVisible()
    company.held[part] = never
    await page.clock.runFor(60_000)
    const asked = page.waitForRequest(`**/answers/${part}`)
    company.move(mark)
    await asked
    // All else is read: no mark that moved before brings an answer to the page that is back.
    await expect(page.locator('#read')).not.toHaveText(before)
    await hide(page, true)
    delete company.held[part]
    company.reads()
    await hide(page, false)
    await expect.poll(() => company.reads()).toContain(part)
  })
}
