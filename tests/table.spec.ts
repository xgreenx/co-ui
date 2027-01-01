import type { Locator, Page } from '@playwright/test'
import type { Review, Said, Sent, Table, Talk } from '../page/answers.js'
import { AGAIN_MS, SETTLES } from '../page/dom.js'
import { REST_MS } from '../page/source.js'
import { type Company, expect, hide, rest, test } from './open.js'

/** The lines of an opened row's talk. */
const SAID = '.log > ul > li'
/** Brings the newest one in sight. */
const toEnd = (piece: Locator) => piece.locator(SAID).last().scrollIntoViewIfNeeded()
/** The talk co answers for the calendar row: its word and the answer to it. */
const talk = (): Said[] => [
  { place: '1', day: '2026-05-04', at: '2026-05-04T09:00:00+00:00', kind: 'word', id: 'W-0002', text: 'When can I see the calendar?', task: 'T-0001', row: 'Calendar', readers: [], settled: [] },
  { place: '2', day: '2026-05-04', at: '2026-05-04T09:30:00+00:00', kind: 'answer', to: 'W-0002', by: 'manager', text: 'Today at noon.', files: [] },
]

test('the table shows each epic with its pieces in order, their stage, next step, worker and why', async ({ company, page }, info) => {
  const table = company.table!
  const [shop, bus] = table.epics
  Object.assign(shop!.rows[0]!, { comments: 2 })
  Object.assign(shop!.rows[1]!, { comments: 0 })
  company.answers.mail = { tasks: [{ task: 'T-0001', unread: 4, rows: [{ row: 'Calendar', unread: 1 }, { row: 'Basket', unread: 3 }] }] }
  // The sample's cancelled piece, Voucher, stands in its epic's list.
  expect(shop!.cancelled.map(({ id }) => id)).toEqual(['Voucher'])
  await company.open('/table.html')
  const epics = page.locator('.epic')
  await expect(epics.locator('.epic-head')).toHaveText(['Garden shop', 'Bus times'])
  await expect(epics.locator('.sums')).toHaveText([/^4 pieces, 10 points · /, /^4 pieces, 17 points · /])
  await expect(epics.nth(1).getByLabel('Place of Bus times among all epics')).toHaveValue('2')
  const pieces = epics.first().locator('.piece')
  // The cancelled one stays out until asked for.
  await expect(pieces.locator('.what')).toHaveText([
    'Customers see which days have no delivery and cannot choose them.', 'A customer types how many grams of a seed they want.', 'Receipt', 'Search',
  ])
  const calendar = pieces.first()
  await expect(calendar.locator('.stage .tag')).toHaveText('in review')
  await expect(calendar.locator('.next').first()).toHaveText('waits for the approval of an architect')
  await expect(calendar.locator('.who')).toContainText('dev-1')
  await expect(calendar.locator('.why')).toHaveText([/^Why: Three orders came/, /^Gives us: No more calls/])
  await expect(calendar.locator('.talked')).toHaveText('2 comments, 1 new')
  await expect(pieces.nth(1).locator('.talked')).toHaveText('3 new')
  // A plain line nobody wrote stays out.
  await expect(page.locator('.piece', { hasText: 'next three buses' }).locator('.why')).toHaveText([/^Why: People waited/])
  await expect(pieces.nth(3).locator('.who')).toContainText('free for a developer')
  await expect(page.locator('.piece', { hasText: 'Fares' }).locator('.tag')).toHaveText('not read yet')
  await expect(page.locator('#sum')).toHaveText('2 epics, 8 pieces, 27 points, 1 cancelled')
  expect(bus!.rows).toHaveLength(4)
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
  await page.screenshot({ path: info.outputPath('table.png'), fullPage: true })

  await page.getByLabel('Cancelled', { exact: true }).check()
  await expect(pieces).toHaveCount(5)
  await expect(pieces.last().locator('.tag')).toHaveText('cancelled')
  await expect(pieces.last().locator('.what')).toHaveText('Customers buy a voucher and give it to somebody.')
  await page.getByLabel('Filter').fill('dev-2')
  await expect(page.locator('.piece .what')).toHaveText(['A customer types how many grams of a seed they want.', 'Routes', 'Fares'])
})

test('an epic closes, and stays closed when the page is loaded again', async ({ company, page }) => {
  await company.open('/table.html')
  await page.locator('.epic-head', { hasText: 'Bus times' }).click()
  await expect(page.locator('.epic').nth(1).locator('.piece')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.epic').first().locator('.piece')).toHaveCount(4)
  await expect(page.locator('.epic').nth(1).locator('.piece')).toHaveCount(0)
})

test('a row opens to its comments with their answers, and a new comment goes as a word about that row', async ({ company, page }) => {
  company.answers['page.talk'] = { entries: talk().reverse(), next: null, hidden: 0 }
  company.press = (sent: Sent) =>
    sent.send === 'ask' ? { ask: { sentence: 'About Calendar: Sundays too?', mark: 'm1' } } : { said: { id: 'W-0004', sentence: 'x', undoable: false } }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator(SAID)).toHaveText([/^When can I see the calendar\?On its way · /, /^Today at noon\.manager · /])
  expect(company.queries['page.talk']).toBe('?task=T-0001&row=Calendar')
  await calendar.getByRole('textbox').fill('Sundays too?')
  await calendar.getByRole('button', { name: 'Send comment' }).click()
  await expect(calendar.locator('.told')).toHaveText('Sent')
  expect(company.sent.map(({ send }) => send)).toEqual(['ask', 'word'])
  expect(company.sent[0]).toMatchObject({ send: 'ask', word: { says: 'about', task: 'T-0001', row: 'Calendar', text: 'Sundays too?' } })
  expect(company.sent[1]).toMatchObject({ send: 'word', mark: 'm1', word: { says: 'about', row: 'Calendar' } })
})

// Break: tell co nothing, tell it of the whole task's talk and not of the row's, or tell it again of what it heard.
test('a row opened is told to co as seen down to its newest entry, once', async ({ company, page }) => {
  company.hears = true
  // co answers the newest entry first.
  company.answers['page.talk'] = { entries: talk().reverse(), next: null, hidden: 0 }
  await company.open('/table.html')
  await page.locator('.piece').first().locator('.what').click()
  await toEnd(page.locator('.piece').first())
  await expect.poll(() => company.seen).toEqual([{ send: 'seen', task: 'T-0001', row: 'Calendar', place: '2' }])
  await page.locator('.piece').first().locator('.what').click()
  await page.locator('.piece').first().locator('.what').click()
  await expect(page.locator('.piece').first().locator(SAID)).toHaveCount(2)
  // A newer entry is told once more; the row opened again, and each read before it, told nothing.
  const newer = { ...talk()[1]!, place: '3', text: 'Or at one.' }
  company.answers['page.talk'] = { entries: [newer, ...talk().reverse()], next: null, hidden: 0 }
  company.move('store')
  await expect(page.locator('.piece').first().locator(SAID)).toHaveCount(3)
  await toEnd(page.locator('.piece').first())
  await expect.poll(() => company.seen).toEqual([
    { send: 'seen', task: 'T-0001', row: 'Calendar', place: '2' },
    { send: 'seen', task: 'T-0001', row: 'Calendar', place: '3' },
  ])
})

/** Breaks: draw words and answers alone. */
test("a row's talk shows its notes and merges in their order, and the files of each", async ({ company, page }, info) => {
  const at = { day: '2026-05-04', at: '2026-05-04T10:00:00+00:00' }
  await company.open('/table.html')
  company.files.set('s1', await page.screenshot())
  company.answers['page.talk'] = {
    entries: [
      { ...at, place: '4', kind: 'merged', prs: ['https://github.com/acme/site/pull/12'] },
      { ...at, place: '3', kind: 'note', by: 'dev-1', text: 'The days stand in **one** list.', files: [{ sum: 's1', name: 'days.png', kind: 'png', size: 8 }, { sum: 's2', name: 'days.txt', kind: 'text', size: 8 }] },
      ...talk().reverse(),
    ],
    next: null,
    hidden: 0,
  }
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator(SAID)).toHaveText([/^When can I see the calendar\?/, /^Today at noon\./, /^The days stand in one list\..*dev-1 · /, /^acme\/site\/pull\/12Merged · /])
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['4'])
  const small = calendar.getByRole('link', { name: 'days.png' })
  await small.scrollIntoViewIfNeeded()
  await expect.poll(() => small.locator('img').evaluate((one: HTMLImageElement) => one.naturalWidth)).toBeGreaterThan(0)
  await expect(calendar.getByRole('link', { name: 'Save days.txt' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await calendar.screenshot({ path: info.outputPath('row-talk.png') })
  await small.click()
  await expect(page.getByRole('dialog', { name: 'days.png' })).toBeVisible()
})

/** Breaks: send `seen` with the place of the newest entry of any kind. */
test('an entry of a kind that the table does not know stays unread', async ({ company, page }) => {
  const later = { ...talk()[1]!, place: '3', kind: 'later' } as unknown as Said
  company.answers['page.talk'] = { entries: [later, ...talk().reverse()], next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator(SAID)).toHaveCount(2)
  await expect(calendar.getByText('Some of what was said is not shown here.')).toBeVisible()
  await toEnd(calendar)
  await expect.poll(() => company.seen).toEqual([{ send: 'seen', task: 'T-0001', row: 'Calendar', place: '2' }])
})

/** Breaks: send `seen` as the talk is drawn, wherever it stands. */
test('the end of a long talk counts as seen once it is in sight', async ({ company, page }) => {
  const long = Array.from({ length: 40 }, (_, i): Said => ({ place: `${40 - i}`, day: '2026-05-04', at: '2026-05-04T10:00:00+00:00', kind: 'note', by: 'dev-1', text: `Note ${40 - i}` }))
  company.answers['page.talk'] = { entries: long, next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator(SAID)).toHaveCount(40)
  await expect(calendar.locator(SAID).last()).not.toBeInViewport()
  await page.waitForTimeout(300)
  expect(company.seen).toEqual([])
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['40'])
})

/** Breaks: take the place from what was read, not from what stands in the table. */
test('what is said at an opened row of a closed epic counts as seen once the epic opens', async ({ company, page }) => {
  company.answers['page.talk'] = { entries: talk().reverse(), next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['2'])
  const head = page.locator('.epic-head').first()
  await head.click()
  await expect(calendar.locator(SAID)).toHaveCount(0)
  const newer = { ...talk()[1]!, place: '3', text: 'Or at one.' }
  company.answers['page.talk'] = { entries: [newer, ...talk().reverse()], next: null, hidden: 0 }
  const read = page.waitForResponse(/answers\/page\.talk/)
  company.move('store')
  await (await read).finished()
  await page.waitForTimeout(300)
  expect(company.seen.map(({ place }) => place)).toEqual(['2'])
  await head.click()
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['2', '3'])
})

// Break: store each talk as it comes, whichever was asked for first.
test('a talk asked for earlier that comes last does not take the place of a newer one', async ({ company, page }) => {
  const newer = { ...talk()[1]!, place: '3', text: 'Or at one.' }
  company.answers['page.talk'] = { entries: [newer, ...talk().reverse()], next: null, hidden: 0 }
  const late = Promise.withResolvers<Talk>()
  let asks = 0
  // The first ask is answered last, with what stood when it was asked.
  company.part = () => (asks++ ? undefined : late.promise)
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator(SAID)).toHaveCount(3)
  const read = page.waitForResponse(/answers\/page\.talk/)
  late.resolve({ entries: talk().reverse(), next: null, hidden: 0 })
  await (await read).finished()
  await page.waitForTimeout(300)
  await expect(calendar.locator(SAID)).toHaveCount(3)
})

// Break: count a read that failed as the newest answer.
test('a talk that comes after a later ask for it failed is shown', async ({ company, page }) => {
  const late = Promise.withResolvers<Talk>()
  let asks = 0
  company.part = () => (asks++ ? null : late.promise)
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator('.open > .quiet')).toHaveText(/^The comments did not load/)
  late.resolve({ entries: talk().reverse(), next: null, hidden: 0 })
  await expect(calendar.locator(SAID)).toHaveCount(2)
})

/** Breaks: send `seen` as the talk is read, before it is drawn. */
test('an answer that comes while he writes counts as seen once it is drawn', async ({ company, page }) => {
  company.answers['page.talk'] = { entries: talk().reverse(), next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['2'])
  const field = calendar.getByRole('textbox')
  await field.fill('Sundays too?')
  const newer = { ...talk()[1]!, place: '3', text: 'Or at one.' }
  company.answers['page.talk'] = { entries: [newer, ...talk().reverse()], next: null, hidden: 0, goes_to: { is: 'piece', key: null, by: 'dev-1', works: true } }
  company.move('store')
  // The talk was read: its reader stands at the field.
  await expect(calendar.locator('.readby')).toHaveText('dev-1 works on it')
  await expect(calendar.locator(SAID)).toHaveCount(2)
  // He looks at another window and comes back to the field.
  await hide(page, true)
  await hide(page, false)
  await page.waitForTimeout(300)
  await expect(field).toBeFocused()
  expect(company.seen.map(({ place }) => place)).toEqual(['2'])
  await field.blur()
  await expect(calendar.locator(SAID)).toHaveCount(3)
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['2', '3'])
})

/** Breaks: leave the table without a timer of its own. */
test('a comment that nobody reads says so once it is late, though nothing changes', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T09:01:00Z' })
  const word = { ...talk()[0]!, readers: [{ member: 'dev-1', asked: true, read: false, until: null }], stands: { is: 'sent', to: 'dev-1', since: '2026-05-04T09:00:30Z' } } as Said
  company.answers['page.talk'] = { entries: [word], next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator(SAID)).toContainText('Sent to dev-1')
  await page.clock.runFor(120_000)
  await expect(calendar.locator(SAID)).toContainText('dev-1 hasn’t read it yet')
})

/** Breaks: take `.piece` and `.epic` from the rules of `.over` in table.css, or from `unaim`. */
test('a replaced decision keeps its look as a piece is dragged', async ({ company, page }) => {
  company.press = takes
  const word = { ...talk()[0]!, settled: [{ id: 'P-0001', text: 'At the door.', replaced_by: 'P-0002' }] } as Said
  company.answers['page.talk'] = { entries: [word], next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  const replaced = calendar.locator('.settled.over')
  await expect(replaced).toHaveCSS('box-shadow', 'none')
  await page.getByRole('button', { name: /^Move Receipt:/ }).dragTo(page.locator('.piece[data-key="T-0001/Basket"]'), { targetPosition: { x: 40, y: 4 } })
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  await expect(replaced).toHaveCount(1)
})

/** Moves marks as a write in the company does, and has the table ask at once: it comes back into view. */
const moves = async (company: Company, ...parts: Parameters<Company['move']>) => {
  company.move(...parts)
  await hide(company.page, true)
  await hide(company.page, false)
}

/** Stops the page's clock before it opens, so that no rest ends by itself. */
const stopped = async (page: Page) => {
  const start = new Date('2026-05-04T12:00:00Z')
  await page.clock.install({ time: start })
  await page.clock.pauseAt(new Date(start.getTime() + 1_000))
}

/** What each ask of the table from now on says, as they go out. */
const asksOf = (page: Page) => {
  const asks: URLSearchParams[] = []
  page.on('request', (request) => { if (request.url().includes('page.stream')) asks.push(new URL(request.url()).searchParams) })
  return asks
}

/** Changes the first piece each second for 20 seconds: how many asks go out meanwhile, how many may, and its last words. */
const changing = async (company: Company) => {
  const seconds = 20
  const asks = asksOf(company.page)
  for (let second = 1; second <= seconds; second++) {
    company.table!.epics[0]!.rows[0]!.plain!.what = `Change ${second}.`
    company.move('store')
    await company.page.clock.runFor(1_000)
  }
  return { asks: asks.length, most: 1 + (seconds * 1_000) / REST_MS, last: `Change ${seconds}.` }
}

// Breaks: ask again at each change; or show the first or the last of them late.
test('changes that come while the table rests come in one answer', async ({ company, page }) => {
  await page.clock.install()
  await company.open('/table.html')
  const what = page.locator('.piece .what').first()
  await expect(what).toHaveText(company.table!.epics[0]!.rows[0]!.plain!.what!)
  const { asks, most, last } = await changing(company)
  expect(asks).toBeGreaterThan(2)
  expect(asks).toBeLessThanOrEqual(most)
  await page.clock.runFor(REST_MS)
  await expect(what).toHaveText(last)
})

// Breaks: take one press for a new one at each ask.
test('the table rests again after what a press did', async ({ company, page }) => {
  await page.clock.install()
  company.press = takes
  await company.open('/table.html')
  const pressed = asksOf(page)
  await page.getByRole('button', { name: 'Cancel Seeds by weight' }).click()
  await expect.poll(() => pressed.some((ask) => ask.has('anew'))).toBe(true)
  const { asks, most } = await changing(company)
  expect(asks).toBeGreaterThan(2)
  expect(asks).toBeLessThanOrEqual(most)
})

// Breaks: rest before the first ask.
test('the table comes at once when the page opens', async ({ company, page }) => {
  await stopped(page)
  await company.open('/table.html')
  await expect(page.locator('.piece .what').first()).toHaveText(company.table!.epics[0]!.rows[0]!.plain!.what!)
})

// Breaks: rest on once the page is seen again.
test('a table that is seen again takes what changed at once, though it rests', async ({ company, page }) => {
  await stopped(page)
  await company.open('/table.html')
  const what = page.locator('.piece .what').first()
  await expect(what).toHaveText(company.table!.epics[0]!.rows[0]!.plain!.what!)
  company.table!.epics[0]!.rows[0]!.plain!.what = 'Changed meanwhile.'
  await moves(company, 'store')
  await expect(what).toHaveText('Changed meanwhile.')
})

// Breaks: rest after a press too; or have co answer with what stood before it.
test('what a press did shows at once, though the table rests', async ({ company, page }) => {
  const start = new Date('2026-05-04T12:00:00Z')
  await page.clock.install({ time: start })
  await company.open('/table.html')
  const row = company.table!.epics[0]!.rows.find(({ id }) => id === 'Basket')!
  const piece = page.locator(`.piece[data-key="${row.key}"]`)
  await expect(piece).toHaveCount(1)
  // Less time than a rest takes goes by from here on, so none ends by itself.
  await page.clock.pauseAt(new Date(start.getTime() + 60_000))
  company.press = (sent: Sent) => {
    if (sent.send === 'word') row.plain!.what = 'Gone.'
    return takes(sent)
  }
  // The rest begins with an answer that brought something.
  row.plain!.what = 'Seeds by the gram.'
  await moves(company, 'store')
  await expect(piece.locator('.what')).toHaveText('Seeds by the gram.')
  const cancel = piece.getByRole('button', { name: /^Cancel/ })
  await cancel.scrollIntoViewIfNeeded()
  // Cancel was drawn anew, and takes a press once it stood still.
  await page.clock.runFor(SETTLES)
  await cancel.click()
  await expect.poll(() => new URLSearchParams(company.queries['page.stream']).has('anew')).toBe(true)
  // An answer is drawn once a scroll has come to rest, and a small screen scrolled to the button.
  await page.clock.runFor(SETTLES)
  await expect(piece.locator('.what')).toHaveText('Gone.')
})

// Breaks: rest after an answer that was on its way as the press went.
test('a press while an ask waits is followed by an ask at once', async ({ company, page }) => {
  await stopped(page)
  company.press = takes
  const asks = asksOf(page)
  await company.open('/table.html')
  const row = company.table!.epics[0]!.rows.find(({ id }) => id === 'Basket')!
  const what = page.locator(`.piece[data-key="${row.key}"] .what`)
  await expect(what).toHaveText(row.plain!.what!)
  await page.clock.runFor(REST_MS)
  // The second ask waits for a change.
  await expect.poll(() => asks.length).toBe(2)
  await page.getByRole('button', { name: 'Cancel Seeds by weight' }).click()
  await expect(page.locator('#read')).toHaveText('Cancelling Basket: done')
  expect(asks).toHaveLength(2)
  row.plain!.what = 'Written before the press.'
  company.move('store')
  // An answer is drawn once a scroll has come to rest, and a small screen scrolled to the button.
  await page.clock.runFor(SETTLES)
  await expect(what).toHaveText('Written before the press.')
  await expect.poll(() => asks[2]?.has('anew')).toBe(true)
})

// Breaks: go on asking while nobody sees the page; ask on for an opened row's talk; or read all anew once it is seen.
test('a hidden table asks for nothing, and once seen again it takes what changed', async ({ company, page }) => {
  company.answers['page.talk'] = { entries: talk().reverse(), next: null, hidden: 0 }
  const waits: string[] = []
  page.on('request', (request) => {
    const name = new URL(request.url()).pathname.split('/').pop()!
    if (name === 'page.stream' || name === 'page.follow') waits.push(name)
  })
  await page.clock.install()
  await company.open('/table.html')
  const first = page.locator('.piece').first()
  await first.locator('.what').click()
  await expect(first.locator(SAID)).toHaveCount(2)
  await page.clock.fastForward(REST_MS)
  // Each has its first answer and waits for a change.
  await expect.poll(() => waits.toSorted()).toEqual(['page.follow', 'page.follow', 'page.stream', 'page.stream'])
  const ended = [page.waitForEvent('requestfailed', (one) => one.url().includes('page.stream')), page.waitForEvent('requestfailed', (one) => one.url().includes('page.follow'))]
  await hide(page, true)
  await Promise.all(ended)
  waits.length = 0
  company.table!.epics[0]!.rows[0]!.plain!.what = 'A customer picks the day.'
  company.move('store')
  // Longer than the page waits after an ask that got no answer.
  await page.waitForTimeout(AGAIN_MS + 500)
  expect(waits).toEqual([])
  await expect(page.locator('#lost')).toBeHidden()
  company.streamed = []
  await hide(page, false)
  await expect(first.locator('.what')).toHaveText('A customer picks the day.')
  expect(company.streamed.map((keys) => keys.length)).toEqual([1])
})

// Break: show the stars of a bold word as they came.
test('the words of a comment between two stars stand bold', async ({ company, page }) => {
  const entries = talk()
  Object.assign(entries[1]!, { text: 'Today at **noon**, see https://github.com/acme/site/pull/12' })
  company.answers['page.talk'] = { entries: entries.reverse(), next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator('.log p strong')).toHaveText('noon')
  await expect(calendar.locator(SAID).last()).not.toContainText('**')
  await expect(calendar.locator('.log p a')).toHaveText('acme/site/pull/12')
})

// Break: let the stars of a path between backticks, or of another line, begin a bold word.
test('stars between backticks, or across a line, stand as they came', async ({ company, page }) => {
  const entries = talk()
  Object.assign(entries[1]!, { text: 'Files under `gate/**` and `**/x**` move.\n**Today** at noon, and ** tomorrow\nat ** two' })
  company.answers['page.talk'] = { entries: entries.reverse(), next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator('.log p strong')).toHaveText('Today')
  await expect(calendar.locator(SAID).last()).toContainText('`gate/**` and `**/x**` move.')
  await expect(calendar.locator(SAID).last()).toContainText('** tomorrow')
})

// Break: leave a link drawn as a button with its words at the top, underlined.
test('a link drawn as a button has its words in its middle, not underlined', async ({ company, page }) => {
  await company.open('/table.html')
  const back = page.getByRole('link', { name: 'Back to the page' })
  const { middle, words, line } = await back.evaluate((link) => {
    const range = document.createRange()
    range.selectNodeContents(link)
    const box = link.getBoundingClientRect()
    const text = range.getBoundingClientRect()
    return { middle: box.top + box.height / 2, words: text.top + text.height / 2, line: getComputedStyle(link).textDecorationLine }
  })
  expect(Math.abs(middle - words)).toBeLessThanOrEqual(1.5)
  expect(line).toBe('none')
})

test('a refused comment says so and keeps its text', async ({ company, page }) => {
  company.press = () => ({ refused: 'The manager is away.' })
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await calendar.getByRole('textbox').fill('Sundays too?')
  await calendar.getByRole('button', { name: 'Send comment' }).click()
  await expect(calendar.locator('.told')).toHaveText('NOT sent: The manager is away.')
  await expect(calendar.getByRole('textbox')).toHaveValue('Sundays too?')
})

// Break: read the closed epics without a guard: a kept text that is no list stops the page.
test('a kept text of closed epics that is no list closes none', async ({ company, page }) => {
  await page.addInitScript(() => localStorage.setItem('table-shut', '{'))
  await company.open('/table.html')
  await expect(page.locator('.epic-head').first()).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.piece')).not.toHaveCount(0)
})

// Break: keep the closed epics by a bare write: a full store stops the click.
test('an epic closes when the browser keeps nothing more', async ({ company, page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await company.open('/table.html')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('The store is full', 'QuotaExceededError')
    }
  })
  await page.locator('.epic-head').first().click()
  await expect(page.locator('.epic-head').first()).toHaveAttribute('aria-expanded', 'false')
  expect(errors).toEqual([])
})

// Break: take talk that did not load for talk without comments.
test('comments that did not load say so at the row, not that there are none', async ({ company, page }) => {
  delete company.answers['page.talk']
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator('.open > .quiet')).toHaveText('The comments did not load; they are read again with the table.')
})

// Breaks: say that the manager answers each comment; draw the line anew only once he left the field; or hear of no turn.
test('the field of a row says who reads a comment, also while he writes', async ({ company, page }, info) => {
  const answer = (goes_to: Talk['goes_to']) => { company.answers['page.talk'] = { entries: talk().reverse(), next: null, hidden: 0, goes_to } }
  const key = 'developer/work/T-0001/Calendar'
  answer({ is: 'piece', key, by: null, works: false })
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  const come = Promise.withResolvers<void>()
  company.held['page.talk'] = come.promise
  await calendar.locator('.what').click()
  const reader = calendar.locator('.readby')
  // The line comes into room of its own, so the field stays under his hand.
  const field = () => calendar.locator('.open').evaluate((open) => open.querySelector('textarea')!.getBoundingClientRect().top - open.querySelector('.readby')!.getBoundingClientRect().top)
  const before = await field()
  come.resolve()
  await expect(reader).toHaveText('Waits, nobody works on it')
  expect(await field()).toBeCloseTo(before, 1)
  await calendar.getByRole('textbox').fill('Sundays too?')
  answer({ is: 'piece', key, by: 'dev-1', works: false })
  company.move('store')
  await expect(reader).toHaveText('dev-1 has it and is called back')
  answer({ is: 'piece', key, by: 'dev-1', works: true })
  company.move('staff')
  await expect(reader).toHaveText('dev-1 works on it')
  await expect(calendar.getByRole('textbox')).toBeFocused()
  await expect(calendar.getByRole('textbox')).toHaveValue('Sundays too?')
  answer({ is: 'member', lead: null, why: 'over' })
  company.move('store')
  await expect(reader).toHaveText('This piece is over. The manager answers here')
  await page.screenshot({ path: info.outputPath('reader.png') })
})

// Break: read the first part of a row's talk alone.
test("a row's comments come in every part co sends", async ({ company, page }) => {
  await company.open('/table.html')
  const [word, answer] = talk()
  await page.route('**/answers/page.talk?**', (route) => {
    const before = new URL(route.request().url()).searchParams.get('before')
    return route.fulfill({ json: before === '2' ? { entries: [word], next: null, hidden: 0 } : { entries: [answer], next: '2', hidden: 0 } })
  })
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator(SAID)).toHaveText([/^When can I see the calendar\?/, /^Today at noon\./])
})

// Break: draw a new read at once when the field loses the focus to a press.
test('a press on Send that takes the focus from a moved table still sends', async ({ company, page }) => {
  company.press = (sent: Sent) =>
    sent.send === 'ask' ? { ask: { sentence: 'About Calendar: Sundays too?', mark: 'm1' } } : { said: { id: 'W-0004', sentence: 'x', undoable: false } }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await calendar.getByRole('textbox').fill('Sundays too?')
  company.table!.epics[0]!.rows[1]!.stage = 'ready_to_merge'
  const read = page.waitForResponse(/answers\/page\.stream/)
  await moves(company, 'store')
  await read
  await calendar.getByRole('button', { name: 'Send comment' }).hover()
  await page.mouse.down()
  await page.waitForTimeout(80)
  await page.mouse.up()
  await expect(calendar.locator('.told')).toHaveText('Sent')
})

// Break: drop the draft once the comment went, whatever it holds by then.
test('what he writes while a comment goes stays in the field', async ({ company, page }) => {
  const answered = Promise.withResolvers<void>()
  company.press = async (sent: Sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'About Calendar: Sundays too?', mark: 'm1' } }
    await answered.promise
    return { said: { id: 'W-0004', sentence: 'x', undoable: false } }
  }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  const field = calendar.getByRole('textbox')
  await field.fill('Sundays too?')
  await calendar.getByRole('button', { name: 'Send comment' }).click()
  await field.fill('And holidays?')
  answered.resolve()
  // Nothing is drawn while he writes; leaving the field shows it.
  await field.blur()
  await expect(calendar.locator('.told')).toHaveText('Sent')
  await expect(calendar.getByRole('textbox')).toHaveValue('And holidays?')
})

// Break: draw a new read with replaceChildren, which drops the keyboard.
test('a new read keeps the keyboard where it was', async ({ company, page }) => {
  await company.open('/table.html')
  const head = page.locator('.epic-head').first()
  await head.focus()
  await page.keyboard.press('Enter')
  await expect(head).toHaveAttribute('aria-expanded', 'false')
  await expect(head).toBeFocused()
  company.table!.epics[0]!.rows[1]!.stage = 'ready_to_merge'
  const read = page.waitForResponse(/answers\/page\.stream/)
  await moves(company, 'store')
  await read
  await expect(page.locator('#read')).toHaveText(/^Read /)
  await expect(page.locator('.epic-head').first()).toBeFocused()
})

// Break: build every piece anew and keep the scroll's pixels alone.
test('a piece that comes above the view leaves the one in view where it stands', async ({ company, page }) => {
  await page.setViewportSize({ width: 900, height: 400 })
  await company.open('/table.html')
  const [shop, bus] = company.table!.epics
  const watched = page.locator(`.piece[data-key="${bus!.rows[0]!.key}"]`)
  await watched.evaluate((piece) => scrollBy(0, piece.getBoundingClientRect().top - 100))
  const before = (await watched.boundingBox())!.y
  shop!.rows.unshift({ ...shop!.rows[0]!, key: 'T-0001/Coupons', id: 'Coupons', label: 'Coupons', plain: null })
  numbered(company.table!)
  const read = page.waitForResponse(/answers\/page\.stream/)
  await moves(company, 'store')
  await read
  await expect(page.locator('.piece[data-key="T-0001/Coupons"]')).toHaveCount(1)
  // Safari scrolls by whole pixels.
  expect(Math.abs((await watched.boundingBox())!.y - before)).toBeLessThanOrEqual(1)
})

// Break: replace a piece whose answer is the same.
test('a marked text outlives a new read', async ({ company, page }) => {
  await company.open('/table.html')
  const what = page.locator('.piece .what').first()
  await what.evaluate((button) => getSelection()!.selectAllChildren(button))
  const marked = await page.evaluate(() => getSelection()!.toString())
  expect(marked).not.toBe('')
  company.table!.epics[1]!.rows[1]!.stage = 'ready_to_merge'
  const read = page.waitForResponse(/answers\/page\.stream/)
  await moves(company, 'store')
  await read
  await expect(page.locator('.piece .tag').filter({ hasText: 'ready to merge' })).not.toHaveCount(0)
  expect(await page.evaluate(() => getSelection()!.toString())).toBe(marked)
})

// Break: build an opened piece anew without giving its button the keyboard back.
test('a row opened with the keyboard keeps it', async ({ company, page }) => {
  await company.open('/table.html')
  const what = page.locator('.piece .what').first()
  await what.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.piece').first().locator('.open')).toHaveCount(1)
  await expect(page.locator('.piece .what').first()).toBeFocused()
})

// Break: set each node in by its place, so that the ones after a piece that left are moved.
test('a piece that leaves takes the keyboard from none after it', async ({ company, page }) => {
  await company.open('/table.html')
  const [shop] = company.table!.epics
  const second = page.locator(`.piece[data-key="${shop!.rows[1]!.key}"] .what`)
  await second.focus()
  shop!.rows.shift()
  const read = page.waitForResponse(/answers\/page\.stream/)
  await moves(company, 'store')
  await read
  await expect(page.locator(`.piece[data-key="${company.table!.epics[0]!.rows[0]!.key}"]`)).toHaveCount(1)
  await expect(page.locator('.piece')).toHaveCount(7)
  await expect(second).toBeFocused()
})

/** Answers each press as co does when it takes the word. */
const takes = (sent: Sent) => (sent.send === 'ask' ? { ask: { sentence: 'Sure?', mark: 'm1' } } : { said: { id: 'W-0010', sentence: 'x', undoable: true } })
/** The words that went, without the asks before them. */
const words = (company: { sent: Sent[] }) => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))

// Break: send no word, or the wrong row, from the Cancel button.
test('Cancel at a piece sends its cancel, and a refusal says why', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  await page.getByRole('button', { name: 'Cancel Seeds by weight' }).click()
  await expect(page.locator('#read')).toHaveText('Cancelling Basket: done')
  expect(words(company)).toEqual([{ says: 'cancel', task: 'T-0001', row: 'Basket' }])
  company.press = () => ({ refused: 'Basket has an open request: https://github.com/acme/site/pull/12' })
  await page.getByRole('button', { name: 'Cancel Seeds by weight' }).click()
  await expect(page.locator('#lost')).toHaveText('NOT done: Basket has an open request: https://github.com/acme/site/pull/12')
})

// Break: take back by the row and not by the word that cancelled it.
test('a cancelled piece stands under its epic on request, and Take back undoes its word', async ({ company, page }) => {
  company.press = takes
  await page.clock.install()
  await company.open('/table.html')
  await expect(page.locator('#sum')).toHaveText('2 epics, 8 pieces, 27 points, 1 cancelled')
  await page.getByLabel('Cancelled', { exact: true }).check()
  // Take back just came, and takes a press once it stood still.
  await page.clock.runFor(SETTLES)
  const voucher = page.locator('.piece[data-key="T-0001/Voucher"]')
  await expect(voucher.locator('.tag')).toHaveText('cancelled')
  await voucher.getByRole('button', { name: 'Take back' }).click()
  await expect(page.locator('#read')).toHaveText('Taking Voucher back: done')
  expect(words(company)).toEqual([{ says: 'undo', word: 'W-0009' }])
})

// Break: count the place without the dragged piece, or send the order without its base.
test('a piece dragged above another goes to its place in the epic', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const grip = page.getByRole('button', { name: /^Move Receipt:/ })
  await grip.dragTo(page.locator('.piece[data-key="T-0001/Calendar"]'), { targetPosition: { x: 40, y: 4 } })
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  expect(words(company)).toEqual([{ says: 'place_row', task: 'T-0001', row: 'Receipt', at: 1, base: 0 }])
})

// Breaks: hear every finger's move, lift or end, each in turn; or let a second one on a handle take the drag over.
test('a second finger neither moves nor ends a drag', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const grip = page.getByRole('button', { name: /^Move Receipt:/ })
  // In the window, with the pieces above it.
  await grip.evaluate((node) => node.scrollIntoView({ block: 'end' }))
  const from = await middle(grip)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const first = (await page.locator('.piece[data-key="T-0001/Basket"]').boundingBox())!
  await page.mouse.move(first.x + first.width / 2, first.y + 4)
  const over = page.locator('.piece[data-key="T-0001/Basket"].over')
  await expect(over).toHaveCount(1)
  const second = (type: string, on: string) => page.locator(on).first().evaluate((node, type) => {
    const { left, top } = node.getBoundingClientRect()
    node.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', isPrimary: false, bubbles: true, clientX: left + 4, clientY: top + 4 }))
  }, type)
  await second('pointerdown', '.piece[data-key="T-0001/Calendar"] .grip')
  for (const type of ['pointermove', 'pointerup', 'pointercancel']) {
    await second(type, '.piece[data-key="T-0001/Calendar"]')
    await expect(page.locator('.dragging'), type).toHaveCount(1)
    await expect(over, type).toHaveCount(1)
  }
  await page.mouse.up()
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  expect(words(company)).toEqual([{ says: 'place_row', task: 'T-0001', row: 'Receipt', at: 2, base: 0 }])
})

// Breaks: hear the end of a drag on the handle alone, which a new drawing takes away; leave what was aimed at marked;
// or draw the dragged piece anew without its look.
test('a drag whose piece is drawn anew ends where he lets go', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const drawAnew = async (label: string) => {
    company.table!.epics[0]!.rows.find(({ id }) => id === 'Receipt')!.label = label
    // Another window that takes the focus ends the press for the reads, which draw nothing under his finger, not the drag.
    await page.evaluate(() => dispatchEvent(new Event('blur')))
    const read = page.waitForResponse(/answers\/page\.stream/)
    await moves(company, 'store')
    await read
    await expect(page.getByRole('button', { name: `Move ${label}: drag it, or press the up and down arrows` })).toBeVisible()
  }
  const marked = page.locator('.over, .under, .dragging')
  const grab = async (label: string) => {
    const handle = page.getByRole('button', { name: new RegExp(`^Move ${label}:`) })
    // In the window, with the piece above it, where it goes.
    await handle.evaluate((node) => node.scrollIntoView({ block: 'end' }))
    const box = (await handle.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect(marked).toHaveCount(1)
  }
  await grab('Receipt')
  await drawAnew('A receipt')
  const first = (await page.locator('.piece[data-key="T-0001/Basket"]').boundingBox())!
  await page.mouse.move(first.x + first.width / 2, first.y + 4)
  await expect(page.locator('.piece.over')).toHaveCount(1)
  await drawAnew('One receipt')
  await expect(page.locator('.piece.dragging')).toHaveCount(1)
  await page.mouse.up()
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  await expect(marked).toHaveCount(0)
  expect(words(company)).toEqual([{ says: 'place_row', task: 'T-0001', row: 'Receipt', at: 2, base: 0 }])

  await grab('One receipt')
  await drawAnew('The receipt')
  await page.mouse.move(2, 2)
  await page.mouse.up()
  await expect(marked).toHaveCount(0)
  await page.mouse.move(first.x + first.width / 2, first.y + 4)
  await expect(marked).toHaveCount(0)
  expect(words(company)).toHaveLength(1)
})

// Breaks: leave out a row's time, a part of it or the wait since its merge; count the running part from the read and
// not from its moment, or not on a minute later; build its piece anew for that; or leave out why it ran over.
test("a row's time stands with what it went to and counts on, and why it ran over", async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  const [shop] = company.table!.epics
  const [calendar, other] = shop!.rows
  Object.assign(calendar!, {
    time: { given: 40, parts: { work: 45, reviews: 20, queue: 5 }, at: '2026-05-04T01:55:00Z', runs: null, merged: '2026-05-04T01:55:00Z' },
    late: { part: 'reviews', text: 'Two reviews came after lunch.', at: '2026-05-04T11:00:00+00:00' },
  } satisfies Partial<typeof calendar>)
  Object.assign(other!, { time: { given: 80, parts: { work: 10, reviews: 0, queue: 0 }, at: '2026-05-04T11:50:00Z', runs: 'reviews', merged: null } } satisfies Partial<typeof other>)
  await company.open('/table.html')
  await expect(page.locator(`.piece[data-key="${calendar!.key}"] .stage div.next`)).toContainText([
    '1 h 10 min of 40 min used: 45 min of work, 20 min for reviews, 5 min in queues; 30 min over; merged 10 h 5 min ago',
    'late for reviews: Two reviews came after lunch.',
  ])
  const running = page.locator(`.piece[data-key="${other!.key}"] .stage div.next`)
  await expect(running).toContainText(['20 min of 1 h 20 min used: 10 min of work, 10 min for reviews, 0 min in queues; 1 h left'])
  const what = page.locator(`.piece[data-key="${other!.key}"] .what`)
  await what.evaluate((button) => getSelection()!.selectAllChildren(button))
  const marked = await page.evaluate(() => getSelection()!.toString())
  await page.clock.runFor(60_000)
  await expect(running).toContainText(['21 min of 1 h 20 min used: 10 min of work, 11 min for reviews'])
  expect(await page.evaluate(() => getSelection()!.toString())).toBe(marked)
})

// Breaks: leave out a review of a request, who reads it or what was answered before; call a reader without a name nobody;
// let the minutes stand; build the piece anew for them; show reviews that an older co does not send; or draw no table for a
// state that only a newer co knows.
test('an open request shows who reviews it, since when, and what each answered', async ({ company, page }, info) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  const [calendar, other] = company.table!.epics[0]!.rows
  const by = (known: string) => ({ known })
  const reviews: Review[] = [
    { group: ['developer'], stands: 'read', by: by('dev-2'), since: '2026-05-04T11:48:00Z', before: [{ by: by('dev-3'), decision: 'changes', at: '2026-05-04T10:55:00Z' }] },
    { group: ['security-auditor'], stands: 'read', by: 'held', since: '2026-05-04T11:59:00Z', before: [] },
    { group: ['architect', 'team-lead'], stands: 'free', since: '2026-05-04T11:30:00Z', before: [] },
    { group: ['reviewer'], stands: 'waits_for_design', before: [] },
    { group: ['release-operator'], stands: 'nobody_can', before: [] },
    { group: ['performance-engineer'], stands: 'stopped', before: [] },
    { group: ['team-lead'], stands: 'given', by: by('lead-2'), decision: 'approve', at: '2026-05-04T11:00:00Z', before: [] },
    { group: ['on-call'], stands: 'later_state', before: [] } as unknown as Review,
  ]
  calendar!.requests = [{ owner: 'acme', repo: 'site', number: 12, state: 'open', reviews }]
  other!.requests = [{ owner: 'acme', repo: 'site', number: 13, state: 'open' }]
  await company.open('/table.html')
  const piece = page.locator(`.piece[data-key="${calendar!.key}"]`)
  const lines = piece.locator('.reviews > li')
  await expect(lines).toHaveText([
    'developer: dev-2 reads for 12 minbefore: dev-3 asked for changes 1 h 5 min ago',
    'security auditor: somebody whom this page does not name reads for 1 min',
    'architect or team lead: free for 30 min',
    'reviewer: waits for the answer about the design',
    'release operator: nobody can take it now',
    'performance engineer: its work is stopped',
    'team lead: lead-2 approved 1 h ago',
    'on call: waits',
  ])
  await expect(page.locator(`.piece[data-key="${other!.key}"]`)).toContainText('site#13')
  await expect(page.locator('.reviews')).toHaveCount(1)
  await piece.evaluate((node) => { node.dataset.same = 'yes' })
  await page.clock.runFor(60_000)
  await expect(lines.first()).toHaveText('developer: dev-2 reads for 13 minbefore: dev-3 asked for changes 1 h 6 min ago')
  await expect(piece).toHaveAttribute('data-same', 'yes')
  await piece.scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('reviews.png') })
})

// Breaks: show the key of a piece; make a link of one that is not on the table; leave the filter or the closed epic in
// the way of the line; say nothing where the page may show none of it.
test('a waiting piece names what it waits for, and a press leads to that line', async ({ company, page }, info) => {
  const [shop, bus] = company.table!.epics
  const delays = bus!.rows.find(({ id }) => id === 'Delays')!
  Object.assign(delays, {
    next: 'waits for',
    waits: [
      { kind: 'piece', key: shop!.rows[0]!.key, name: shop!.rows[0]!.plain!.what, never: false },
      { kind: 'piece', key: 'T-0002/Gone', name: null, never: true },
      { kind: 'request', owner: 'acme', repo: 'app', number: 3, never: false },
      { kind: 'question', id: 'Q-0001', what: 'Which colour?', to: 'owner', never: false },
      { kind: 'question', id: 'Q-0002', what: null, to: null, never: false },
      { kind: 'release', repo: 'acme/app', tag: 'v2', never: false },
      { kind: 'release', repo: 'acme/app', tag: null, never: true },
      { kind: 'run', id: 128, never: false },
    ],
  } satisfies Partial<typeof delays>)
  const fares = bus!.rows.find(({ id }) => id === 'Fares')!
  Object.assign(fares, { next: 'waits for', waits: [] } satisfies Partial<typeof fares>)
  await company.open('/table.html')
  const waits = page.locator(`.piece[data-key="${delays.key}"] .stage`)
  await expect(waits.locator('div.next').first()).toHaveText('waits for:')
  await expect(waits.locator('li')).toHaveText([
    'Customers see which days have no delivery and cannot choose them.',
    'a piece that no open plan has (it never comes: the plan has to change)',
    'app#3', 'your answer: Which colour?', 'the answer to a question', 'the release v2 of acme/app',
    'a release of acme/app that is still a draft (it never comes: the plan has to change)', 'the end of a test run',
  ])
  await expect(waits.getByRole('button')).toHaveCount(1)
  await expect(waits.getByRole('link', { name: 'app#3' })).toHaveAttribute('href', 'https://github.com/acme/app/pull/3')
  await expect(page.locator(`.piece[data-key="${fares.key}"] .next`)).toHaveText('waits for something that this page does not show')
  await page.screenshot({ path: info.outputPath('waits.png'), fullPage: true })

  await page.locator('.epic-head').first().click()
  const calendar = page.locator(`.piece[data-key="${shop!.rows[0]!.key}"] .what`)
  await expect(calendar).toHaveCount(0)
  await page.getByLabel('Filter').fill('app#3')
  await expect(page.locator('.piece')).toHaveCount(1)
  await waits.getByRole('button').click()
  await expect(calendar).toBeFocused()
  await expect(calendar).toBeInViewport()
  await expect(page.getByLabel('Filter')).toHaveValue('')
})

// Break: lead to a stopped piece without drawing the stopped ones.
test('a press on a stopped piece that is left out brings its line', async ({ company, page }) => {
  const [, bus] = company.table!.epics
  const [routes, delays] = ['Routes', 'Delays'].map((id) => bus!.rows.find((row) => row.id === id)!)
  Object.assign(delays!, { next: 'waits for', waits: [{ kind: 'piece', key: routes!.key, name: 'Routes', never: false }] } satisfies Partial<typeof delays>)
  await company.open('/table.html')
  const line = page.locator(`.piece[data-key="${routes!.key}"] .what`)
  await page.getByLabel('Stopped', { exact: true }).uncheck()
  await expect(line).toHaveCount(0)
  await page.locator(`.piece[data-key="${delays!.key}"] .stage`).getByRole('button', { name: 'Routes' }).click()
  await expect(line).toBeFocused()
})

// Break: let the arrow keys do nothing on the handle.
test('the arrow keys move a piece a place', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  await page.getByRole('button', { name: /^Move Days without delivery:/ }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#read')).toHaveText('Moving Calendar: done')
  expect(words(company)).toEqual([{ says: 'place_row', task: 'T-0001', row: 'Calendar', at: 2, base: 0 }])
})

// Break: send a move to the place it has, above the first place, or a cleared place among all.
test('a move to where a piece stands, or off the list, sends nothing', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  await page.getByRole('button', { name: /^Move Days without delivery:/ }).focus()
  await page.keyboard.press('ArrowUp')
  const grip = page.getByRole('button', { name: /^Move Receipt:/ })
  await grip.dragTo(page.locator('.piece[data-key="T-0001/Receipt"]'), { targetPosition: { x: 40, y: 4 } })
  const place = page.getByRole('spinbutton', { name: /^Place of Receipt among all pieces/ })
  await place.fill('')
  await place.press('Enter')
  await expect(place).toHaveValue('3')
  await place.fill('3')
  await place.press('Enter')
  await expect(page.locator('#read')).not.toHaveText(/Moving/)
  expect(words(company)).toEqual([])
})

// Break: let a piece be dropped on an epic, or send the board's place without its base.
test('an epic dragged above another goes to its place among all', async ({ company, page }) => {
  company.press = takes
  await tall(page)
  await company.open('/table.html')
  await page.getByRole('button', { name: /^Move Bus times:/ }).dragTo(page.locator('.epic').first(), { targetPosition: { x: 40, y: 4 } })
  await expect(page.locator('#read')).toHaveText('Moving T-0002: done')
  expect(words(company)).toEqual([{ says: 'place_task', task: 'T-0002', at: 1, base: 1 }])
})

// Break: send the place as a text, or no ✕ for a place set by hand.
test('a piece gets a place of its own among all, and gives it back', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const place = page.getByRole('spinbutton', { name: /^Place of Receipt among all pieces/ })
  await expect(place).toHaveValue('3')
  await place.fill('1')
  await place.press('Enter')
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  await page.getByRole('button', { name: /^Give Seeds by weight back/ }).click()
  await expect(page.locator('#read')).toHaveText('Moving Basket: done')
  expect(words(company)).toEqual([
    { says: 'set_row', task: 'T-0001', row: 'Receipt', at: 1, base: 1 },
    { says: 'unset_row', task: 'T-0001', row: 'Basket', base: 1 },
  ])
})

// Breaks: send the place on the page in place of co's, for an epic or for a piece.
test('a move counts places as co does, over what the page leaves out too', async ({ company, page }) => {
  company.press = takes
  const [shop, bus] = company.table!.epics
  // The first place of each order is one that the page does not show.
  for (const one of [shop!, bus!, ...shop!.rows]) one.place += 1
  await tall(page)
  await company.open('/table.html')
  await page.getByRole('button', { name: /^Move Garden shop:/ }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#read')).toHaveText('Moving T-0001: done')
  await page.getByRole('button', { name: /^Move Days without delivery:/ }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#read')).toHaveText('Moving Calendar: done')
  await page.getByRole('button', { name: /^Move Receipt:/ }).dragTo(page.locator('.piece[data-key="T-0001/Calendar"]'), { targetPosition: { x: 40, y: 4 } })
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  expect(words(company)).toEqual([
    { says: 'place_task', task: 'T-0001', at: 3, base: 1 },
    { says: 'place_row', task: 'T-0001', row: 'Calendar', at: 3, base: 0 },
    { says: 'place_row', task: 'T-0001', row: 'Receipt', at: 2, base: 0 },
  ])
})

// Break: send the place among all at each step of the arrows.
test('the arrows in the place among all send it once, when he leaves the field', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const place = page.getByRole('spinbutton', { name: /^Place of Receipt among all pieces/ })
  await place.focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(place).toHaveValue('1')
  await expect(page.locator('#read')).not.toHaveText(/Moving/)
  await place.blur()
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  expect(words(company)).toEqual([{ says: 'set_row', task: 'T-0001', row: 'Receipt', at: 1, base: 1 }])
})

// Break: draw what came while he was in the place among all only when he leaves the comment's field.
test('a table that came while the place among all had the keyboard is drawn once he leaves it', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const place = page.getByRole('spinbutton', { name: /^Place of Receipt among all pieces/ })
  await place.fill('1')
  await place.press('Enter')
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  company.table!.epics[0]!.rows[0]!.plain!.what = 'Drawn anew'
  await moves(company, 'store')
  await expect(page.locator('#read')).toHaveText(/^Read/)
  await expect(page.locator('.piece .what').first()).not.toHaveText('Drawn anew')
  await place.blur()
  await expect(page.locator('.piece .what').first()).toHaveText('Drawn anew')
})

// Break: keep a refused place among all in the field.
test('a refused place among all goes back to the one that holds', async ({ company, page }) => {
  company.press = () => ({ refused: 'Somebody moved it.' })
  await company.open('/table.html')
  const place = page.getByRole('spinbutton', { name: /^Place of Receipt among all pieces/ })
  await place.fill('1')
  await place.press('Enter')
  await expect(page.locator('#lost')).toHaveText('NOT done: Somebody moved it.')
  await expect(place).toHaveValue('3')
})

// Breaks: let the cancelled piece leave its place, so the next one's Cancel slides under the pointer; or let Take back take a press as it comes.
test('a second press where Cancel stood takes nothing until what stands there now stood still', async ({ company, page }) => {
  company.press = takes
  await page.clock.install()
  await company.open('/table.html')
  const cancel = page.getByRole('button', { name: 'Cancel Seeds by weight' })
  await cancel.scrollIntoViewIfNeeded()
  await page.clock.runFor(SETTLES)
  const box = (await cancel.boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.click(x, y)
  await expect(page.locator('#read')).toHaveText('Cancelling Basket: done')
  const [epic] = company.table!.epics
  const [row] = epic!.rows.splice(epic!.rows.findIndex(({ id }) => id === 'Basket'), 1)
  epic!.cancelled.unshift({ key: row!.key, id: row!.id, label: row!.label, points: row!.points, plain: row!.plain, at: '2026-12-26T05:00:00Z', word: 'W-0010' })
  await moves(company, 'store')
  const basket = page.locator('.piece[data-key="T-0001/Basket"]')
  await expect(basket.locator('.tag')).toHaveText('cancelled')
  await expect(page.locator('#read')).toHaveText(/^Read/)
  // The piece stands where it stood; what came or moved under the pointer takes no press yet.
  expect(await page.locator('.epic').first().locator('.piece').evaluateAll((all) => all.map((one) => one.getAttribute('data-key')))).toEqual(['T-0001/Calendar', 'T-0001/Basket', 'T-0001/Receipt', 'T-0001/Search'])
  await page.mouse.click(x, y)
  await expect(page.locator('#read')).toHaveText(/^Read/)
  await page.clock.runFor(SETTLES)
  await basket.getByRole('button', { name: 'Take back' }).click()
  await expect(page.locator('#read')).toHaveText('Taking Basket back: done')
  expect(words(company)).toEqual([{ says: 'cancel', task: 'T-0001', row: 'Basket' }, { says: 'undo', word: 'W-0010' }])
})

// Break: compare a place among all with the one drawn last, which waits while the field has the keyboard.
test('a place among all set back to where it stood before is sent', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const place = page.getByRole('spinbutton', { name: /^Place of Receipt among all pieces/ })
  await place.fill('1')
  await place.press('Enter')
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  company.table!.epics[0]!.rows.find(({ id }) => id === 'Receipt')!.global = 1
  await moves(company, 'store')
  await expect(page.locator('#read')).toHaveText(/^Read/)
  await place.fill('3')
  await place.press('Enter')
  await expect(page.locator('#read')).toHaveText('Moving Receipt: done')
  expect(words(company)).toEqual([
    { says: 'set_row', task: 'T-0001', row: 'Receipt', at: 1, base: 1 },
    { says: 'set_row', task: 'T-0001', row: 'Receipt', at: 3, base: 1 },
  ])
})

/** Gives each row the place it stands at. */
function numbered({ epics }: Table) {
  for (const { rows } of epics) rows.forEach((row, at) => { row.place = at + 1 })
  epics.flatMap(({ rows }) => rows).forEach((row, at) => { row.global = at + 1 })
}

/** Moves a row of the first epic to its cancelled ones, as co does once it took the cancel. */
function cancelled(company: { table: Table | undefined }, id: string, word: string) {
  const [epic] = company.table!.epics
  const [row] = epic!.rows.splice(epic!.rows.findIndex((one) => one.id === id), 1)
  epic!.cancelled.unshift({ key: row!.key, id: row!.id, label: row!.label, points: row!.points, plain: row!.plain, at: '2026-12-26T05:00:00Z', word })
}

// Breaks: count a cancelled piece's place among the open ones alone, or note it only once the answer came.
test('cancelled pieces stay where they stood, also where the table comes before the answer', async ({ company, page }) => {
  /** Lets the cancel's answer come. */
  let answer = () => {}
  company.press = (sent) => (sent.send === 'word' ? new Promise((done) => (answer = () => done(takes(sent)))) : takes(sent))
  await page.clock.install()
  await company.open('/table.html')
  const all = page.locator('.epic').first().locator('.piece')
  const keys = () => all.evaluateAll((these) => these.map((one) => one.getAttribute('data-key')))
  await expect(all).toHaveCount(4)
  const before = await keys()
  for (const [id, word] of [['Calendar', 'W-0010'], ['Receipt', 'W-0011']] as const) {
    await page.clock.runFor(SETTLES)
    await page.locator(`.piece[data-key="T-0001/${id}"] .cancel`).click()
    await expect(page.locator('#read')).toHaveText(`Cancelling ${id}…`)
    cancelled(company, id, word)
    await moves(company, 'store')
    await expect(page.locator(`.piece[data-key="T-0001/${id}"] .tag`)).toHaveText('cancelled')
    expect(await keys()).toEqual(before)
    answer()
    await expect(page.locator('#read')).toHaveText(`Cancelling ${id}: done`)
  }
  expect(await keys()).toEqual(before)
})

// Breaks: draw an epic only for its open pieces with the words, or leave the cancelled ones out of the filter.
test('the filter keeps an epic for the cancelled pieces it draws', async ({ company, page }) => {
  company.press = takes
  await page.clock.install()
  await company.open('/table.html')
  await page.getByLabel('Filter').fill('voucher')
  await expect(page.locator('#epics')).toHaveText('Nothing has these words.')
  await page.getByLabel('Cancelled', { exact: true }).check()
  await expect(page.locator('.piece')).toHaveCount(1)
  await expect(page.locator('.piece[data-key="T-0001/Voucher"] .tag')).toHaveText('cancelled')
  await page.getByLabel('Cancelled', { exact: true }).uncheck()
  await page.getByLabel('Filter').fill('grams of a seed')
  // The filter moved Cancel: it takes a press once it stood still.
  await page.clock.runFor(SETTLES)
  await page.getByRole('button', { name: 'Cancel Seeds by weight' }).click()
  await expect(page.locator('#read')).toHaveText('Cancelling Basket: done')
  cancelled(company, 'Basket', 'W-0010')
  await moves(company, 'store')
  await expect(page.locator('.piece[data-key="T-0001/Basket"] .tag')).toHaveText('cancelled')
})

// Break: keep the first piece in sight still after a move, also when that is the moved one.
test('after a drop the moved piece comes in sight beside the one it went beside', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const [calendar, basket] = ['Calendar', 'Basket'].map((id) => page.locator(`.piece[data-key="T-0001/${id}"]`))
  await basket!.scrollIntoViewIfNeeded()
  const { height } = (await basket!.boundingBox())!
  await page.getByRole('button', { name: /^Move Days without delivery:/ }).dragTo(basket!, { targetPosition: { x: 40, y: height - 4 } })
  await expect(page.locator('#read')).toHaveText('Moving Calendar: done')
  const was = (await calendar!.boundingBox())!.y
  const [epic] = company.table!.epics
  const [first, second] = epic!.rows
  epic!.rows.splice(0, 2, { ...second!, place: 1 }, { ...first!, place: 2 })
  epic!.base++
  await moves(company, 'store')
  await expect(page.locator('.epic').first().locator('.piece').first()).toHaveAttribute('data-key', 'T-0001/Basket')
  const now = { calendar: (await calendar!.boundingBox())!, basket: (await basket!.boundingBox())! }
  expect(now.calendar.y).toBeCloseTo(now.basket.y + now.basket.height, 0)
  expect(Math.abs(now.calendar.y - was)).toBeGreaterThan(now.basket.height / 2)
  await expect(calendar!).toBeInViewport()
})

/** How much of a piece lies between its epic's head, under the bar, and the window's end, of 1. */
const inSight = (piece: Locator) => piece.evaluate((node) => {
  const { top, bottom, height } = node.getBoundingClientRect()
  const from = document.querySelector('.table-bar')!.getBoundingClientRect().bottom + document.querySelector('.epic > h2')!.getBoundingClientRect().height
  return (Math.min(bottom, innerHeight) - Math.max(top, from)) / Math.min(height, innerHeight - from)
})
/** The shop with so many pieces that no window holds them. */
function many(company: Company) {
  const [shop] = company.table!.epics
  const one = shop!.rows[3]!
  shop!.rows = Array.from({ length: 24 }, (_, i) => ({ ...one, key: `T-0001/P${i + 1}`, id: `P${i + 1}`, label: `Part ${i + 1}` }))
  numbered(company.table!)
  return shop!
}

// Break: keep the one it went above where it stood, whatever that leaves of the moved one.
test('a piece dragged above the first one in sight stands whole under the heads', async ({ company, page }) => {
  company.press = takes
  const shop = many(company)
  await company.open('/table.html')
  const [goal, moved] = ['P10', 'P11'].map((id) => page.locator(`.piece[data-key="T-0001/${id}"]`))
  await underHeads(goal!)
  await page.getByRole('button', { name: /^Move Part 11:/ }).dragTo(goal!, { targetPosition: { x: 40, y: 4 } })
  await expect(page.locator('#read')).toHaveText('Moving P11: done')
  const [ten, eleven] = shop.rows.slice(9, 11)
  shop.rows.splice(9, 2, { ...eleven!, place: 10 }, { ...ten!, place: 11 })
  shop.base++
  await moves(company, 'store')
  await expect(page.locator('.epic').first().locator('.piece').nth(9)).toHaveAttribute('data-key', 'T-0001/P11')
  await expect.poll(() => inSight(moved!)).toBeGreaterThan(0.98)
})

/** Scrolls the window so that a piece stands right below its epic's head. */
const underHeads = (piece: Locator) => piece.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top -
  document.querySelector('.table-bar')!.getBoundingClientRect().bottom - document.querySelector('.epic > h2')!.getBoundingClientRect().height))
/** Part 11 goes right above Part 10, as co writes it. */
function above(shop: Table['epics'][number]) {
  const [ten, eleven] = shop.rows.slice(9, 11)
  shop.rows.splice(9, 2, { ...eleven!, place: 10 }, { ...ten!, place: 11 })
  shop.base++
}

// Breaks: take the next table for the one with his move; or scroll to the piece where it still stands.
test('a dropped piece stands whole in sight, though another change came before it', async ({ company, page }) => {
  company.press = takes
  const shop = many(company)
  await company.open('/table.html')
  const [goal, moved] = ['P10', 'P11'].map((id) => page.locator(`.piece[data-key="T-0001/${id}"]`))
  await underHeads(goal!)
  await page.getByRole('button', { name: /^Move Part 11:/ }).dragTo(goal!, { targetPosition: { x: 40, y: 4 } })
  await expect(page.locator('#read')).toHaveText('Moving P11: done')
  // The drag scrolled while it was near the edge: now nothing above the goal is in sight.
  await underHeads(goal!)
  const was = (await goal!.boundingBox())!.y
  shop.rows[12]!.plain = { ...shop.rows[12]!.plain!, what: 'Changed by another' }
  await moves(company, 'store')
  await expect(page.getByRole('button', { name: 'Changed by another', exact: true })).toHaveCount(1)
  expect((await goal!.boundingBox())!.y).toBeCloseTo(was, 0)
  above(shop)
  await moves(company, 'store')
  await expect(page.locator('.epic').first().locator('.piece').nth(9)).toHaveAttribute('data-key', 'T-0001/P11')
  await expect.poll(() => inSight(moved!)).toBeGreaterThan(0.98)
})

// Break: await a refused move still, so that the page goes to the piece once another puts it there.
test('a refused drop scrolls nothing later', async ({ company, page }) => {
  company.press = () => ({ refused: 'The order changed.' })
  const shop = many(company)
  await company.open('/table.html')
  const goal = page.locator('.piece[data-key="T-0001/P10"]')
  await underHeads(goal)
  await page.getByRole('button', { name: /^Move Part 11:/ }).dragTo(goal, { targetPosition: { x: 40, y: 4 } })
  await expect(page.locator('#lost')).toHaveText('NOT done: The order changed.')
  const last = page.locator('.piece[data-key="T-0001/P24"]')
  await underHeads(last)
  const was = (await last.boundingBox())!.y
  above(shop)
  await moves(company, 'store')
  await expect(page.locator('.epic').first().locator('.piece').nth(9)).toHaveAttribute('data-key', 'T-0001/P11')
  expect((await last.boundingBox())!.y).toBeCloseTo(was, 0)
  await expect(page.locator('#lost')).toHaveText('NOT done: The order changed.')
})

// Break: draw what others changed before co has the move of the arrows.
test('a piece moved by an arrow stays there while another change comes', async ({ company, page }) => {
  company.press = takes
  const shop = many(company)
  await company.open('/table.html')
  const order = () => page.locator('.epic').first().locator('.piece').evaluateAll((all) => all.slice(9, 11).map((one) => (one as HTMLElement).dataset.key))
  await page.getByRole('button', { name: /^Move Part 11:/ }).focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('#read')).toHaveText('Moving P11: done')
  shop.rows[12]!.plain = { ...shop.rows[12]!.plain!, what: 'Changed by another' }
  await moves(company, 'store')
  await expect(page.locator('#read')).toHaveText(/^Read /)
  expect(await order()).toEqual(['T-0001/P11', 'T-0001/P10'])
  above(shop)
  await moves(company, 'store')
  await expect(page.getByRole('button', { name: 'Changed by another', exact: true })).toHaveCount(1)
  expect(await order()).toEqual(['T-0001/P11', 'T-0001/P10'])
})

// Breaks: move the piece without the window; or lose it at the drawing that follows.
test('a piece moved by many arrows stays in sight, once it is sent too', async ({ company, page }) => {
  company.press = takes
  const shop = many(company)
  await company.open('/table.html')
  const moved = page.locator('.piece[data-key="T-0001/P2"]')
  await page.getByRole('button', { name: /^Move Part 2:/ }).focus()
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('ArrowDown')
    expect(await inSight(moved)).toBeGreaterThan(0.98)
  }
  await expect(page.locator('#read')).toHaveText('Moving P2: done')
  const [two] = shop.rows.splice(1, 1)
  shop.rows.splice(16, 0, two!)
  shop.rows.forEach((row, i) => { row.place = i + 1 })
  shop.base++
  await moves(company, 'store')
  await expect(moved.locator('.place b')).toHaveText('17')
  await expect.poll(() => inSight(moved)).toBeGreaterThan(0.98)
  await page.getByRole('button', { name: /^Move Part 2:/ }).focus()
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('ArrowUp')
    expect(await inSight(moved)).toBeGreaterThan(0.98)
  }
})

// Break: let the reading that follows a refusal, since co writes the refused word down, say its time in its place.
test('a refusal outlives the readings after it, until he closes it or presses again', async ({ company, page }) => {
  let refused: string | undefined = 'Somebody moved it.'
  company.press = (sent) => (refused ? { refused } : takes(sent))
  await company.open('/table.html')
  const reads = async (label: string) => {
    company.table!.epics[1]!.rows[0]!.plain!.what = label
    await moves(company, 'store')
    await expect(page.locator('.piece .what', { hasText: label })).toHaveCount(1)
  }
  const cancel = page.getByRole('button', { name: 'Cancel Seeds by weight' })
  await cancel.click()
  await expect(page.locator('#lost')).toHaveText('NOT done: Somebody moved it.')
  await reads('Read once')
  await reads('Read twice')
  await expect(page.locator('#lost')).toHaveText('NOT done: Somebody moved it.')
  await page.getByRole('button', { name: 'Close the message' }).click()
  await expect(page.locator('#lost')).toBeHidden()
  await reads('Read after it')
  await expect(page.locator('#read')).toHaveText(/^Read /)
  await cancel.click()
  await expect(page.locator('#lost')).toHaveText('NOT done: Somebody moved it.')
  refused = undefined
  await cancel.click()
  await expect(page.locator('#read')).toHaveText('Cancelling Basket: done')
  await expect(page.locator('#lost')).toBeHidden()
})

// Break: send each arrow press at once, counted from the last read.
test('quick arrow presses each count, and one place goes once he stops', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const grip = page.getByRole('button', { name: /^Move Days without delivery:/ })
  await grip.focus()
  for (const _ of [1, 2, 3]) await page.keyboard.press('ArrowDown')
  await expect(page.locator('.epic').first().locator('.piece').last()).toHaveAttribute('data-key', 'T-0001/Calendar')
  await expect(grip).toBeFocused()
  await expect(page.locator('#read')).toHaveText('Moving Calendar: done')
  expect(words(company)).toEqual([{ says: 'place_row', task: 'T-0001', row: 'Calendar', at: 4, base: 0 }])
})

// Break: draw an answer that comes between arrow presses.
test('arrow presses add up across an answer that comes between them', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const grip = page.getByRole('button', { name: /^Move Days without delivery:/ })
  await grip.focus()
  await page.keyboard.press('ArrowDown')
  const read = page.waitForResponse(/answers\/page\.stream/)
  company.table!.epics[0]!.rows[1]!.stage = 'ready_to_merge'
  await moves(company, 'store')
  await read
  await page.evaluate(() => new Promise(requestAnimationFrame))
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#read')).toHaveText('Moving Calendar: done')
  expect(words(company)).toEqual([{ says: 'place_row', task: 'T-0001', row: 'Calendar', at: 3, base: 0 }])
})

// Break: put Take back in the column where Cancel stood.
test('Take back comes elsewhere than where Cancel stood', async ({ company, page }) => {
  company.press = takes
  await page.clock.install()
  await company.open('/table.html')
  const cancel = page.getByRole('button', { name: 'Cancel Seeds by weight' })
  await cancel.scrollIntoViewIfNeeded()
  await page.clock.runFor(SETTLES)
  const was = (await cancel.boundingBox())!
  await cancel.click()
  await expect(page.locator('#read')).toHaveText('Cancelling Basket: done')
  cancelled(company, 'Basket', 'W-0010')
  await moves(company, 'store')
  const back = (await page.locator('.piece[data-key="T-0001/Basket"]').getByRole('button', { name: 'Take back' }).boundingBox())!
  const apart = back.x >= was.x + was.width || was.x >= back.x + back.width || back.y >= was.y + was.height || was.y >= back.y + back.height
  expect(apart).toBe(true)
})

// Break: let the refusal take a line of its own in the head.
test('a refusal pushes the table down not at all', async ({ company, page }) => {
  company.press = () => ({ refused: 'Basket has an open request: https://github.com/acme/site/pull/12, and another one that is open too' })
  await company.open('/table.html')
  const first = page.locator('.epic').first()
  const cancel = page.getByRole('button', { name: 'Cancel Seeds by weight' })
  await cancel.scrollIntoViewIfNeeded()
  const before = (await first.boundingBox())!.y
  await cancel.click()
  await expect(page.locator('#lost')).toContainText('NOT done: Basket has an open request')
  expect((await first.boundingBox())!.y).toBe(before)
})

// Break: let the refusal grow with its words, or take away the button that closes it.
test('a refusal of 6,000 letters leaves Cancel to press, and closes', async ({ company, page }) => {
  company.press = () => ({ refused: `Basket has an open request ${'and more words '.repeat(430)}` })
  await company.open('/table.html')
  await page.getByRole('button', { name: 'Cancel Seeds by weight' }).click()
  await expect(page.locator('#lost')).toContainText('NOT done: Basket has an open request')
  expect((await page.locator('#lost').boundingBox())!.height).toBeLessThan(page.viewportSize()!.height / 3)
  const cancel = page.locator('.piece .cancel').last()
  await cancel.scrollIntoViewIfNeeded()
  await cancel.click({ trial: true, timeout: 2000 })
  await page.getByRole('button', { name: 'Close the message' }).click()
  await expect(page.locator('#lost')).toBeHidden()
})

// Break: show a name that co leaves out as it comes.
test('a name co leaves out stands as the id', async ({ company, page }) => {
  const [epic] = company.table!.epics
  epic!.title = null
  epic!.rows[0]!.label = null
  epic!.rows[0]!.plain = null
  await company.open('/table.html')
  await expect(page.locator('.epic-head').first()).toHaveText(epic!.id)
  const piece = page.locator('.piece').first()
  await expect(piece.locator('.what')).toHaveText(epic!.rows[0]!.id)
  await expect(page.locator('body')).not.toContainText('null')
})

test('the table reads again when a mark moves, and says when it got no answer', async ({ company, page }) => {
  await company.open('/table.html')
  await expect(page.locator('.piece .what').first()).toHaveText(/^Customers see/)
  const table = company.table!
  table.epics[0]!.rows[0]!.stage = 'ready_to_merge'
  await moves(company, 'store')
  await expect(page.locator('.piece .tag').first()).toHaveText('ready to merge')
  company.table = undefined
  await moves(company, 'prs')
  await expect(page.locator('#lost')).toHaveText('The table did not load; it tries again by itself')
  // What was read stays.
  await expect(page.locator('.piece')).not.toHaveCount(0)
})

// Breaks: forget what the page holds, and each change brings the whole; or keep a piece that went.
test('a change brings what changed alone, and a piece that is done goes', async ({ company, page }) => {
  await company.open('/table.html')
  await expect(page.locator('#sum')).toHaveText(/^2 epics, 8 pieces/)
  const [shop] = company.table!.epics
  const [calendar, basket] = shop!.rows
  company.streamed = []
  basket!.stage = 'ready_to_merge'
  await moves(company, 'prs')
  await expect(page.locator(`.piece[data-key="${basket!.key}"] .tag`)).toHaveText('ready to merge')
  expect(company.streamed).toEqual([[`{"row":"${basket!.key}"}`]])

  shop!.rows = shop!.rows.filter((row) => row !== calendar)
  numbered(company.table!)
  await moves(company, 'store')
  await expect(page.locator(`.piece[data-key="${calendar!.key}"]`)).toHaveCount(0)
  await expect(page.locator('#sum')).toHaveText(/^2 epics, 7 pieces/)
  await expect(page.locator(`.piece[data-key="${basket!.key}"] .place b`)).toHaveText('1')
  expect(company.streamed[1]).toEqual(['"order"', '{"epic":"T-0001"}'])
})

test('the table loads none of the space, and stands first in the row of views', async ({ company, page }) => {
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  await company.open('/table.html')
  await expect(page.locator('.epic')).toHaveCount(2)
  expect(asked.filter((path) => /space|planet|three|main\.js|\.webp/.test(path))).toEqual([])
  // First in the row of views.
  await page.goto('http://page.test/')
  await expect(page.getByRole('navigation', { name: 'Views' }).getByRole('link').first()).toHaveText('Table')
  await expect(page.locator('#to-table')).toHaveAttribute('href', '/table.html')
})

test.describe('in the space', () => {
  test.use({ deep: true, viewport: { width: 900, height: 600 } })

  test('the window of the view leads to the table', async ({ company, page, isMobile }) => {
    test.skip(isMobile, 'the phone draws no space here, as in space.spec.ts')
    await company.open()
    await page.getByRole('button', { name: 'View', exact: true }).click()
    await page.locator('#sight').getByRole('link', { name: 'Table' }).click()
    await expect(page).toHaveURL('http://page.test/table.html')
    await expect(page.locator('.epic')).toHaveCount(2)
  })
})

/** Makes the first epic `length` pieces long, each a copy of its first under a name of its own; gives the last one's id. */
function long(table: Table, length = 40) {
  const [epic] = table.epics
  const [first] = epic!.rows
  epic!.rows = Array.from({ length }, (_, i) => ({ ...structuredClone(first!), id: `Bed${i + 1}`, key: `${epic!.id}/Bed${i + 1}`, label: `Bed ${i + 1}`, plain: null }))
  numbered(table)
  return `Bed${length}`
}

/**
 * A window so high that both ends of a drag stand in it. `dragTo` scrolls to a goal out of sight with the button held,
 * and a lift that comes before that scroll lets go over the dragged thing itself, which moves nothing.
 */
const tall = (page: Page) => page.setViewportSize({ width: page.viewportSize()!.width, height: 2000 })

/** The middle of what a locator finds. */
async function middle(of: Locator) {
  const box = (await of.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

// Breaks: scroll nothing at the edge, or go on past the end of the epic, where letting go sends nothing.
test('a piece dragged to the edge of the window goes to the end of its epic, and back to its start', async ({ company, page }) => {
  company.press = takes
  const last = long(company.table!)
  await company.open('/table.html')
  const from = await middle(page.getByRole('button', { name: /^Move Bed 2:/ }))
  const { height } = page.viewportSize()!
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, height - 2, { steps: 4 })
  const end = page.locator(`.piece[data-key="T-0001/${last}"]`)
  await expect(end).toHaveClass(/under/, { timeout: 15_000 })
  // It stops with its epic, at the window's edge.
  const bottom = async () => { const box = (await page.locator('.epic').first().boundingBox())!; return Math.abs(box.y + box.height - height) }
  await expect.poll(bottom).toBeLessThanOrEqual(1)
  await page.evaluate(() => new Promise((done) => setTimeout(done, 200)))
  expect(await bottom()).toBeLessThanOrEqual(1)
  await expect(end).toHaveClass(/under/)
  await page.mouse.move(from.x, 2, { steps: 4 })
  await expect(page.locator('.piece[data-key="T-0001/Bed1"]')).toHaveClass(/over/, { timeout: 15_000 })
  await page.mouse.move(from.x, height - 2, { steps: 4 })
  await expect(end).toHaveClass(/under/, { timeout: 15_000 })
  await expect.poll(bottom).toBeLessThanOrEqual(1)
  await page.mouse.up()
  await expect(page.locator('#read')).toHaveText('Moving Bed2: done')
  expect(words(company)).toEqual([{ says: 'place_row', task: 'T-0001', row: 'Bed2', at: 40, base: 0 }])
})

// Break: scroll near the edge also where the epic ends above it, which pulls the page back.
test('a drag at the edge scrolls nothing once the end of its epic is in sight', async ({ company, page }) => {
  const last = long(company.table!)
  await company.open('/table.html')
  await expect(page.locator('.piece')).toHaveCount(44)
  const { height } = page.viewportSize()!
  const epic = page.locator('.epic').first()
  await epic.evaluate((node, height) => scrollBy({ top: node.getBoundingClientRect().bottom - height + 100, behavior: 'instant' }), height)
  const from = await middle(page.getByRole('button', { name: new RegExp(`^Move Bed ${last.slice(3)}:`) }))
  const stood = await page.evaluate(() => scrollY)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, height - 2, { steps: 4 })
  await page.evaluate(() => new Promise((done) => setTimeout(done, 200)))
  expect(await page.evaluate(() => scrollY)).toBe(stood)
  await page.keyboard.press('Escape')
  await page.mouse.up()
})

// Break: send the place at Escape, or as the button comes up after it.
test('Escape ends a drag and sends nothing', async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const grip = page.getByRole('button', { name: /^Move Receipt:/ })
  await grip.scrollIntoViewIfNeeded()
  const from = await middle(grip)
  const to = await middle(page.locator('.piece[data-key="T-0001/Basket"]'))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, to.y, { steps: 3 })
  await expect(page.locator('.over, .under')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.locator('.over, .under, .dragging')).toHaveCount(0)
  await page.mouse.move(from.x, to.y + 2)
  await expect(page.locator('.over, .under')).toHaveCount(0)
  await page.mouse.up()
  // What is read once the button is up comes after any word that went.
  company.table!.epics[0]!.rows[2]!.points = 13
  await moves(company, 'store')
  await expect(page.locator('.piece[data-key="T-0001/Receipt"] .who')).toContainText('13 points')
  expect(words(company)).toEqual([])
})

// Breaks: send it as a piece's place, or without the board's base; or leave a refused number in the field.
test("an epic's number can be typed", async ({ company, page }) => {
  company.press = takes
  await company.open('/table.html')
  const place = page.getByLabel('Place of Bus times among all epics')
  await place.fill('1')
  await place.press('Enter')
  await expect(page.locator('#read')).toHaveText('Moving T-0002: done')
  expect(words(company)).toEqual([{ says: 'place_task', task: 'T-0002', at: 1, base: 1 }])
  company.press = () => ({ refused: 'the order moved' })
  await place.fill('7')
  await place.press('Enter')
  await expect(page.locator('#lost')).toContainText('the order moved')
  await expect(place).toHaveValue('1')
})

// Breaks: find a stage's name in the next step, in a title or in a longer stage's name; or say the sums as if all were shown.
test('the name of a stage finds the pieces at that stage alone, and the sums say how many are shown', async ({ company, page }) => {
  const [shop, bus] = company.table!.epics
  const [calendar, basket, receipt, search] = shop!.rows
  Object.assign(calendar!, { stage: 'in_review', next: 'live after the next version' })
  Object.assign(basket!, { stage: 'live', next: null })
  Object.assign(receipt!, { stage: 'unreleased', label: 'Delivery', plain: null, next: null })
  Object.assign(search!, { stage: 'stopped', next: 'in review once it goes on' })
  for (const row of bus!.rows) Object.assign(row, { stage: 'working', next: 'merged by nobody' })
  await company.open('/table.html')
  const find = page.getByLabel('Filter')
  const keys = () => page.locator('.piece').evaluateAll((all) => all.map((one) => (one as HTMLElement).dataset.key))
  for (const [words, row] of [['live', 'Basket'], ['In review', 'Calendar'], ['merged, waits for a version', 'Receipt']] as const) {
    await find.fill(words)
    await expect.poll(keys, words).toEqual([`T-0001/${row}`])
  }
  await expect(page.locator('#sum')).toContainText('2 epics, 1 shown of 8 pieces')
  await expect(page.locator('.sums')).toHaveText(/^1 shown of 4 pieces/)
  await find.fill('merged')
  await expect(page.locator('#epics')).toHaveText('Nothing has these words.')
  // A part of a stage's name is no word of a next step.
  await find.fill('in rev')
  await expect.poll(keys).toEqual(['T-0001/Calendar'])
  await find.fill('by nobody')
  await expect.poll(keys).toHaveLength(4)

  await find.fill('')
  await page.getByLabel('Stopped', { exact: true }).uncheck()
  await expect(page.locator('.piece')).toHaveCount(7)
  await expect(page.locator('.piece[data-key="T-0001/Search"]')).toHaveCount(0)
  await expect(page.locator('#sum')).toContainText('7 shown of 8 pieces')
  await find.fill('stopped')
  await expect.poll(keys).toEqual(['T-0001/Search'])
})

// Breaks: let the head scroll away with its pieces, or cover the bar or the place where it is typed.
test("an epic's head stays in sight while its pieces scroll, and closing it keeps it there", async ({ company, page }, info) => {
  long(company.table!)
  await company.open('/table.html')
  const head = page.locator('.epic > h2').first()
  await expect(page.locator('.piece')).toHaveCount(44)
  await page.evaluate(() => scrollTo(0, 2000))
  const bar = (await page.locator('.table-bar').boundingBox())!
  await expect.poll(async () => (await head.boundingBox())!.y).toBeCloseTo(bar.y + bar.height, 0)
  // The pieces that go by below it do not show through.
  expect(await head.evaluate((node) => getComputedStyle(node).backgroundColor)).toMatch(/^rgb\(/)
  await page.screenshot({ path: info.outputPath('stuck.png') })
  await head.locator('.epic-head').click()
  await expect(page.locator('.epic').first().locator('.piece')).toHaveCount(0)
  await expect(head).toBeInViewport()
  await expect(page.locator('.epic-head').nth(1)).toBeInViewport()
})

// Break: hold the piece that lies behind the bar and the epic's head, which grows out from under them.
test('what he reads stays where it is as a piece behind the heads grows', async ({ company, page }) => {
  const table = company.table!
  long(table)
  await company.open('/table.html')
  await expect(page.locator('.piece')).toHaveCount(44)
  const head = page.locator('.epic > h2').first()
  await page.evaluate(() => scrollTo(0, 2000))
  // The last pixels of one piece lie behind the epic's head, and the next begins right below it.
  const behind = await head.evaluate((node) => {
    const end = node.getBoundingClientRect().bottom
    const pieces = [...document.querySelectorAll('.piece')]
    const at = pieces.findIndex((piece) => piece.getBoundingClientRect().bottom > end)
    scrollBy({ top: pieces[at]!.getBoundingClientRect().bottom - end, behavior: 'instant' })
    return at
  })
  const reads = page.locator('.piece').nth(behind + 1)
  const stood = (await reads.boundingBox())!.y
  table.epics[0]!.rows[behind]!.next = 'a longer step '.repeat(40)
  await moves(company, 'store')
  await expect(page.locator('.piece').nth(behind)).toContainText('a longer step')
  expect(Math.abs((await reads.boundingBox())!.y - stood)).toBeLessThanOrEqual(1)
})

// Break: let the head take a press while words stand in the filter: it closes nothing then, and the page jumps to its epic.
test('while words stand in the filter an epic is neither closed nor moved by its head', async ({ company, page }) => {
  long(company.table!)
  await company.open('/table.html')
  await page.getByRole('searchbox', { name: 'Filter' }).fill('bed')
  await expect(page.locator('.piece')).toHaveCount(40)
  await page.evaluate(() => scrollTo(0, 2000))
  const head = page.locator('.epic-head').first()
  await expect(head).toBeDisabled()
  const stood = await page.evaluate(() => scrollY)
  // `click` would scroll to where the head stood before it stuck.
  const at = await middle(head)
  await page.mouse.click(at.x, at.y)
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect(await page.evaluate(() => scrollY)).toBe(stood)
  await page.getByRole('searchbox', { name: 'Filter' }).fill('')
  await expect(page.locator('.piece')).toHaveCount(44)
  await expect(head).toHaveAttribute('aria-expanded', 'true')
})

// Breaks: close the first epic alone, forget it at the next visit, or lose the epic he reads from sight.
test('one press closes all epics, and opens them', async ({ company, page }) => {
  long(company.table!)
  await company.open('/table.html')
  await expect(page.locator('.piece')).toHaveCount(44)
  await page.evaluate(() => scrollTo(0, 2000))
  await page.getByRole('button', { name: 'Close all' }).click()
  await expect(page.locator('.piece')).toHaveCount(0)
  await expect(page.locator('.epic-head').first()).toBeInViewport()
  await page.reload()
  await expect(page.locator('.epic')).toHaveCount(2)
  await expect(page.locator('.piece')).toHaveCount(0)
  await page.getByRole('button', { name: 'Open all' }).click()
  await expect(page.locator('.piece')).toHaveCount(44)
})

// Breaks: say a number alone, or set the comments against the title.
test('what is not shown says why, and the comments stand apart from the title', async ({ company, page }) => {
  const table = company.table!
  table.hidden = 4
  Object.assign(table.epics[0]!.rows[2]!, { plain: null, comments: 2 })
  await company.open('/table.html')
  await expect(page.locator('#sum')).toContainText('4 not shown: their words name something this page never shows')
  const piece = page.locator('.piece[data-key="T-0001/Receipt"]')
  const [title, talked] = [(await piece.locator('.what').boundingBox())!, (await piece.locator('.talked').boundingBox())!]
  expect(talked.x - (title.x + title.width) >= 6 || talked.y >= title.y + title.height).toBe(true)
})

// Break: keep the name, the sums or the stages in what stays.
test('on a phone what stays in sight takes at most 120 px', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const table = company.table!
  long(table)
  table.hidden = 4
  table.epics[0]!.title = 'The garden shop, its delivery days, its seeds by weight and all that customers ask of it'
  await company.open('/table.html')
  await expect(page.locator('.piece')).toHaveCount(44)
  await page.evaluate(() => scrollTo(0, 2000))
  const head = page.locator('.epic > h2').first()
  await expect.poll(async () => { const box = (await head.boundingBox())!; return box.y + box.height }).toBeLessThanOrEqual(120)
  await expect(head).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  // The filter keeps room for a word.
  expect((await page.getByRole('searchbox', { name: 'Filter' }).boundingBox())!.width).toBeGreaterThan(150)
  await page.screenshot({ path: info.outputPath('phone.png') })
})

// Break: draw what co could not read as if it were new.
test('a table that co can’t read says so and stays', async ({ company, page }) => {
  await company.open('/table.html')
  await expect(page.locator('.piece')).toHaveCount(8)
  const changes = company.changes.bind(company)
  company.changes = (known) => {
    const now = changes(known)
    return now && { ...now, topics: { table: { whole: false, set: [{ unread: 'table' }], gone: [] } } }
  }
  company.table!.epics[0]!.rows[0]!.stage = 'ready_to_merge'
  await moves(company, 'store')
  await expect(page.locator('#lost')).toHaveText('The table did not load; it tries again by itself')
  await expect(page.locator('.piece')).toHaveCount(8)
})

// Break: say that the table is read at a change alone.
test('a table that did not load says it is read once co answers, though nothing changed', async ({ company, page }) => {
  await page.clock.install()
  const { table } = company
  const changes = company.changes.bind(company)
  let asked = 0
  // The whole comes, the next ask has no answer, and the one after it has the whole again.
  company.changes = (known) => {
    company.table = ++asked === 2 ? undefined : table
    return changes(known)
  }
  await company.open('/table.html')
  await expect(page.locator('.piece')).toHaveCount(8)
  await page.clock.runFor(REST_MS)
  await expect(page.locator('#lost')).toHaveText('The table did not load; it tries again by itself')
  await page.clock.runFor(AGAIN_MS)
  await expect(page.locator('#read')).toHaveText(/^Read /)
  await expect(page.locator('#lost')).toBeHidden()
})

// Breaks: take the count from the table alone; or say nothing where what is new can't be read.
test('what is new at a piece follows the mail, and the table says when that can’t be read', async ({ company, page }) => {
  const mail = (unread: number) => ({ tasks: [{ task: 'T-0001', unread, rows: unread ? [{ row: 'Calendar', unread }] : [] }] })
  company.answers.mail = mail(2)
  await company.open('/table.html')
  const fresh = page.locator('.piece').first().locator('.talked .new')
  await expect(fresh).toHaveText('2 new')
  company.answers.mail = mail(0)
  await moves(company, 'mail')
  await expect(fresh).toHaveCount(0)
  delete company.answers.mail
  await moves(company, 'mail')
  await expect(page.locator('#read')).toHaveText(/^Read .*, but not what is new in the comments$/)
})

// Break: draw the button in the chat of the card alone.
test('a comment that nobody has read can be handed to the lead from the table', async ({ company, page }) => {
  company.press = (sent) => {
    if (sent.send === 'word') company.answers['page.talk'] = { entries: [talk()[0]!], next: null, hidden: 0 }
    return takes(sent)
  }
  const word = { ...talk()[0]!, to_lead: true, stands: { is: 'sent', to: null, since: '2026-05-04T09:00:00+00:00' } } as Said
  company.answers['page.talk'] = { entries: [word], next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  const ask = calendar.getByRole('button', { name: 'Ask the lead now' })
  await expect(ask).toBeVisible()
  // It takes a press once it stood still.
  await rest(page)
  await ask.click()
  await expect(ask).toHaveCount(0)
  expect(words(company)).toEqual([{ says: 'to_lead', word: 'W-0002' }])
})

// Break: tell the newest line alone, and a question after it stays new for good.
test('a question newer than the last line counts as seen with it', async ({ company, page }) => {
  const question: Said = { place: '3', day: '2026-05-04', at: '2026-05-04T10:00:00+00:00', kind: 'question', n: 5, by: 'lead-1', text: 'On Sundays?', row: 'Calendar' }
  company.answers['page.talk'] = { entries: [question, ...talk().reverse()], next: null, hidden: 0 }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['3'])
  // Alone it says where it stands, and counts as seen too.
  company.answers['page.talk'] = { entries: [{ ...question, place: '4' }], next: null, hidden: 0 }
  company.move('store')
  await expect(calendar.locator(SAID)).toHaveText(['A question waits for you on your list.'])
  await toEnd(calendar)
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual(['3', '4'])
})
