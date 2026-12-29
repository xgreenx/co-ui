import type { Page } from '@playwright/test'
import type { ChatLine, ReviewAnswer } from '../page/answers.js'
import { AGAIN_MS } from '../page/dom.js'
import { NEXT_MS, REST_MS } from '../page/source.js'
import { AT } from './companies.js'
import { type Company, expect, test } from './open.js'

/** The line of number `n`, half a minute after the one before. */
const line = (n: number): ChatLine => ({ at: new Date(Date.parse(AT) + n * 30_000).toISOString(), kind: 'said', text: { text: `Line ${n}, and what I think of it.` } })
/** The lines from `from` up to `to`. */
const lines = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => line(from + i))
const chat = (lines: ChatLine[], more: Partial<{ since: string; more: boolean; broken: number }> = {}): ReviewAnswer => ({ chat: { since: AT, lines, more: false, broken: 0, ...more } })

/** Opens the table and presses the reviewer of its first piece; gives the asks for the chat so far. */
async function opened(company: Company, page: Page, answer: ReviewAnswer) {
  const asks: URL[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/answers/page.review') asks.push(url)
  })
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  company.answers['page.review'] = answer
  await company.open('/table.html')
  await page.getByRole('button', { name: 'dev-2', exact: true }).click()
  await expect(page.locator('dialog.review')).toBeVisible()
  // It never stands without its style.
  await expect(page.locator('link[rel="stylesheet"][href="review.css"]')).toBeAttached({ timeout: 1 })
  return asks
}

/** Lets the next answer come. */
const next = (page: Page) => page.clock.runFor(NEXT_MS)

// Breaks: ask for another request or reader; draw a kind wrongly or not at all; make a link, a picture or markup of a text;
// show a held text as nothing; or leave out that lines are missing.
test("a press on a reviewer's name opens their chat, as plain text", async ({ company, page }, info) => {
  const at = AT
  const text = 'See **this** <b>one</b> <img src=x> https://example.org\nand T-0001'
  const asks = await opened(company, page, chat([
    { at, kind: 'asked', by: { text: 'co-watch' }, text: { text: 'Please read it.' } },
    { at, kind: 'asked', by: { text: 'dev-1' }, text: null },
    { at, kind: 'said', text: { text } },
    { at, kind: 'said', text: 'held' },
    { at, kind: 'ran', text: { text: 'Show the change' } },
    { at, kind: 'ran', text: null },
    { at, kind: 'read', file: { text: 'basket.rs' } },
    { at, kind: 'changed', file: { text: 'findings.md' } },
    { at, kind: 'searched' },
    { at, kind: 'searched' },
    { at, kind: 'browsed' },
    { at, kind: 'delegated' },
    { at, kind: 'used' },
    { at, kind: 'later_kind' } as unknown as ChatLine,
  ], { more: true, broken: 2 }))
  const view = page.getByRole('dialog', { name: 'dev-2 reviews site#12' })
  await expect(view.locator('.words')).toHaveText([
    'co-watch asked: Please read it.',
    'dev-1 asked something about other work',
    text,
    'held back',
    'ran: Show the change',
    'ran a command',
    'read basket.rs',
    'changed findings.md',
    'searched',
    'searched',
    'looked at the web',
    'had a subagent do something',
    'used another tool',
    'did something that this page does not know',
  ])
  await expect(view.locator('.lines :is(a, b, img, strong)')).toHaveCount(0)
  await expect(view.getByRole('status')).toHaveText(/^Reads since .+\. Other work of theirs can stand here too\. Earlier lines are not shown\. 2 lines could not be read\.$/)
  await expect(view.getByRole('link')).toHaveAttribute('href', 'https://github.com/acme/site/pull/12')
  expect(Object.fromEntries(asks[0]!.searchParams)).toEqual({ change: 'https://github.com/acme/site/pull/12', reader: 'dev-2' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('review.png') })
})

// Breaks: move the place as lines come, or as the oldest go; follow the end by itself; draw a line that stays anew; or lead
// nowhere by the sign.
test('new lines come at the end, and he stays where he scrolled', async ({ company, page }) => {
  await opened(company, page, chat(lines(0, 80)))
  const list = page.locator('.review .lines')
  const place = () => list.evaluate((list) => ({ top: list.scrollTop, left: list.scrollHeight - list.clientHeight - list.scrollTop }))
  await expect(list.locator('li')).toHaveCount(80)
  await expect.poll(async () => (await place()).left).toBeLessThan(2)

  // Even at the end only his press moves him.
  const { top } = await place()
  company.answers['page.review'] = chat(lines(0, 90))
  await next(page)
  await expect(list.locator('li')).toHaveCount(90)
  expect((await place()).top).toBe(top)
  const sign = page.getByRole('button', { name: /new below$/ })
  await expect(sign).toBeVisible()

  await list.evaluate((list) => { list.scrollTop = list.scrollHeight / 2 })
  // The first of them may show below the last one that he had.
  const count = Number.parseInt(await sign.innerText(), 10)
  expect(count).toBeGreaterThan(7)
  const middle = list.locator('li', { hasText: 'Line 50,' })
  await middle.evaluate((node) => { node.dataset.same = 'yes' })
  const stood = await middle.evaluate((node) => node.getBoundingClientRect().top)
  company.answers['page.review'] = chat(lines(20, 95), { more: true })
  await next(page)
  await expect(list.locator('li')).toHaveCount(75)
  await expect(sign).toHaveText(`${count + 5} new below`)
  expect(Math.abs(await middle.evaluate((node) => node.getBoundingClientRect().top) - stood)).toBeLessThan(2)
  await expect(middle).toHaveAttribute('data-same', 'yes')

  await sign.click()
  await page.clock.runFor(1_000)
  await expect(list.locator('li', { hasText: 'Line 80,' })).toBeInViewport()
})

// Breaks: keep lines that may no longer be shown; ask on for a review that is over; or call the one the other.
test('a chat that is over or not shown leaves no line, and says which of the two it is', async ({ company, page }) => {
  const asks = await opened(company, page, chat(lines(0, 3)))
  const view = page.locator('.review')
  await expect(view.locator('li')).toHaveCount(3)
  company.answers['page.review'] = 'not_shown'
  await next(page)
  await expect(view.getByRole('status')).toContainText('This page does not show this chat')
  await expect(view.locator('li')).toHaveCount(0)
  // It may be shown again.
  company.answers['page.review'] = chat(lines(0, 4))
  await next(page)
  await expect(view.locator('li')).toHaveCount(4)
  company.answers['page.review'] = 'over'
  await next(page)
  await expect(view.getByRole('status')).toHaveText('This review is over: dev-2 does not read site#12 now.')
  await expect(view.locator('li')).toHaveCount(0)
  const asked = asks.length
  await page.clock.runFor(5 * NEXT_MS)
  expect(asks).toHaveLength(asked)
})

// Breaks: take the lines away as an answer fails, or ask no more; show a review taken anew under the lines of the one before.
test('a failed answer keeps the lines, and a review taken anew has its own', async ({ company, page }) => {
  await opened(company, page, chat(lines(0, 3)))
  const view = page.locator('.review')
  await expect(view.locator('li')).toHaveCount(3)
  const came = await page.evaluate(() => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))
  delete company.answers['page.review']
  await next(page)
  await expect(view.getByRole('status')).toHaveText(`These are the lines of ${came}. Newer ones did not load; it tries again by itself.`)
  await expect(view.locator('li')).toHaveCount(3)
  company.answers['page.review'] = chat(lines(0, 3), { since: '2026-05-04T11:00:00+00:00' })
  await view.locator('li').first().evaluate((node) => { node.dataset.old = 'yes' })
  await page.clock.runFor(AGAIN_MS)
  await expect(view.getByRole('status')).toHaveText(/^Reads since/)
  await expect(view.locator('li')).toHaveCount(3)
  await expect(view.locator('[data-old]')).toHaveCount(0)
})

// Breaks: ask for a page that nobody sees; or keep the chat in the page once it is closed.
test('a hidden page asks nothing, and a closed chat is read whole again', async ({ company, page }) => {
  const asks = await opened(company, page, chat(lines(0, 3)))
  await expect(page.locator('.review li')).toHaveCount(3)
  const see = (hidden: boolean) => page.evaluate((hidden) => Object.defineProperty(document, 'hidden', { configurable: true, value: hidden }), hidden)
  await see(true)
  await next(page)
  const asked = asks.length
  await page.clock.runFor(5 * NEXT_MS)
  expect(asks).toHaveLength(asked)

  const tags: (string | undefined)[] = []
  await page.route('**/answers/page.review?*', (route) => {
    tags.push(route.request().headers()['if-none-match'])
    return route.fulfill({ json: chat(lines(0, 4)), headers: { etag: '"four"' } })
  })
  await see(false)
  await next(page)
  await expect(page.locator('.review li')).toHaveCount(4)
  await next(page)
  await expect.poll(() => tags.at(-1)).toBe('"four"')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.locator('.review')).toHaveCount(0)
  const before = tags.length
  await page.getByRole('button', { name: 'dev-2', exact: true }).click()
  await expect(page.locator('.review li')).toHaveCount(4)
  expect(tags[before]).toBeUndefined()
})

// Breaks: keep the text of a chat that may no longer be shown; or show an answer in a chat opened after its ask.
test('nothing is kept of a chat that is not shown, and a late answer is dropped', async ({ company, page }) => {
  await opened(company, page, chat(lines(0, 3)))
  const drawn = page.locator('.review li')
  await expect(drawn).toHaveCount(3)
  const tags: (string | undefined)[] = []
  let answer: ReviewAnswer = 'not_shown'
  let late: Promise<void> | undefined
  await page.route('**/answers/page.review?*', async (route) => {
    tags.push(route.request().headers()['if-none-match'])
    const json = answer
    await late
    // Its page may have dropped the ask.
    await route.fulfill({ json, headers: { etag: '"one"' } }).catch(() => {})
  })
  await next(page)
  await expect(page.locator('.review').getByRole('status')).toContainText('This page does not show this chat')
  answer = chat(lines(0, 5))
  const asked = tags.length
  let came = () => {}
  late = new Promise((done) => { came = done })
  await next(page)
  await expect.poll(() => tags.length).toBe(asked + 1)
  expect(tags.at(-1)).toBeUndefined()

  await page.getByRole('button', { name: 'Close', exact: true }).click()
  late = undefined
  answer = chat(lines(0, 2))
  await page.getByRole('button', { name: 'dev-2', exact: true }).click()
  await expect(drawn).toHaveCount(2)
  came()
  await next(page)
  await next(page)
  await expect(drawn).toHaveCount(2)
})

// Breaks: ask on once it is closed; or lose the keyboard where its piece was drawn anew meanwhile.
test('closing the chat ends its asks and gives the keyboard back to the name', async ({ company, page }) => {
  const asks = await opened(company, page, chat(lines(0, 3)))
  await expect(page.locator('.review li')).toHaveCount(3)
  const name = page.locator('button.reader', { hasText: 'dev-2' })
  await name.evaluate((node) => { node.dataset.old = 'yes' })
  company.table!.epics[0]!.rows[0]!.comments++
  company.move('store')
  await page.clock.runFor(REST_MS)
  await expect(name).not.toHaveAttribute('data-old')
  await page.keyboard.press('Escape')
  await expect(page.locator('.review')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'dev-2', exact: true })).toBeFocused()
  const asked = asks.length
  await page.clock.runFor(5 * NEXT_MS)
  expect(asks).toHaveLength(asked)
})

// Breaks: hold a closed chat by what still listens to the document.
test('a closed chat leaves the memory of the page', async ({ company, page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium collects its garbage when asked')
  await opened(company, page, chat(lines(0, 3)))
  await expect(page.locator('.review li')).toHaveCount(3)
  await page.evaluate(() => {
    const kept = globalThis as unknown as { line: WeakRef<Element>, other: WeakRef<Element> }
    kept.line = new WeakRef(document.querySelector('.review li')!)
    // The same way of looking lets go of a node that nothing holds.
    const other = document.body.appendChild(document.createElement('i'))
    kept.other = new WeakRef(other)
    other.remove()
  })
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.locator('.review')).toHaveCount(0)
  // The last ask holds what waited for it until its own time is over, 15 s.
  await page.clock.runFor(20_000)
  const cdp = await page.context().newCDPSession(page)
  for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage')
  const held = await page.evaluate(() => {
    const kept = globalThis as unknown as { line: WeakRef<Element>, other: WeakRef<Element> }
    return { line: kept.line.deref()?.textContent ?? null, other: kept.other.deref() !== undefined }
  })
  expect(held).toEqual({ line: null, other: false })
})

// Breaks: look for the name in the whole table, where another piece has the same request.
test('of two pieces with one request, the pressed one gets the keyboard back', async ({ company, page }) => {
  const rows = company.table!.epics[0]!.rows
  rows[1]!.requests = structuredClone(rows[0]!.requests)
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  company.answers['page.review'] = chat(lines(0, 3))
  await company.open('/table.html')
  const names = page.getByRole('button', { name: 'dev-2', exact: true })
  await expect(names).toHaveCount(2)
  for (const anew of [false, true]) {
    await names.nth(1).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.review li')).toHaveCount(3)
    if (anew) {
      const name = page.locator('button.reader', { hasText: 'dev-2' }).nth(1)
      await name.evaluate((node) => { node.dataset.old = 'yes' })
      rows[1]!.comments++
      company.move('store')
      await page.clock.runFor(REST_MS)
      await expect(name).not.toHaveAttribute('data-old')
    }
    await page.keyboard.press('Escape')
    await expect(page.locator('.review')).toHaveCount(0)
    await expect(names.nth(1)).toBeFocused()
  }
})

// Breaks: open a chat for each press that comes before its script.
test('presses while the chat loads open one chat', async ({ company, page }) => {
  company.answers['page.review'] = chat(lines(0, 3))
  await company.open('/table.html')
  let comes = () => {}
  const loads = new Promise<void>((done) => { comes = done })
  await page.route('**/review.js*', async (route) => {
    await loads
    await route.fallback()
  })
  const name = page.getByRole('button', { name: 'dev-2', exact: true })
  await name.dblclick()
  // A slow second press is no double click.
  await name.click()
  comes()
  await expect(page.locator('.review li').first()).toBeVisible()
  await expect(page.locator('dialog.review')).toHaveCount(1)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.locator('.review')).toHaveCount(0)
  await name.click()
  await expect(page.locator('dialog.review')).toHaveCount(1)
})

// Breaks: take a chat that did not load for one that stands open.
test('a chat that did not load opens at the next press', async ({ company, page }) => {
  company.answers['page.review'] = chat(lines(0, 3))
  await company.open('/table.html')
  let lost = true
  await page.route('**/review.js*', (route) => (lost ? route.abort() : route.fallback()))
  const name = page.getByRole('button', { name: 'dev-2', exact: true })
  await name.click()
  await expect(page.locator('#lost')).toHaveText('The chat did not load; press again')
  lost = false
  await name.click()
  await expect(page.locator('.review li')).toHaveCount(3)
})
