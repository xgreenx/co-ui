import type { Said, Stands, Talk } from '../page/answers.js'
import { expect, test } from './open.js'
import { grown, opened, said } from './talk.js'

test('a sentence says what its reader waits for', async ({ company, page }) => {
  await page.clock.setFixedTime('2026-05-04T12:00:00Z')
  const [first, second] = company.answers['page.talk']!.entries.filter((one) => one.kind === 'word' && one.id !== 'W-0004')
  if (first?.kind !== 'word' || second?.kind !== 'word') throw new Error('two words stand there')
  Object.assign(first.readers[0], { read: true, until: 'https://github.com/acme/site/pull/12' })
  first.stands = { is: 'taken', by: 'lead-1', role: 'team-lead', since: null }
  second.readers[0].until = '2026-05-05T10:00:00+00:00'
  const talk = await opened(company, page)
  await expect(talk).toContainText('lead-1 has read it, waits for https://github.com/acme/site/pull/12')
  await expect(talk).toContainText(/Read by lead-1, answers after 5 May, \d\d:00/)
})

// Break: draw every entry, and the whole talk stays empty.
test('an entry of a kind that the page does not know is left out, and all others stand', async ({ company, page }) => {
  const { entries } = company.answers['page.talk']!
  const later = (place: string) => ({ place, day: '2026-05-04', at: '2026-05-04T08:30:00+00:00', kind: 'later' }) as unknown as Said
  entries.splice(1, 0, later('2026-05-04T08:30:00/one'))
  entries.unshift(later('2026-05-04T23:00:00/two'))
  const talk = await opened(company, page)
  await expect(talk.locator('li:is(.yours, .theirs)')).toHaveCount(10)
  await expect(talk).toContainText('Print the day on the bill too.')
})

// Breaks: leave a kind out of `KINDS`, or draw the question, and it stands there twice; or leave out what a note answers.
test('what a member tells him and what was merged stand in the talk, a question only with its buttons', async ({ company, page }) => {
  const at = { day: '2026-05-04', at: '2026-05-04T09:30:00+00:00' }
  company.answers['page.talk']!.entries.unshift(
    { ...at, place: '2026-05-04T09:30:00/4', kind: 'note', by: 'dev-1', text: null },
    { ...at, place: '2026-05-04T09:30:00/3', kind: 'note', by: 'dev-1', text: 'The bill prints twice as fast.' },
    { ...at, place: '2026-05-04T09:30:00/3b', kind: 'note', by: 'dev-1', text: 'Two reviews came after lunch.', late: { row: 'Bill', part: 'reviews' } },
    { ...at, place: '2026-05-04T09:30:00/2', kind: 'merged', prs: ['https://github.com/acme/site/pull/12', 'https://github.com/acme/site/pull/14'] },
    { ...at, place: '2026-05-04T09:30:00/1', kind: 'question', n: 5, by: 'lead-1', text: 'Offer delivery on Sundays?' },
  )
  const talk = await opened(company, page)
  await expect(talk.locator('.theirs')).toContainText([/The calendar is ready/, /^acme\/site\/pull\/12 acme\/site\/pull\/14Merged · /, /^Why Bill ran over, reviews: Two reviews came after lunch\.dev-1 · /, /^The bill prints twice as fast\.dev-1 · /, /^A note that is hidden on this page/])
  await expect(talk.getByText('Offer delivery on Sundays?')).toHaveCount(1)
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
  await expect(under(1)).toContainText('lead-1 hasn’t read it yet')
  await expect(under(2)).toContainText('lead-1 has read it')
  await expect(under(3)).toContainText('lead-1 has read it')
  await expect(under(4)).toContainText(/lead-1 is on it since \d\d:09/)
  await expect(under(4).locator('.dots')).toBeVisible()
  await expect(place.locator('.dots')).toHaveCount(1)
  await under(4).scrollIntoViewIfNeeded()
  await tab.screenshot({ path: info.outputPath('stands.png') })
  company.answers['page.talk'] = talk({ is: 'taken', ...by, since: '2026-05-04T11:09:00Z' })
  company.move('staff')
  await expect(under(4)).toContainText('lead-1 has read it')
  await expect(place.locator('.dots')).toHaveCount(0)
  company.answers['page.talk'] = talk()
  company.move('mail')
  await expect(under(4)).toContainText('Read by lead-1')
})

/** Break: leave out the timer of `draw`, or give a word that went to nobody the words of one that nobody has read. */
for (const [stands, first, late] of [
  [{ is: 'sent', to: 'lead-1' }, 'Sent to lead-1', 'lead-1 hasn’t read it yet'],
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

// Breaks: leave the end out of `KINDS`; call it what he said; or leave its requests, what it was split into or a comment's browser out.
test('the end of each piece stands in the chat of its task, and every entry names its piece', async ({ company, page }, info) => {
  const talk = await opened(company, page)
  await grown(page)
  await expect(talk.locator('.theirs > p')).toContainText(['Delivery was split into Calendar, Map', 'acme/site/pull/12', 'Calendar is done: acme/site/pull/12'])
  await expect(talk.locator('.yours', { hasText: 'Show the bus stop too.' }).locator('small')).toHaveText(/ · from browser · Map · \d\d:30$/)
  await expect(talk.locator('.yours', { hasText: 'Print the day on the bill too.' }).locator('small')).toHaveText(/ · from browser · \d\d:20$/)
  await expect(talk.locator('.theirs', { hasText: 'The calendar is ready' }).locator('small')).toHaveText(/^lead-1 · Calendar · /)
  await talk.getByRole('button', { name: 'Ask the lead now' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('epic.png') })
})
