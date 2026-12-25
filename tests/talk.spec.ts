import type { Locator, Page } from '@playwright/test'
import type { Said, Sent, Stands, Talk } from '../page/answers.js'
import { joined } from '../page/talk.js'
import { type Company, expect, rest, stopAt, test } from './open.js'

const said = (n: number): Extract<Said, { kind: 'said' }> => ({ place: `p${n}`, day: '2026-05-01', at: null, kind: 'said', text: `Sentence ${n}`, settled: [] })
/** The sentences from the newest number down to the oldest. */
const page = (newest: number, oldest: number, next: string | null = null): Talk => ({
  entries: Array.from({ length: newest - oldest + 1 }, (_, i) => said(newest - i)),
  next,
  hidden: 0,
})

/** The card of a task with its talk open. @param stands whether the card stands already */
async function opened(company: Company, page: Page, task = 'T-0001', stands = false) {
  if (!stands) await company.open(`/#task/${task}`)
  await page.getByRole('button', { name: /^Chat/ }).click()
  return page.locator('#card .talk')
}

test('the chat opens over the card with all that was said, the newest last', async ({ company, page }, info) => {
  await page.clock.setFixedTime('2026-05-04T12:00:00Z')
  await company.open('/#task/T-0001')
  const talk = page.locator('#card .talk')
  const chat = page.getByRole('button', { name: 'Chat, 2 questions wait on you' })
  await expect(chat).toHaveText('2')
  await expect(talk).toHaveCount(0)
  await chat.click()
  await expect(talk.locator('li > p:first-child')).toHaveText([
    'I want a shop for seeds.',
    'They pay at the door.\nNo card, no account.',
    'acme/site/pull/12',
    'When can I see the calendar?',
    'The calendar is ready: acme/site/pull/12 has it.',
    'Print the day on the bill too.',
  ])
  await expect(talk.locator('.settled')).toHaveText(['Decision, replaced by P-0002P-0001, not shown here', 'DecisionCustomers pay at the door.'])
  await expect(talk.locator('.log h3')).toHaveText(['1 May', '2 May', '4 May'])
  await expect(talk.getByText('Read by lead-1')).toBeAttached()
  await expect(talk.getByText('Nobody has read it yet, it waits for lead-1')).toBeAttached()
  expect(company.queries['page.talk']).toBe('?task=T-0001')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({ path: info.outputPath('talk.png') })
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(talk).toBeHidden()
  await expect(chat).toBeFocused()
})

test('a sentence says what its reader waits for', async ({ company, page }) => {
  await page.clock.setFixedTime('2026-05-04T12:00:00Z')
  const [first, second] = company.answers['page.talk']!.entries.filter(({ kind }) => kind === 'word')
  if (first?.kind !== 'word' || second?.kind !== 'word') throw new Error('two words stand there')
  Object.assign(first.readers[0], { read: true, until: 'https://github.com/acme/site/pull/12' })
  first.stands = { is: 'taken', by: 'lead-1', role: 'team-lead', since: null }
  second.readers[0].until = '2026-05-05T10:00:00+00:00'
  const talk = await opened(company, page)
  await expect(talk).toContainText('lead-1 has it, waits for https://github.com/acme/site/pull/12')
  await expect(talk).toContainText(/Read by lead-1, waits until 5 May, \d\d:00/)
})

test('the card of another task shows its own talk alone', async ({ company, page }) => {
  const talk = await opened(company, page)
  await expect(talk.locator('li:is(.yours, .theirs)')).toHaveCount(6)
  company.answers['page.talk'] = { entries: [{ ...said(1), text: 'Where do the buses stop?' }], next: null, hidden: 0 }
  await page.evaluate(() => { location.hash = 'task/T-0002' })
  await expect(page.getByRole('dialog', { name: 'Bus times' })).toBeVisible()
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(talk.locator('li > p:first-child')).toHaveText(['Where do the buses stop?'])
  expect(company.queries['page.talk']).toBe('?task=T-0002')
})

// Break: draw every entry, and the whole talk stays empty.
test('an entry of a kind that the page does not know is left out, and all others stand', async ({ company, page }) => {
  const { entries } = company.answers['page.talk']!
  const later = (place: string) => ({ place, day: '2026-05-04', at: '2026-05-04T08:30:00+00:00', kind: 'later' }) as unknown as Said
  entries.splice(1, 0, later('2026-05-04T08:30:00/one'))
  entries.unshift(later('2026-05-04T23:00:00/two'))
  const talk = await opened(company, page)
  await expect(talk.locator('li:is(.yours, .theirs)')).toHaveCount(6)
  await expect(talk).toContainText('Print the day on the bill too.')
})

// Breaks: tell of the newest entry that is drawn, and one that the page does not know stays new for good; tell without a look at how far he scrolled; or tell of each look.
test('the talk is read once its end was seen, down to its newest entry, and once', async ({ company, page: tab }) => {
  const { place, log, says } = await read(company, tab, 40)
  const end = () => log.evaluate((log) => log.scrollTo(0, log.scrollHeight))
  // It opens at the question that waits longest, above its end.
  await tab.waitForTimeout(300)
  expect(company.seen).toEqual([])
  await end()
  await expect.poll(() => company.seen).toEqual([{ send: 'seen', task: 'T-0001', place: 'p40' }])
  await log.hover()
  await tab.mouse.wheel(0, -600)
  await expect.poll(() => log.evaluate((log) => log.scrollHeight - log.scrollTop - log.clientHeight)).toBeGreaterThan(50)
  const unknown = { ...later(51), place: 'p52', kind: 'later' } as unknown as Said
  says(unknown, { ...later(50), place: 'p51' })
  await expect(log.getByText('Sentence 50')).toBeAttached()
  await tab.waitForTimeout(300)
  expect(company.seen).toHaveLength(1)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  await end()
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual([expect.any(String), 'p52'])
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

// Break: leave a kind out of `KINDS`, or draw the question, and it stands there twice.
test('what a member tells him and what was merged stand in the talk, a question only with its buttons', async ({ company, page }) => {
  const at = { day: '2026-05-04', at: '2026-05-04T09:30:00+00:00' }
  company.answers['page.talk']!.entries.unshift(
    { ...at, place: '2026-05-04T09:30:00/4', kind: 'note', by: 'dev-1', text: null },
    { ...at, place: '2026-05-04T09:30:00/3', kind: 'note', by: 'dev-1', text: 'The bill prints twice as fast.' },
    { ...at, place: '2026-05-04T09:30:00/2', kind: 'merged', prs: ['https://github.com/acme/site/pull/12', 'https://github.com/acme/site/pull/14'] },
    { ...at, place: '2026-05-04T09:30:00/1', kind: 'question', n: 5, by: 'lead-1', text: 'Offer delivery on Sundays?' },
  )
  const talk = await opened(company, page)
  await expect(talk.locator('.theirs')).toContainText([/The calendar is ready/, /^acme\/site\/pull\/12 acme\/site\/pull\/14Merged · /, /^The bill prints twice as fast\.dev-1 · /, /^A note that is not shown here/])
  await expect(talk.getByText('Offer delivery on Sundays?')).toHaveCount(1)
})

test('a new sentence comes in by itself, and markup in it shows as text', async ({ company, page }) => {
  await opened(company, page)
  const lines = page.locator('#card .log li > p:first-child')
  await expect(lines).toHaveCount(6)
  const text = '<img src=x onerror=alert(1)><b>Seeds</b>'
  company.answers['page.talk']!.entries.unshift({ ...said(9), text })
  company.move('mail')
  await expect(lines).toHaveCount(7)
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
  await expect(page.locator('#card')).toContainText('The talk has no answer now.')
  // Else the page reads it again by itself, and the button is gone before the press.
  await stopAt(page, '2026-05-04T12:01:00Z', 'page.talk')
  await expect(page.locator('#card')).toContainText('The talk has no answer now.')
  company.answers['page.talk'] = talk
  await page.getByRole('button', { name: 'Read again' }).click()
  // The press may have scrolled the button into view, and an answer waits for the end of a scroll.
  await page.clock.runFor(400)
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(6)
  await page.clock.resume()
  // What was read stays when a later answer does not come.
  delete company.answers['page.talk']
  company.reads()
  company.move('mail')
  await expect.poll(() => company.reads()).toContain('page.talk')
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(6)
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
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(6)
  company.answers['page.tasks']!.tasks.shift()
  company.move('unnamed')
  await expect(page.locator('#card')).toBeHidden()
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(0)
})

/** Break: leave the card that stands while the tasks are read anew. */
test('what may be shown has changed: no sentence stays while the answers are on their way', async ({ company, page }) => {
  await opened(company, page)
  await expect(page.locator('#card .log li:is(.yours, .theirs)')).toHaveCount(6)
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

const about = (company: Company) => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent] : []))

/** The talk of a task in a company that writes each word down, with the field below it. */
async function writing(company: Company, page: Page, stands = false) {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'About Garden shop: a line', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0009', sentence: 'About Garden shop: a line', undoable: false } }
  }
  const talk = await opened(company, page, 'T-0001', stands)
  return { talk, text: talk.getByRole('textbox', { name: 'Write here' }), send: talk.getByRole('button', { name: 'Send', exact: true }) }
}

test('what is typed below the talk goes out about its task, and the talk is read anew', async ({ company, page }, info) => {
  const { talk, text, send } = await writing(company, page)
  await expect(talk.locator('.log > ul > li:is(.yours, .theirs)').last()).toContainText('Print the day')
  await expect(send).toBeDisabled()
  await text.fill('The button is off')
  const picker = page.waitForEvent('filechooser')
  await talk.getByRole('button', { name: 'Add files' }).click()
  await (await picker).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a line') })
  await expect(talk.locator('.field li')).toContainText('6 bytes')
  await page.screenshot({ path: info.outputPath('write.png') })
  const said = company.answers['page.talk']
  if (!said) throw new Error('no talk')
  said.entries.unshift({ place: 'g', day: '2026-05-04', at: '2026-05-04T10:00:00Z', kind: 'word', id: 'W-0009', text: 'The button is off', task: 'T-0001', readers: [], settled: [] })
  await send.click()
  await expect(talk.locator('.log > ul > li:is(.yours, .theirs)').last()).toContainText('The button is off')
  await expect(text).toHaveValue('')
  await expect(talk.locator('.field li')).toHaveCount(0)
  expect(about(company)).toMatchObject([{ word: { says: 'about', task: 'T-0001', text: 'The button is off' }, files: [{ sum: 's1', name: 'notes.txt' }], mark: 'c4' }])
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
})

test('a line without an answer goes again as the same one, and a refused one stays', async ({ company, page }) => {
  const { talk, text, send } = await writing(company, page)
  const written = company.press
  company.press = (sent) => (sent.send === 'ask' ? { refused: 'That holds a credential.' } : undefined)
  await text.fill('A line')
  await send.click()
  await expect(talk).toContainText('That holds a credential.')
  await expect(text).toHaveValue('A line')
  await expect(text).toBeFocused()
  company.press = (sent) => (sent.send === 'ask' ? written(sent) : undefined)
  await send.click()
  await expect(talk).toContainText('Sent again, it still counts once.')
  await expect(text).toBeDisabled()
  company.press = written
  await talk.getByRole('button', { name: 'Send it again' }).click()
  await expect(text).toHaveValue('')
  const [first, second] = about(company)
  expect(second).toEqual(first)
})

// Break: look for the focus outside the field alone.
test('a line refused at once keeps the keyboard in its field', async ({ company, page }) => {
  // The answer is there before the browser drops the focus of the disabled button.
  await page.addInitScript(() => {
    const real = window.fetch
    window.fetch = (to, how) => (to === '/press' ? Promise.resolve(Response.json({ refused: 'That holds a credential.' })) : real(to, how))
  })
  const { talk, text, send } = await writing(company, page)
  await text.fill('A line')
  await send.focus()
  await send.press('Enter')
  await expect(talk).toContainText('That holds a credential.')
  await expect(text).toBeFocused()
})

test('a line that was not sent waits in its own talk', async ({ company, page }) => {
  const { talk, text } = await writing(company, page)
  await text.fill('Half a line')
  await page.evaluate(() => (location.hash = '#task/T-0002'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(text).toHaveValue('')
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(text).toHaveValue('Half a line')
  await expect(talk.getByRole('textbox')).toHaveCount(1)
})

// Break: make a talk of its own for each card.
test('a line that was not sent is there again once the card was closed', async ({ company, page }) => {
  const { talk, text, send } = await writing(company, page)
  await text.fill('Half a line')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('#card')).toBeHidden()
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(text).toHaveValue('Half a line')
  await expect(talk.getByRole('textbox')).toHaveCount(1)
  await send.click()
  await expect(text).toHaveValue('')
  expect(about(company)).toMatchObject([{ word: { text: 'Half a line' } }])
})

test('the Enter key sends at a computer and makes a new line on a phone', async ({ company, page, isMobile }) => {
  const { text } = await writing(company, page)
  await text.fill('One')
  await text.press('Shift+Enter')
  await text.pressSequentially('two')
  expect(company.sent).toEqual([])
  await text.press('Enter')
  if (isMobile) return expect(text).toHaveValue('One\ntwo\n')
  await expect(text).toHaveValue('')
  expect(about(company)).toMatchObject([{ word: { text: 'One\ntwo' } }])
})

/** Breaks: leave the questions out of the chat; put them at its end; open at the newest sentence. */
test('the chat opens at the question that waits longest, with its buttons', async ({ company, page }, info) => {
  await page.clock.setFixedTime('2026-05-04T12:00:00Z')
  const at = (n: number, hour: string): Said => ({ ...said(n), day: '2026-05-04', at: `2026-05-04T${hour}:00Z` })
  const [older, newer] = [Array.from({ length: 30 }, (_, i) => at(30 - i, '08:00')), Array.from({ length: 30 }, (_, i) => at(60 - i, '11:00'))]
  company.answers['page.talk'] = { entries: [...newer, ...older], next: null, hidden: 0 }
  const talk = await opened(company, page)
  const [first, second] = [talk.locator('.asked').nth(0), talk.locator('.asked').nth(1)]
  await expect(first).toContainText('Offer delivery on Sundays?')
  await expect(second).toContainText('Merge the calendar')
  await expect(first.locator('.what')).toBeInViewport({ ratio: 1 })
  await expect(first.getByRole('button', { name: /^yes advised/ })).toBeInViewport()
  const top = (one: Locator) => one.evaluate((element) => element.getBoundingClientRect().top)
  await expect.poll(async () => Math.abs((await top(first)) - (await top(talk.locator('.log'))))).toBeLessThan(4)
  await page.screenshot({ path: info.outputPath('asked.png') })
  await expect(talk.getByText('Sentence 60', { exact: true })).not.toBeInViewport()
  const lines = await talk.locator('.log > ul > li > :first-child').allTextContents()
  expect(lines.slice(29, 33)).toEqual([
    'Sentence 30',
    expect.stringContaining('Offer delivery on Sundays?'),
    expect.stringContaining('Merge the calendar'),
    'Sentence 31',
  ])
  company.move('mail')
  await expect(first.locator('.what')).toBeInViewport({ ratio: 1 })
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

/** Break: `settle()` for `settle.anew()` in `below`, and none in what hears the log scroll. */
test('a yes that a jump to what is new brings under the finger takes no tap in that moment', async ({ company, page }) => {
  const at = (n: number, hour: string): Said => ({ ...said(n), day: '2026-05-04', at: `2026-05-04T${hour}:00Z` })
  company.answers['page.talk'] = { entries: Array.from({ length: 60 }, (_, i) => at(60 - i, i < 30 ? '11:00' : '08:00')), next: null, hidden: 0 }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  const { talk } = await writing(company, page)
  await expect(talk.locator('.asked').first().locator('.what')).toBeInViewport({ ratio: 1 })
  const waits = company.answers['page.waits']!
  const late = { ...structuredClone(waits.items[0]!), n: 77, what: 'Open on Mondays too?', since: '2026-05-04T11:30:00+00:00' }
  company.answers['page.waits'] = { ...waits, items: [...waits.items, late] }
  company.move('waits')
  const more = talk.getByRole('button', { name: '1 new below' })
  await expect(more).toBeVisible()
  // Long after it came he goes down to it.
  await page.clock.runFor(2_000)
  await page.clock.pauseAt('2026-05-04T12:01:00Z')
  await more.click()
  const yes = talk.locator('.asked', { hasText: 'Open on Mondays too?' }).getByRole('button', { name: /^yes/ })
  await expect(yes).toBeInViewport({ ratio: 1 })
  const went = () => company.sent.map(({ send }) => send).filter((send) => send === 'ask' || send === 'word')
  await yes.click()
  await expect(page.locator('dialog.say')).toBeHidden()
  expect(went()).toEqual([])
  await page.clock.runFor(600)
  await yes.click()
  await expect.poll(went).toEqual(['ask', 'word'])
})

/** A chat of many sentences with a question in the middle, and how far each stands from the top of the log. */
async function long(company: Company, tab: Page) {
  await tab.clock.setFixedTime('2026-05-04T12:00:00Z')
  const at = (n: number, hour: string): Said => ({ ...said(n), day: '2026-05-04', at: `2026-05-04T${hour}:00Z` })
  const talk: Talk = { entries: Array.from({ length: 60 }, (_, i) => at(60 - i, i < 30 ? '11:00' : '08:00')), next: null, hidden: 0 }
  company.answers['page.talk'] = talk
  const place = await opened(company, tab)
  const log = place.locator('.log')
  await expect(place.locator('.asked').first().locator('.what')).toBeInViewport({ ratio: 0.99 })
  // The page grows into its place for a moment.
  await tab.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map(({ finished }) => finished)))
  const top = (words: string) => log.getByText(words, { exact: true }).evaluate((one) => Math.round(one.getBoundingClientRect().top))
  /** Another way to say the first question, of many lines. */
  const grows = (words: string) => {
    company.answers['page.waits']!.items[0].details!.because = words
    company.answers['page.waits']!.items[0].what = words
    company.move('waits')
  }
  return { place, log, top, grows, says: (n: number) => (talk.entries.unshift(at(n, '11:30')), company.move('mail')) }
}

/** Break: leave out what `keep` puts back; Safari does it by itself nowhere, and the page tells it to do nothing. */
test('the reader keeps his place while the question above grows and sentences come', async ({ company, page: tab }) => {
  const { log, top, grows, says, place } = await long(company, tab)
  /** Scrolls to a sentence, and waits until the browser says so: Safari does that some time later. */
  const go = (to: string, block: ScrollLogicalPosition) =>
    log.getByText(to, { exact: true }).evaluate((one, block) => {
      const heard = new Promise((done) => one.closest('.log')!.addEventListener('scroll', () => requestAnimationFrame(done), { once: true }))
      one.scrollIntoView({ block })
      return heard
    }, block)
  await log.hover()
  for (const [to, words] of [['Sentence 50', 'Many lines. '.repeat(60)], ['Sentence 60', 'Short again?']] as const) {
    await go(to, 'end')
    const before = await top(to)
    grows(words)
    await expect(place.locator('.asked').first()).toContainText(words.trim())
    await expect.poll(async () => Math.abs((await top(to)) - before), { message: to }).toBeLessThan(3)
  }
  await go('Sentence 45', 'center')
  const before = await top('Sentence 45')
  says(61)
  says(62)
  const sign = place.getByRole('button', { name: '2 new below' })
  await expect(sign).toBeVisible()
  expect(Math.abs((await top('Sentence 45')) - before)).toBeLessThan(3)
  await sign.click()
  await expect(log.getByText('Sentence 62', { exact: true })).toBeInViewport()
  await expect(sign).toBeHidden()
  await expect.poll(() => log.evaluate((one) => one.scrollHeight - one.clientHeight - one.scrollTop)).toBeLessThan(2)
  // At the end nothing moves by itself either.
  const last = await top('Sentence 62')
  says(63)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  expect(Math.abs((await top('Sentence 62')) - last)).toBeLessThan(2)
})

/** Break: in `keep` and in `draw`, go by the scroll that the browser reported last. */
test('a scroll that the browser has not reported yet counts already', async ({ company, page: tab }) => {
  const { log, top, grows, says, place } = await long(company, tab)
  const asked = place.locator('.asked').first()
  const words = 'Many lines. '.repeat(60)
  grows(words)
  await expect(asked).toContainText(words.trim())
  // To the end, and the question is short again in the same step.
  const before = await log.evaluate((one) => {
    const last = one.querySelector(':scope > ul:last-of-type > li:last-child')!
    one.scrollTop = one.scrollHeight
    const { top } = last.getBoundingClientRect()
    for (const long of one.querySelectorAll('.asked *')) if (!long.children.length && long.textContent!.startsWith('Many')) long.textContent = 'Short'
    return Math.round(top)
  })
  await expect(asked).not.toContainText('Many')
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect(Math.abs((await top('Sentence 60')) - before)).toBeLessThan(40)
  // From the end up to a sentence, in the step that draws the next one.
  await tab.evaluate(() => {
    const { json } = Response.prototype
    Response.prototype.json = async function () {
      const answer = await json.call(this)
      if (this.url.includes('page.talk')) [...document.querySelectorAll('.log p')].find((one) => one.textContent === 'Sentence 45')!.scrollIntoView({ block: 'center' })
      return answer
    }
  })
  says(61)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  await expect(log.getByText('Sentence 45', { exact: true })).toBeInViewport()
})

/** Break: count as seen only what stood in sight at some moment. */
const LONG = 'Many answers take more than one line, and some of them take many. '
/** One that was said after every question. */
const later = (n: number) => ({ ...said(n), day: '2026-05-05', at: new Date(Date.UTC(2026, 4, 5, 6, n)).toISOString().replace('.000Z', '+00:00') })
/** A sentence of some lines, as most are. */
const lines = (n: number): Said => ({ ...later(n), text: `${n}. ${LONG.repeat(1 + (n % 5))}` } as Said)

/** A chat of `count` sentences of many lines. How far one stands down in the window, to the fraction of a pixel. */
async function read(company: Company, tab: Page, count: number) {
  const talk: Talk = { entries: Array.from({ length: count }, (_, i) => lines(count - i)), next: null, hidden: 0 }
  company.answers['page.talk'] = talk
  const place = await opened(company, tab)
  const log = place.locator('.log')
  await expect(log.getByText(`${count}. `)).toBeAttached()
  const still = () => tab.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map(({ finished }) => finished)))
  await still()
  const stands = (n: number) => log.locator('li', { hasText: new RegExp(`^${n}\\. `) }).evaluate((one) => one.getBoundingClientRect().top)
  /** Scrolls until sentence `n` is cut at the upper edge, and lets the page hear of it. */
  const go = (n: number) =>
    log.locator('li', { hasText: new RegExp(`^${n}\\. `) }).evaluate(async (one) => {
      const log = one.closest('.log')!
      log.scrollTop += one.getBoundingClientRect().top - log.getBoundingClientRect().top + 20
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
    })
  const says = (...entries: Said[]) => (talk.entries.unshift(...entries), company.move('mail'))
  return { place, log, talk, still, stands, go, says }
}

/** Break: measure with `offsetHeight`, which is rounded. */
test('nothing moves by a pixel when a sentence comes, however far he scrolled before', async ({ company, page: tab }) => {
  const { place, stands, go, says } = await read(company, tab, 160)
  let n = 160
  for (const to of [5, 120, 40, 155]) {
    await go(to)
    const before = await stands(to)
    says(lines(++n))
    await expect(place.getByRole('button', { name: new RegExp(`^${n - 160} new below`) })).toBeVisible()
    expect(Math.abs((await stands(to)) - before), `at ${to}`).toBeLessThan(2)
  }
})

/** Break: hold the first line that begins in sight before the one that is cut. */
test('a long message that is cut above stays under his eyes when something comes at its end', async ({ company, page: tab }) => {
  const { log, talk, stands, go } = await read(company, tab, 30)
  await go(24)
  const before = await stands(24)
  talk.entries = talk.entries.map((one) => (one.place === 'p24' && one.kind !== 'answer' ? { ...one, settled: [{ id: 'P-0007', text: LONG.repeat(3), replaced_by: null }] } : one))
  company.move('mail')
  await expect(log.getByText('Decision')).toBeVisible()
  expect(Math.abs((await stands(24)) - before)).toBeLessThan(2)
})

/** Break: leave it to the `ResizeObserver` alone, which hears of it with the next frame, or later. */
test('what grows above is made good before it is drawn', async ({ company, page: tab }) => {
  const { log, go } = await read(company, tab, 60)
  await go(20)
  const moved = await log.evaluate(async (log) => {
    const [first, seen] = [log.querySelector('li')!, [...log.querySelectorAll('li')].find((one) => one.getBoundingClientRect().top > log.getBoundingClientRect().top)!]
    const before = seen.getBoundingClientRect().top
    first.append('Many lines. '.repeat(200))
    await new Promise<void>(queueMicrotask)
    return seen.getBoundingClientRect().top - before
  })
  expect(Math.abs(moved)).toBeLessThan(1)
})

/** Breaks, each in turn: hear his hand in the wheel and the finger alone; draw an answer at once (WebKit and Firefox). */
test('a key that scrolls while the first answer is on its way: the answer moves nothing', async ({ company, page: tab }) => {
  for (const one of company.answers['page.waits']!.items) if (one.details) one.details.because = LONG.repeat(40)
  const { log, still } = await read(company, tab, 60)
  let answer = () => {}
  company.held['page.talk'] = new Promise<void>((done) => (answer = done))
  await tab.reload()
  await tab.getByRole('button', { name: /^Chat/ }).click()
  await still()
  const question = log.locator('.asked').first()
  await expect(question).toContainText(LONG.trim())
  await log.focus()
  const top = () => question.evaluate((one) => one.getBoundingClientRect().top)
  /** The key's own way, which is smooth, to its end. */
  const goes = async (key: string) => {
    const end = await log.evaluateHandle((one) => ({ came: new Promise((done) => one.addEventListener('scrollend', done, { once: true })) }))
    await tab.keyboard.press(key)
    await end.evaluate(({ came }) => came.then(() => {}))
  }
  await goes('PageDown')
  const down = await top()
  await goes('PageUp')
  expect((await top()) - down).toBeGreaterThan(50)
  await tab.keyboard.press('PageDown')
  answer()
  await expect(log.getByText('60. ')).toBeAttached()
  await expect.poll(async () => Math.abs((await top()) - down)).toBeLessThan(2)
})

/** Break: leave `run()` out of what hears the log scroll. */
test('an answer that comes in the middle of a long scroll is drawn after its end', async ({ company, page: tab }) => {
  const { log, says } = await read(company, tab, 60)
  // As a finger's throw goes on: no key, no wheel and no finger any more.
  const thrown = log.evaluate(async (one) => {
    let drawn = ''
    new MutationObserver(([{ target }]) => (drawn ||= `${target.nodeName} at ${one.scrollTop}`)).observe(one, { childList: true, subtree: true })
    for (let way = 100; !('ends' in window); way += 2) {
      one.scrollTop = way
      await new Promise(requestAnimationFrame)
    }
    return drawn
  })
  await tab.waitForFunction(() => document.querySelector('#card .talk .log')!.scrollTop > 120)
  const came = tab.waitForResponse((answer) => answer.url().includes('page.talk'))
  says(lines(61))
  await (await came).finished()
  await tab.waitForTimeout(400)
  await tab.evaluate(() => Object.assign(window, { ends: true }))
  expect(await thrown).toBe('')
  await expect(log.getByText('61. ')).toBeAttached()
})

/** Break: go to the end each time the chat is opened. */
test('a chat that is opened again stands where he left it, and says what is new', async ({ company, page: tab }) => {
  // Where a question waits the chat opens at that.
  Object.assign(company.answers['page.waits']!, { items: [], blockers: [] })
  const { place, still, stands, go, says } = await read(company, tab, 60)
  await go(20)
  const before = await stands(20)
  await tab.getByRole('button', { name: 'Back' }).click()
  await expect(place).toBeHidden()
  says(lines(61))
  await tab.getByRole('button', { name: /^Chat/ }).click()
  await still()
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  expect(Math.abs((await stands(20)) - before)).toBeLessThan(2)
})

/** Break: leave out what the card stood at when it was cleared. */
test('when the program starts anew the chat stays open at its line, with what he types', async ({ company, page: tab }) => {
  const { place, still, stands, go, says } = await read(company, tab, 60)
  await go(20)
  const field = place.getByRole('textbox')
  await field.click()
  await field.pressSequentially('Not sent ye')
  const before = await stands(20)
  says(lines(61))
  company.move('unnamed')
  await expect.poll(() => tab.evaluate(() => !!document.querySelector('#card .page.chat:not([hidden]) .log li'))).toBe(true)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  await still()
  expect(Math.abs((await stands(20)) - before)).toBeLessThan(2)
  await expect(field).toBeFocused()
  await tab.keyboard.type('t')
  await expect(field).toHaveValue('Not sent yet')
})

/** Break: draw the questions while the talk that he left is read. */
test('when the program starts anew no question flashes by, and the card keeps its ground', async ({ company, page: tab }) => {
  const { place, log, go } = await read(company, tab, 60)
  await go(20)
  const box = await place.boundingBox()
  const [answers, talks] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  company.held['page.tasks'] = answers.promise
  company.held['page.talk'] = talks.promise
  company.move('unnamed')
  const ground = tab.locator('#card .page', { hasText: 'Reading the task…' })
  await expect(ground).toBeVisible()
  expect((await ground.boundingBox())!.width).toBeGreaterThan(box!.width - 1)
  answers.resolve()
  await expect(log).toContainText('Reading the talk…')
  await expect(log.locator('.asked')).toHaveCount(0)
  talks.resolve()
  await expect(log.getByText('20. ')).toBeInViewport()
})

test('when the program starts anew while he reads far up, the earlier sentences are read again', async ({ company, page: tab }) => {
  const { log, talk, stands, go } = await read(company, tab, 60)
  const all = talk.entries
  talk.entries = all.slice(0, 20)
  company.move('unnamed')
  await expect(log.getByText('41. ')).toBeVisible()
  await expect(log.getByText('40. ')).toHaveCount(0)
  // What was read before stays held while the newest ones alone are read.
  talk.entries = all
  company.move('mail')
  await go(10)
  const before = await stands(10)
  talk.entries = all.slice(0, 20)
  talk.next = 'p40'
  company.move('unnamed')
  await expect.poll(() => company.queries['page.talk']).toContain('before=p40')
  talk.entries = all.slice(20)
  talk.next = null
  await expect(log.getByText('10. ', { exact: false }).first()).toBeAttached()
  expect(Math.abs((await stands(10)) - before)).toBeLessThan(2)
})

test('his own sentence is what he sees once it is sent', async ({ company, page: tab }) => {
  const { place, log, go, says } = await read(company, tab, 60)
  company.press = ({ send }) => (send === 'ask' ? { ask: { sentence: 'About T-0001', mark: 'c4' } } : { said: { id: 'W-0011', sentence: 'About T-0001', undoable: false } }) as never
  await go(20)
  await place.getByRole('textbox').fill('Mine, just now')
  await place.getByRole('button', { name: 'Send' }).click()
  await expect(place.getByRole('textbox')).toHaveValue('')
  says({ ...later(61), kind: 'word', id: 'W-0011', text: 'Mine, just now', task: 'T-0001', readers: [], settled: [] } as Said)
  await expect(log.getByText('Mine, just now')).toBeInViewport()
})

test('a jump to the end leaves nothing new below', async ({ company, page: tab }) => {
  const { log, says, place } = await long(company, tab)
  for (let n = 61; n <= 80; n++) says(n)
  await expect(place.getByRole('button', { name: '20 new below' })).toBeVisible()
  await log.evaluate((one) => (one.scrollTop = one.scrollHeight))
  await expect(log.getByText('Sentence 80', { exact: true })).toBeInViewport()
  await expect(place.getByRole('button', { name: /new below/ })).toBeHidden()
})

/** Break: draw the whole log anew for each sentence: a scroll that goes on is cut off. */
test('a sentence that comes takes no line out of the page', async ({ company, page: tab }) => {
  const { log, says } = await long(company, tab)
  await log.evaluate((one) => {
    const gone = (globalThis as unknown as { gone: number })
    gone.gone = 0
    const lines = new MutationObserver((all) => all.forEach(({ removedNodes }) => (gone.gone += removedNodes.length)))
    for (const list of [one, ...one.querySelectorAll(':scope > ul')]) lines.observe(list, { childList: true })
  })
  says(61)
  await expect(log.getByText('Sentence 61', { exact: true })).toBeAttached()
  expect(await tab.evaluate(() => (globalThis as unknown as { gone: number }).gone)).toBe(0)
})

/** Break: watch the questions alone, and no sentence. */
test('a sentence above that grows once it stands moves nothing the reader sees', async ({ company, page: tab }) => {
  const { log, top } = await long(company, tab)
  await log.getByText('Sentence 50', { exact: true }).evaluate((one) => one.scrollIntoView({ block: 'center' }))
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  const before = await top('Sentence 50')
  // As pictures do that take a second row.
  for (const high of ['200px', '0px']) {
    await log.getByText('Sentence 40', { exact: true }).evaluate((one, high) => (one.closest('li')!.style.paddingBottom = high), high)
    await expect(log.getByText('Sentence 40', { exact: true }).locator('..')).toHaveCSS('padding-bottom', high)
    await expect.poll(async () => Math.abs((await top('Sentence 50')) - before), { message: high }).toBeLessThan(3)
  }
})

/** Break: leave out the listener for `click`. */
test('what the reader unfolds in a question stays under his hand', async ({ company, page: tab }) => {
  const { place } = await long(company, tab)
  const all = place.locator('.asked').first().locator('summary').first()
  await all.evaluate((one) => one.scrollIntoView({ block: 'center' }))
  const before = (await all.boundingBox())!.y
  await all.click()
  await tab.waitForTimeout(200)
  expect(Math.abs((await all.boundingBox())!.y - before)).toBeLessThan(3)
})

/** Break: let the window that says what was written down stand over the card. */
for (const how of ['yes', 'no', 'Another answer', 'Later'])
  test(`the arrow back works right after the answer: ${how}`, async ({ company, page }) => {
    const { talk } = await writing(company, page)
    const first = talk.locator('.asked').first()
    // What has just come takes no tap.
    await rest(page)
    await first.getByRole('button', { name: new RegExp(`^${how}`) }).click()
    const form = page.locator('dialog.say')
    if (how === 'Another answer') await form.getByRole('textbox').fill('Only in June')
    if (how.length > 3) await form.getByRole('button', { name: 'Send', exact: true }).click()
    await expect.poll(() => company.sent.some(({ send }) => send === 'word')).toBe(true)
    if (how !== 'Later') await expect(first).toContainText(how === 'Another answer' ? 'You wrote: Only in June' : 'You answered')
    await page.locator('#card').getByRole('button', { name: 'Back' }).click()
    await expect(talk).toBeHidden()
    await expect(page.locator('#card .status')).toBeVisible()
  })

/** Break: leave `staff` out of what the talk follows. */
test('under each message stands who has it, with a moving sign while a member is on it', async ({ company, page: tab }, info) => {
  await tab.clock.setFixedTime('2026-05-04T12:00:00Z')
  const word = (n: number, read: boolean, stands?: Stands): Said => ({
    place: `p${n}`, day: '2026-05-04', at: `2026-05-04T11:0${n}:00Z`, kind: 'word', id: `W-000${n}`, text: `Message ${n}`, task: 'T-0001',
    readers: [{ member: 'lead-1', asked: true, read, until: null }], ...(stands ? { stands } : {}), settled: [],
  })
  const by = { by: 'lead-1', role: 'team-lead' }
  const talk = (last?: Stands): Talk => ({
    entries: [
      word(4, true, last),
      word(3, true, { is: 'taken', ...by, since: null }),
      word(2, true, { is: 'taken', ...by, since: '2026-05-03T11:08:00Z' }),
      word(1, false, { is: 'sent', to: 'lead-1', since: '2026-05-04T11:01:00Z' }),
    ],
    next: null,
    hidden: 0,
  })
  company.answers['page.talk'] = talk({ is: 'writing', ...by, since: '2026-05-04T11:09:00Z' })
  const place = await opened(company, tab)
  const under = (n: number) => place.locator('.yours', { hasText: `Message ${n}` }).locator('small')
  await expect(under(1)).toContainText('Nobody has read it yet, it waits for lead-1')
  await expect(under(2)).toContainText(/lead-1 has it since 3 May, \d\d:08/)
  await expect(under(3)).toContainText('lead-1 has it')
  await expect(under(4)).toContainText(/lead-1 is on it since \d\d:09/)
  await expect(under(4).locator('.dots')).toBeVisible()
  await expect(place.locator('.dots')).toHaveCount(1)
  await under(4).scrollIntoViewIfNeeded()
  await tab.screenshot({ path: info.outputPath('stands.png') })
  company.answers['page.talk'] = talk({ is: 'taken', ...by, since: '2026-05-04T11:09:00Z' })
  company.move('staff')
  await expect(under(4)).toContainText('lead-1 has it')
  await expect(place.locator('.dots')).toHaveCount(0)
  company.answers['page.talk'] = talk()
  company.move('mail')
  await expect(under(4)).toContainText('Read by lead-1')
})

/** Break: leave out the timer of `draw`, or give a word that went to nobody the words of one that nobody has read. */
for (const [stands, first, late] of [
  [{ is: 'sent', to: 'lead-1' }, 'Sent to lead-1', 'Nobody has read it yet, it waits for lead-1'],
  [{ is: 'sent', to: null }, 'Sent', 'Nobody has read it yet'],
  [{ is: 'unsent' }, 'On its way', 'Not sent to anybody yet'],
] as const)
  test(`a message first says "${first}", and after two minutes "${late}"`, async ({ company, page: tab }) => {
    await tab.clock.install({ time: '2026-05-04T12:00:00Z' })
    const at = '2026-05-04T11:59:30Z'
    company.answers['page.talk'] = {
      entries: [{ place: 'p1', day: '2026-05-04', at, kind: 'word', id: 'W-0001', text: 'Hello', task: 'T-0001', readers: [], stands: { ...stands, since: at }, settled: [] }],
      next: null,
      hidden: 0,
    }
    const place = await opened(company, tab)
    await expect(place.locator('.yours small strong')).toHaveText(first)
    await tab.clock.runFor(100_000)
    await expect(place.locator('.yours small strong')).toHaveText(late)
  })

// Break: in talk.js, let `went` go on where another talk stands.
test('a late answer moves only the chat it was sent from', async ({ company, page: tab }) => {
  const { text, send } = await writing(company, tab)
  const answer = Promise.withResolvers<void>()
  const written = company.press
  company.press = (async (sent: Sent) => (await answer.promise, written(sent))) as never
  await text.fill('A line')
  const typed = (await text.elementHandle())!
  await send.click()
  const other = page(60, 1)
  company.answers['page.talk'] = other
  await tab.evaluate(() => (location.hash = '#task/T-0002'))
  await tab.getByRole('button', { name: /^Chat/ }).click()
  const log = tab.locator('#card .talk .log')
  const read = log.getByText('Sentence 20', { exact: true })
  await read.evaluate((one) => one.scrollIntoView({ block: 'center' }))
  other.entries.unshift({ ...said(61), day: '2026-06-01' })
  company.move('mail')
  await expect(tab.getByRole('button', { name: '1 new below' })).toBeVisible()
  answer.resolve()
  await expect.poll(() => typed.evaluate((one) => (one as HTMLTextAreaElement).value)).toBe('')
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  await expect(read).toBeInViewport()
  await expect(tab.getByRole('button', { name: '1 new below' })).toBeVisible()
  expect(company.seen).not.toContainEqual(expect.objectContaining({ place: 'p61' }))
})

// Breaks, each in turn: leave `long` out of `check` in talk.js; count `text.length` in words.js.
test('a text that is too long says so while he types, and does not go', async ({ company, page }) => {
  const { talk, text, send } = await writing(company, page)
  await text.fill('🍊'.repeat(4_001))
  await expect(talk.getByText('4001 characters are too many: 4000 at most.')).toBeVisible()
  await expect(send).toBeDisabled()
  await text.press('Enter')
  expect(company.sent).toEqual([])
  await text.fill('🍊'.repeat(4_000))
  await expect(talk.getByText('too many')).toHaveCount(0)
  await expect(send).toBeEnabled()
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

// Break: leave `visibilitychange` out of talk.js.
test('what comes just as another window covers the page counts as seen once he is back', async ({ company, page: tab }) => {
  const talk = page(3, 1)
  company.answers['page.talk'] = talk
  company.answers['page.waits']!.items = []
  const place = await opened(company, tab)
  await expect.poll(() => company.seen.at(-1)?.place).toBe('p3')
  const covered = (hidden: boolean) =>
    tab.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  const answer = Promise.withResolvers<void>()
  company.held['page.talk'] = answer.promise
  talk.entries.unshift(said(4))
  company.reads()
  company.move('mail')
  await expect.poll(() => company.reads()).toContain('page.talk')
  await covered(true)
  answer.resolve()
  await expect(place.getByText('Sentence 4', { exact: true })).toBeInViewport()
  expect(company.seen.at(-1)?.place).toBe('p3')
  await covered(false)
  await expect.poll(() => company.seen.at(-1)?.place).toBe('p4')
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
  said.files = [{ sum: 's2', name: `${'a-plan-of-the-new-garden-'.repeat(5)}.pdf`, kind: 'pdf', size: 1_234_567 }]
  const talk = await opened(company, page)
  const line = talk.locator('.files li')
  await line.scrollIntoViewIfNeeded()
  const save = line.getByRole('link', { name: /^Save/ })
  expect(await save.evaluate((one) => one.getClientRects().length)).toBe(1)
  expect(await save.evaluate((one) => { const words = document.createRange(); words.selectNodeContents(one); return words.getClientRects().length })).toBe(1)
  expect(await line.locator('.name').evaluate((one) => one.getClientRects().length && one.clientHeight / Number.parseFloat(getComputedStyle(one).lineHeight))).toBeLessThan(1.5)
  await expect(line).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: test.info().outputPath('long.png') })
})
