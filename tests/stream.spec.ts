// What comes by `page.stream`: whole at first, then each change alone, and only what the page shows.

import type { Page } from '@playwright/test'
import { Things } from '../page/stream.js'
import type { StreamTopic, TopicChange } from '../page/answers.js'
import { samples } from './samples.js'
import { expect, hurry, test } from './open.js'

const seat = (page: Page, name: string) => page.getByRole('region', { name: 'Interactions' }).getByRole('button', { name })
const lost = (page: Page) => page.locator('#lost')

/** Hides the page or brings it back, as another tab in front of it does. */
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

// Breaks: forget what the page holds, and each change brings all members; or draw each seat anew, and the focus goes.
test('a member that changed comes alone, and the seat in focus keeps it', async ({ company, page }) => {
  await company.open('/#ring')
  await seat(page, 'dev-2').click()
  await expect(page.locator('#read')).toContainText('Read at')
  company.streamed = []
  company.answers['page.members']!.members.find(({ name }) => name === 'dev-1')!.state = 'stuck'
  company.move('staff')
  await expect.poll(() => company.streamed).toEqual([['{"member":"dev-1"}']])
  await expect(seat(page, 'dev-2')).toBeFocused()
  await expect(seat(page, 'dev-2')).toHaveAttribute('aria-pressed', 'true')
  expect(company.reads()).not.toContain('page.members')
})

// Break: show all members ever told, and one that went stays.
test('a member who left goes from the ring', async ({ company, page }) => {
  await company.open('/#ring')
  await expect(seat(page, 'dev-3')).toBeVisible()
  const { members } = company.answers['page.members']!
  members.splice(members.findIndex(({ name }) => name === 'dev-3'), 1)
  company.move('staff')
  await expect(seat(page, 'dev-3')).toHaveCount(0)
  await expect(seat(page, 'dev-1')).toBeVisible()
})

// Breaks: show old members as if they were new; or drop them where co can't read them.
test('members that co can’t read stay, and the page says so', async ({ company, page }) => {
  await company.open('/#ring')
  await expect(seat(page, 'dev-1')).toBeVisible()
  const crew = company.answers['page.members']
  const changes = company.changes.bind(company)
  let unread = true
  company.changes = (known) => {
    const held = changes(known)
    return held && { ...held, topics: { ...held.topics, staff: unread ? { whole: false, set: [{ unread: 'staff' }], gone: [] } : { ...held.topics.staff!, gone: [{ unread: 'staff' }] } } }
  }
  crew!.members[0]!.state = 'stuck'
  company.move('staff')
  await expect(lost(page)).toHaveText('The members can’t be updated right now. You see the last state.')
  await expect(seat(page, 'dev-1')).toBeVisible()
  unread = false
  crew!.members[0]!.state = 'idle'
  company.move('staff')
  await expect(lost(page)).toBeEmpty()
})

// Break: ask on from the state held after an ask without an answer, and the page says for a minute that it has no members.
test('an ask without an answer is made again, though nothing changed', async ({ company, page }) => {
  await hurry(page)
  await company.open('/#ring')
  await expect(seat(page, 'dev-1')).toBeVisible()
  await page.route('**/answers/page.stream*', (route) => route.abort())
  company.answers['page.members']!.members[0]!.state = 'stuck'
  company.move('staff')
  await expect(lost(page)).toContainText('the members')
  await page.unroute('**/answers/page.stream*')
  await expect(lost(page)).toBeEmpty()
})

// Break: begin anew when the page is back, and it gets all of it once more.
test('a page that was hidden gets what it missed alone', async ({ company, page }) => {
  await company.open('/#ring')
  await expect(page.locator('#read')).toContainText('Read at')
  await hide(page, true)
  company.streamed = []
  company.answers['page.members']!.members.find(({ name }) => name === 'dev-2')!.state = 'stuck'
  await hide(page, false)
  await expect.poll(() => company.streamed.at(-1)).toEqual(['{"member":"dev-2"}'])
})

// Breaks: ask for the parts of every view; or keep to those of the view he left.
test('the runs come while their view is open, each that changed alone', async ({ company, page }) => {
  const topics = () => new URLSearchParams(company.queries['page.stream']).get('topics')
  await company.open('/#runs')
  const runs = page.getByRole('region', { name: 'Test runs' })
  await expect(runs.getByRole('listitem').first()).toBeVisible()
  expect(topics()).toBe('table,staff,runs')
  company.streamed = []
  const run = company.answers['page.runs']!.here!.find(({ started, ended }) => started && !ended)!
  run.ended = { at: '2026-05-04T10:20:00+00:00', how: 'failed' }
  company.move('runs')
  await expect.poll(() => company.streamed).toEqual([[`{"run":${run.id}}`]])
  await page.evaluate(() => { location.hash = '#merges' })
  await expect(page.getByRole('heading', { name: /^On hold/ })).toBeVisible()
  await expect.poll(topics).toBe('table,staff,merges')
  expect(company.reads().filter((name) => name === 'page.runs' || name === 'page.merges')).toEqual([])
})

// Break: draw the holds in the order in which they came.
test('the holds stand by their age, however they came, and one that ended goes', async ({ company, page }) => {
  const merges = company.answers['page.merges']!
  const [first] = merges.holds
  merges.holds.unshift({ ...first!, pr: { ...first!.pr, number: 1 }, since: '2026-05-04T09:59:00+00:00', reason: 'The newest.' })
  await company.open('/#merges')
  const holds = page.getByRole('region', { name: 'Merges' }).getByRole('listitem').filter({ hasText: /on hold by/ })
  await expect(page.getByRole('heading', { name: 'On hold: 3' })).toBeVisible()
  await expect(holds.nth(2)).toContainText('The newest.')
  merges.holds.splice(1, 1)
  company.move('mail')
  await expect(page.getByRole('heading', { name: 'On hold: 2' })).toBeVisible()
  await expect(holds.nth(1)).toContainText('The newest.')
})

// Break: take in what can't be drawn yet, and a page hidden meanwhile shows none of it until something changes.
for (const [view, shown] of [['ring', 'dev-2'], ['priorities', 'Garden shop']] as const) {
  test(`what came before the names of the roles is in the ${view} once the page is back`, async ({ company, page }) => {
    await page.clock.install()
    company.held['page.look'] = new Promise(() => {})
    const came = page.waitForResponse('**/answers/page.stream*')
    await company.open(`/#${view}`)
    await (await came).finished()
    await hide(page, true)
    await page.clock.runFor(3_000)
    await hide(page, false)
    await expect(page.locator(`#${view}`).getByText(shown).first()).toBeVisible()
  })
}

// Breaks: ask for the disk whatever stands open; or keep to what the view he left showed.
test('the disk comes while its view is open, in the answer of what waits for him', async ({ company, page }) => {
  const topics = () => new URLSearchParams(company.queries['page.waits']).get('topics')
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  expect(topics()).toBe('waits')
  await company.see('Disk')
  await expect(page.locator('#disk').getByRole('heading').first()).toHaveText('61 GB free')
  await expect.poll(topics).toBe('waits,disk')
  company.streamed = []
  company.answers['disk.look']!.kinds[0]!.name = 'Folders of builds'
  company.move('disk')
  await expect(page.locator('#disk')).toContainText('Folders of builds')
  expect(company.streamed).toEqual([[`{"disk_kind":"${company.answers['disk.look']!.kinds[0]!.kind}"}`]])
  await page.evaluate(() => { location.hash = '' })
  await expect.poll(topics).toBe('waits')
})

// Breaks: let go of all at another view; or keep the topic of the view he left, and it is not whole when he is back.
test('another view brings its own topic alone', async ({ company, page }) => {
  await company.open('/#runs')
  await expect(page.locator('#read')).toContainText('Read at')
  const topics = () => new URLSearchParams(company.queries['page.stream']).get('topics')
  const kinds = () => new Set(company.streamed.flat().map((key) => JSON.parse(key)).map((key) => (typeof key === 'string' ? key : Object.keys(key)[0])))
  company.streamed = []
  await page.evaluate(() => { location.hash = '#merges' })
  await expect(page.getByRole('heading', { name: /^On hold/ })).toBeVisible()
  expect(kinds()).toEqual(new Set(['merges', 'hold', 'merged']))
  company.streamed = []
  await page.evaluate(() => { location.hash = '#runs' })
  await expect.poll(kinds).toEqual(new Set(['runs', 'tests_read', 'tested', 'run']))
  expect(topics()).toBe('table,staff,runs')
})

// A topic that the page lets go of is gone from its state, and the others stay.
test('a topic that is no longer held goes, whatever the answer brings', () => {
  const things = new Things()
  const all = structuredClone(samples['page.stream.by_topic'])
  things.put(all)
  expect(things.runs()).toBeDefined()
  expect(things.put({ held: { ...all.held, topics: ['table', 'staff'] }, topics: {} })).toBe(false)
  expect(things.runs()).toBeUndefined()
  expect(things.tasks()!.tasks.map(({ decisions, prs }) => [decisions.length, prs.length])).toEqual([[2, 1], [0, 1]])
})

// Breaks: draw for each event of a task; or lose when its log last grew.
test('when a task’s log last grew waits for the next change that shows', () => {
  const things = new Things()
  const all = structuredClone(samples['page.stream.by_topic'])
  const put = (set: TopicChange['set'], topic: StreamTopic = 'table') => things.put({ ...all, topics: { [topic]: { whole: false, set, gone: [] } } })
  const last = () => things.tasks()?.tasks.find(({ id }) => id === 'T-0001')?.last
  expect(things.put(all)).toBe(true)
  expect(last()).toBe('2026-05-04T09:40:00+00:00')
  const later = { last: { task: 'T-0001', last: '2026-05-04T10:00:00+00:00' } }
  expect(put([later])).toBe(false)
  expect(last()).toBe('2026-05-04T10:00:00+00:00')
  expect(put([{ mail: { task: 'T-0001', unread: 1 } }], 'mail')).toBe(true)
  expect(things.put({ ...all, topics: {} })).toBe(false)
})
