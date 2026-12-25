import type { Locator, Page } from '@playwright/test'
import type { Said, Talk } from '../page/answers.js'
import { joined } from '../page/talk/joined.js'
import { expect, rest, stopAt, test } from './open.js'
import { opened, page, said, writing } from './talk.js'

test('the chat opens over the card with all that was said, the newest last', async ({ company, page }, info) => {
  await page.clock.setFixedTime('2026-05-04T12:00:00Z')
  await company.open('/#task/T-0001')
  const talk = page.locator('#card .talk')
  const chat = page.getByRole('button', { name: 'Chat, 2 questions wait for you' })
  await expect(chat).toHaveText('2')
  await expect(talk).toHaveCount(0)
  await chat.click()
  await expect(talk.locator('li > p:first-child')).toHaveText([
    'I want a shop for seeds.',
    'They pay at the door.\nNo card, no account.',
    'acme/site/pull/12',
    'The calendar shows each open day. The shop\'s hours come from one list now.',
    'When can I see the calendar?',
    'The calendar is ready: acme/site/pull/12 has it.',
    'Print the day on the bill too.',
  ])
  await expect(talk.locator('.settled')).toHaveText(['Decision, replaced by P-0002A decision of yours that is hidden on this page P-0001', 'DecisionCustomers pay at the door.'])
  await expect(talk.locator('.log h3')).toHaveText(['1 May', '2 May', '4 May'])
  await expect(talk.getByText('Read by lead-1')).toBeAttached()
  await expect(talk.getByText('lead-1 hasn’t read it yet')).toBeAttached()
  expect(company.queries['page.talk']).toBe('?task=T-0001')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({ path: info.outputPath('talk.png') })
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(talk).toBeHidden()
  await expect(chat).toBeFocused()
})

test('the card of another task shows its own talk alone', async ({ company, page }) => {
  const talk = await opened(company, page)
  await expect(talk.locator('li:is(.yours, .theirs)')).toHaveCount(7)
  company.answers['page.talk'] = { entries: [{ ...said(1), text: 'Where do the buses stop?' }], next: null, hidden: 0 }
  await page.evaluate(() => { location.hash = 'task/T-0002' })
  await expect(page.getByRole('dialog', { name: 'Bus times' })).toBeVisible()
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(talk.locator('li > p:first-child')).toHaveText(['Where do the buses stop?'])
  expect(company.queries['page.talk']).toBe('?task=T-0002')
})

// Breaks: take one that nobody heard of for told; send him to the door for it, as a press does.
test('how far he read is told again where nobody heard of it, and the talk stays open meanwhile', async ({ company, page }) => {
  company.hears = false
  company.answers['page.waits']!.items = []
  await opened(company, page)
  await expect.poll(() => company.seen).toHaveLength(1)
  await page.waitForTimeout(300)
  await expect(page).toHaveURL(/#task/)
  company.hears = true
  company.move('store')
  await expect.poll(() => company.seen).toHaveLength(2)
  company.move('store')
  await page.waitForTimeout(300)
  expect(company.seen).toHaveLength(2)
})

test('a new sentence comes in by itself, and markup in it shows as text', async ({ company, page }) => {
  await opened(company, page)
  const lines = page.locator('#card .log li > p:first-child')
  await expect(lines).toHaveCount(7)
  const text = '<img src=x onerror=alert(1)><b>Seeds</b>'
  company.answers['page.talk']!.entries.unshift({ ...said(9), text })
  company.move('mail')
  await expect(lines).toHaveCount(8)
  await expect(page.locator('#card').getByText(text)).toBeVisible()
})

test('older sentences come by a press, and the reader keeps his place', async ({ company, page: tab }) => {
  // Without an open question the chat opens at its end.
  Object.assign(company.answers['page.waits']!, { items: [], blocked: [] })
  company.answers['page.talk'] = page(90, 41, 'p41')
  await opened(company, tab)
  const log = tab.getByRole('region', { name: 'What was said' })
  await expect(log.getByText('Sentence 90')).toBeInViewport()
  const first = log.getByText('Sentence 41', { exact: true })
  await first.scrollIntoViewIfNeeded()
  const before = await first.boundingBox()
  company.answers['page.talk'] = page(40, 1)
  await log.getByRole('button', { name: 'Earlier' }).evaluate((button: HTMLElement) => button.click())
  await expect(log.locator('li:is(.yours, .theirs)')).toHaveCount(90)
  expect(company.queries['page.talk']).toBe('?task=T-0001&before=p41')
  await expect(log.getByRole('button', { name: 'Earlier' })).toHaveCount(0)
  // The button over them went.
  expect(Math.abs((await first.boundingBox())!.y - before!.y)).toBeLessThan(80)
  await expect(first).toBeInViewport()
})

test('new entries go before those that are held', () => {
  const held = page(90, 1)
  expect(joined(page(92, 43, 'p43'), held)).toEqual(page(92, 1))
  // So many new ones that a gap would stand between them.
  expect(joined(page(200, 151, 'p151'), held)).toEqual(page(200, 151, 'p151'))
  // One that came late stands last among the newest, and the page held it nowhere.
  const late = { ...page(9, 6), entries: [...page(9, 7).entries, { ...said(6), place: 'p6b' }] }
  expect(joined(late, page(8, 3)).entries.map(({ place }) => place)).toEqual(['p9', 'p8', 'p7', 'p6b', 'p6', 'p5', 'p4', 'p3'])
  expect(joined(page(9, 7), page(5, 3)).entries.map(({ place }) => place)).toEqual(['p9', 'p8', 'p7'])
})

test('a talk without an answer says so and is read again', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  const { 'page.talk': talk } = company.answers
  delete company.answers['page.talk']
  await opened(company, page)
  await expect(page.locator('#card')).toContainText('The talk can’t be read right now.')
  // Else the page reads it again by itself, and the button is gone before the press.
  await stopAt(page, '2026-05-04T12:01:00Z', 'page.talk')
  await expect(page.locator('#card')).toContainText('The talk can’t be read right now.')
  company.answers['page.talk'] = talk
  await page.getByRole('button', { name: 'Read again' }).click()
  // The press may have scrolled the button into view, and an answer waits for the end of a scroll.
  await page.clock.runFor(400)
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(7)
  await page.clock.resume()
  // What was read stays when a later answer does not come.
  delete company.answers['page.talk']
  company.reads()
  company.move('mail')
  await expect.poll(() => company.reads()).toContain('page.talk')
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(7)
})

test('a script that does not load says so', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  await page.route('**/talk.js', (route) => route.abort())
  await page.evaluate(() => { location.hash = 'task/T-0001' })
  await expect(page.locator('#card')).toContainText('The card did not load.')
  await page.unroute('**/talk.js')
  await page.getByRole('button', { name: 'Load the page again' }).click()
  await expect(page.locator('#card')).toContainText('18 of 25 pieces done')
})

test('what may be shown has changed: the talk goes with the rest', async ({ company, page }) => {
  await opened(company, page)
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(7)
  company.answers['page.tasks']!.tasks.shift()
  company.move('unnamed')
  await expect(page.locator('#card')).toBeHidden()
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(0)
})

/** Break: leave the card that stands while the tasks are read anew. */
test('what may be shown has changed: no sentence stays while the answers are on their way', async ({ company, page }) => {
  await opened(company, page)
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(7)
  company.held['page.tasks'] = company.held['page.talk'] = new Promise(() => {})
  company.move('unnamed')
  await expect(page.locator('#card')).toContainText('Reading the task…')
  await expect(page.locator('#card li')).toHaveCount(0)
  await expect(page.locator('#card')).not.toContainText('Garden shop')
})

/** Break: leave the card that stands while the tasks are read anew. */
test('what may be shown has changed: an earlier sentence goes too', async ({ company, page: tab }) => {
  company.answers['page.talk'] = page(90, 41, 'p41')
  await opened(company, tab)
  const log = tab.locator('#card .log')
  await expect(log.getByText('Sentence 90')).toBeVisible()
  company.answers['page.talk'] = page(40, 1)
  await log.getByRole('button', { name: 'Earlier' }).click()
  await expect(log.getByText('Sentence 5', { exact: true })).toHaveCount(1)
  company.answers['page.talk'] = page(90, 41)
  company.move('unnamed')
  await expect(log.getByText('Sentence 5', { exact: true })).toHaveCount(0)
  await expect(log.getByText('Sentence 90')).toBeVisible()
  await expect(log.getByText('Sentence 5', { exact: true })).toHaveCount(0)
})

test.describe('nine hours ahead', () => {
  test.use({ timezoneId: 'Asia/Tokyo' })

  test('a sentence stands under the day of its own time', async ({ company, page: tab }) => {
    const moments = ['2026-05-04T23:30:00+00:00', '2026-05-04T03:00:00+00:00']
    const entries = moments.map((at, i) => ({ ...said(2 - i), at, day: '2026-05-04' }))
    company.answers['page.talk'] = { entries, next: null, hidden: 0 }
    await opened(company, tab)
    await expect(tab.locator('#card .log h3')).toHaveText(['4 May', '5 May'])
  })
})

test('the keyboard keeps its place when a sentence comes in', async ({ company, page: tab }) => {
  const talk = page(9, 5, 'p5')
  Object.assign(talk.entries[2], { text: 'See https://github.com/acme/site/pull/12' })
  company.answers['page.talk'] = talk
  await opened(company, tab)
  const lines = tab.locator('#card .log li:is(.yours, .theirs)')
  const earlier = tab.getByRole('button', { name: 'Earlier' })
  const link = lines.getByRole('link')
  for (const [n, place] of [earlier, link].entries()) {
    await place.focus()
    talk.entries.unshift(said(10 + n))
    company.move('mail')
    await expect(lines).toHaveCount(6 + n)
    await expect(place).toBeFocused()
  }
  company.answers['page.talk'] = page(4, 1, 'p1')
  await earlier.press('Enter')
  await expect(lines).toHaveCount(11)
  await expect(earlier).toBeFocused()
})

/** Break: `settle()` for `settle.anew()` in `stand`. */
test('in the moment a yes comes to stand in the chat it takes no tap, and then it does', async ({ company, page }) => {
  const at = (n: number, hour: string): Said => ({ ...said(n), day: '2026-05-04', at: `2026-05-04T${hour}:00Z` })
  company.answers['page.talk'] = { entries: Array.from({ length: 60 }, (_, i) => at(60 - i, i < 30 ? '11:00' : '08:00')), next: null, hidden: 0 }
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  await company.open('/#task/T-0001')
  await page.clock.runFor(1000)
  await page.clock.pauseAt('2026-05-04T12:01:00Z')
  const read = Promise.withResolvers<void>()
  company.held['page.talk'] = read.promise
  const { talk } = await writing(company, page, true)
  const yes = talk.locator('.asked').first().getByRole('button', { name: /^yes/ })
  const went = () => company.sent.map(({ send }) => send).filter((send) => send === 'ask' || send === 'word')
  await yes.click()
  await expect(page.locator('dialog.say')).toBeHidden()
  expect(went()).toEqual([])
  await page.clock.runFor(600)
  // It stood alone until then: what was said moves it to its place.
  read.resolve()
  await expect(page.getByText('Sentence 60', { exact: true })).toBeAttached()
  await expect(yes).toBeInViewport({ ratio: 1 })
  await yes.click()
  await page.clock.runFor(100)
  await expect(page.locator('dialog.say')).toBeHidden()
  expect(went()).toEqual([])
  await page.clock.runFor(500)
  // It has come again once the chat was closed.
  await page.locator('#card').getByRole('button', { name: 'Back' }).click()
  await expect(talk).toBeHidden()
  await page.locator('#card').getByRole('button', { name: /^Chat/ }).click()
  await yes.click()
  await expect(page.locator('dialog.say')).toBeHidden()
  expect(went()).toEqual([])
  await page.clock.runFor(600)
  await yes.click()
  await expect.poll(went).toEqual(['ask', 'word'])
})

// Breaks, each in turn: read in `show` of talk.js; leave `begun` out of `again`.
test('a card reads its chat once the chat opens', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  const chat = page.getByRole('button', { name: /^Chat/ })
  await expect(chat).toBeVisible()
  const reads = company.reads()
  company.move('store')
  await expect.poll(() => (reads.push(...company.reads()), reads.filter((name) => name === 'page.tasks').length)).toBeGreaterThan(1)
  expect(reads).not.toContain('page.talk')
  await chat.click()
  await expect(page.locator('#card .talk')).toContainText('Print the day')
})

// Breaks, each in turn, in `clear` of talk.js: leave out `digs?.abort()`; leave `digs` as it is.
test('earlier sentences of one chat that are still on their way hold up no other', async ({ company, page: tab }) => {
  company.answers['page.talk'] = page(60, 41, 'p41')
  const place = await opened(company, tab)
  const answer = Promise.withResolvers<void>()
  await expect(place.getByText('Sentence 60', { exact: true })).toBeVisible()
  company.held['page.talk'] = answer.promise
  await place.getByRole('button', { name: 'Earlier' }).click()
  await expect(place.getByRole('button', { name: 'Reading…' })).toBeVisible()
  delete company.held['page.talk']
  const ended = tab.waitForEvent('requestfailed', (one) => one.url().includes('before=p41'))
  await tab.evaluate(() => (location.hash = '#task/T-0002'))
  await ended
  await tab.getByRole('button', { name: /^Chat/ }).click()
  await expect(place.getByText('Sentence 60', { exact: true })).toBeAttached()
  const earlier = place.getByRole('button', { name: 'Earlier' })
  company.answers['page.talk'] = page(40, 21)
  await earlier.click()
  await expect(place.getByText('Sentence 21', { exact: true })).toBeAttached()
  answer.resolve()
})

/** How far up and down a finger still meets `one`, in px, once what it stands in has grown to its size. */
const reach = (one: Locator) =>
  one.evaluate(async (button) => {
    for (let round: Element | null = button; round; round = round.parentElement) await Promise.all(round.getAnimations().map(({ finished }) => finished))
    button.scrollIntoView({ block: 'center' })
    const { left, top, width, height } = button.getBoundingClientRect()
    const meets = (y: number) => button.contains(document.elementFromPoint(left + width / 2, y))
    let [from, to] = [top + height / 2, top + height / 2]
    while (meets(from - 1)) from--
    while (meets(to + 1)) to++
    return Math.round(to - from + 1)
  })

// Breaks, each in turn: leave `(pointer: coarse)` or `.gone::after` out of field.css, or `.aside .button::before` out of card.css.
test('a thumb meets what stands small in the chat', async ({ company, page, isMobile }) => {
  test.skip(!isMobile, 'a mouse needs less')
  company.file = () => 500
  await company.open('/#task/T-0001')
  expect.soft(await reach(page.locator('#card .aside').getByRole('button', { name: 'Later' }).first()), 'Later').toBeGreaterThanOrEqual(44)
  await page.getByRole('button', { name: /^Chat/ }).click()
  const talk = page.locator('#card .talk')
  const picker = page.waitForEvent('filechooser')
  await talk.getByRole('button', { name: 'Add files' }).click()
  await (await picker).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a line') })
  await expect(talk.locator('.field li')).toContainText('It did not arrive.')
  for (const name of ['Try again', 'Take out notes.txt']) expect.soft(await reach(talk.getByRole('button', { name, exact: true }).first()), name).toBeGreaterThanOrEqual(44)
  await page.screenshot({ path: test.info().outputPath('small.png') })
})

// Break: take `white-space` from `.log .files .name` in card.css.
test('a long file name is cut short beside its Save', async ({ company, page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  const said = company.answers['page.talk']!.entries[0]!
  if (said.kind !== 'word') throw new Error('no word')
  said.files = [{ sum: 's2', name: `${'a-plan-of-the-new-garden-'.repeat(5)}.txt`, kind: 'text', size: 1_234_567 }]
  const talk = await opened(company, page)
  const line = talk.locator('.files li', { hasText: 'a-plan-of-the-new-garden' })
  await line.scrollIntoViewIfNeeded()
  const save = line.getByRole('link', { name: /^Save/ })
  expect(await save.evaluate((one) => one.getClientRects().length)).toBe(1)
  expect(await save.evaluate((one) => { const words = document.createRange(); words.selectNodeContents(one); return words.getClientRects().length })).toBe(1)
  expect(await line.locator('.name').evaluate((one) => one.getClientRects().length && one.clientHeight / Number.parseFloat(getComputedStyle(one).lineHeight))).toBeLessThan(1.5)
  await expect(line).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: test.info().outputPath('long.png') })
})
