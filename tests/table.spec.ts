import type { Said, Sent } from '../page/answers.js'
import { expect, test } from './open.js'

/** The sample's talk, with its two words at the calendar row. */
const talk = (): Said[] => [
  { place: '1', day: '2026-05-04', at: '2026-05-04T09:00:00+00:00', kind: 'word', id: 'W-0002', text: 'When can I see the calendar?', task: 'T-0001', row: 'Calendar', readers: [], settled: [] },
  { place: '2', day: '2026-05-04', at: '2026-05-04T09:30:00+00:00', kind: 'answer', to: 'W-0002', by: 'manager', text: 'Today at noon.', files: [] },
  { place: '3', day: '2026-05-04', at: '2026-05-04T09:40:00+00:00', kind: 'word', id: 'W-0003', text: 'Print the day on the bill too.', task: 'T-0001', readers: [], settled: [] },
]

test('the table shows each epic with its pieces in order, their stage, next step, worker and why', async ({ company, page }, info) => {
  const table = company.answers['page.table']!
  const [shop, bus] = table.epics
  Object.assign(shop!.rows[0]!, { comments: 2, unseen: 1 })
  // A cancelled piece, as co sends one, and the count of it.
  shop!.rows.push({ ...shop!.rows[3]!, key: 'T-0001/Labels', id: 'Labels', label: 'Labels', place: 5, global: null, cancelled: { at: '2026-05-04T09:00:00+00:00', word: 'W-0009' } })
  table.sum.cancelled = 1
  await company.open('/table.html')
  const epics = page.locator('.epic')
  await expect(epics.locator('.epic-head')).toHaveText([/^▾ 1\. Garden shop4 pieces, 10 points/, /^▾ 2\. Bus times4 pieces, 17 points/])
  const pieces = epics.first().locator('.piece')
  // The cancelled one stays out until asked for.
  await expect(pieces.locator('.what')).toHaveText([
    'Customers see which days have no delivery and cannot choose them.', 'A customer types how many grams of a seed they want.', 'Receipt', 'Search',
  ])
  const calendar = pieces.first()
  await expect(calendar.locator('.stage .tag')).toHaveText('in review')
  await expect(calendar.locator('.next').first()).toHaveText('approves by architect')
  await expect(calendar.locator('.who')).toContainText('dev-1')
  await expect(calendar.locator('.why')).toHaveText([/^Why: Three orders came/, /^Gives us: No more calls/])
  await expect(calendar.locator('.talked')).toHaveText('2 comments, 1 new answer')
  // A plain line nobody wrote stays out.
  await expect(page.locator('.piece', { hasText: 'next three buses' }).locator('.why')).toHaveText([/^Why: People waited/])
  await expect(pieces.nth(3).locator('.who')).toContainText('free for a developer')
  await expect(page.locator('.piece', { hasText: 'Fares' }).locator('.tag')).toHaveText('not read yet')
  await expect(page.locator('#sum')).toHaveText('2 epics, 8 pieces, 27 points, 1 cancelled')
  expect(bus!.rows).toHaveLength(4)
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
  await page.screenshot({ path: info.outputPath('table.png'), fullPage: true })

  await page.getByLabel('Cancelled ones').check()
  await expect(pieces).toHaveCount(5)
  await expect(pieces.last().locator('.tag')).toHaveText('cancelled')
  await page.getByLabel('Filter').fill('dev-2')
  await expect(page.locator('.piece .what')).toHaveText(['A customer types how many grams of a seed they want.', 'Routes', 'Fares'])
})

test('an epic closes, and stays closed when the page is loaded again', async ({ company, page }) => {
  await company.open('/table.html')
  await page.getByRole('button', { name: /Bus times/ }).click()
  await expect(page.locator('.epic').nth(1).locator('.piece')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.epic').first().locator('.piece')).toHaveCount(4)
  await expect(page.locator('.epic').nth(1).locator('.piece')).toHaveCount(0)
})

test('a row opens to its comments with their answers, and a new comment goes as a word about that row', async ({ company, page }) => {
  company.answers['page.talk'] = { entries: talk(), next: null, hidden: 0 }
  company.press = (sent: Sent) =>
    sent.send === 'ask' ? { ask: { sentence: 'About Calendar: Sundays too?', mark: 'm1' } } : { said: { id: 'W-0004', sentence: 'x', undoable: false } }
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator('.said')).toHaveText([/^You, .*When can I see the calendar\?$/, /^manager, .*Today at noon\.$/])
  await calendar.getByRole('textbox').fill('Sundays too?')
  await calendar.getByRole('button', { name: 'Send comment' }).click()
  await expect(calendar.locator('.told')).toHaveText('Sent')
  expect(company.sent.map(({ send }) => send)).toEqual(['ask', 'word'])
  expect(company.sent[0]).toMatchObject({ send: 'ask', word: { says: 'about', task: 'T-0001', row: 'Calendar', text: 'Sundays too?' } })
  expect(company.sent[1]).toMatchObject({ send: 'word', mark: 'm1', word: { says: 'about', row: 'Calendar' } })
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

// Break: take talk that did not load for talk without comments.
test('comments that did not load say so at the row, not that there are none', async ({ company, page }) => {
  delete company.answers['page.talk']
  await company.open('/table.html')
  const calendar = page.locator('.piece').first()
  await calendar.locator('.what').click()
  await expect(calendar.locator('.open > .quiet')).toHaveText('The comments did not load; they are read again with the table.')
})

test('the table reads again when a mark moves, and says when it got no answer', async ({ company, page }) => {
  await company.open('/table.html')
  await expect(page.locator('.piece .what').first()).toHaveText(/^Customers see/)
  const table = company.answers['page.table']!
  table.epics[0]!.rows[0]!.stage = 'ready_to_merge'
  company.move('store')
  await expect(page.locator('.piece .tag').first()).toHaveText('ready to merge')
  delete company.answers['page.table']
  company.move('prs')
  await expect(page.locator('#lost')).toHaveText('The table did not load; it tries again by itself')
  // What was read stays.
  await expect(page.locator('.piece')).not.toHaveCount(0)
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
