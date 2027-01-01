import { expect, test } from './open.js'

/** 45 minutes after the first member took the piece on the calendar. */
const NOW = new Date('2026-05-04T10:20:00Z')
const LONG = 'The days without delivery, with every holiday of each town the garden shop sells to'

// Breaks: take the first piece for the one written last; cut its title after two lines; leave its short name out; count the piece on hold; say of one who sleeps that they work on something; or say "At rest" of a member at work whose pieces are not shown.
test('a member in the list says which piece they hold, of several the latest, and since when they are at work', async ({ company, page }, info) => {
  await page.clock.setFixedTime(NOW)
  // How each one stands, from its state alone, as a co before `stands` tells it.
  for (const member of company.answers.members!.members) {
    delete member.stands
    delete member.holds
  }
  const [shop, bus, , maps] = company.answers.tasks!.tasks
  const held = shop.rows[0]!
  const piece = (id: string, written: string | null, on_hold: string | null = null) => ({ ...held, id, label: id, taken: null, written, on_hold })
  shop.rows = [
    piece('Till', '2026-05-04T08:00:00Z'),
    { ...piece('Calendar', '2026-05-04T09:35:00Z'), label: LONG },
    piece('Stock', '2026-05-04T10:00:00Z', 'the spring'),
  ]
  bus.rows = [piece('Stops', null)]
  maps.rows = [{ ...held, owners: ['dev-2'] }]
  await company.open('/#ring')
  const ring = page.getByRole('region', { name: 'Interactions' })
  const does = ring.locator('.told .doing')
  await ring.getByRole('button', { name: 'dev-1' }).click()
  await expect(does).toContainText(LONG)
  await expect(does).toContainText('One of 3 pieces, Garden shop, Calendar')
  await expect(does).toContainText('At work since')
  // A long title is there to its last word.
  const hidden = await does.locator('b').evaluate((title) => title.scrollHeight - title.clientHeight)
  expect(hidden).toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath('list.png') })
  await ring.getByRole('button', { name: 'dev-2' }).click()
  await expect(does).toHaveText(/^Days without deliveryOld maps for 45 min, CalendarAt rest since/)
  // One who sleeps works on nothing.
  await ring.getByRole('button', { name: 'rev-1' }).click()
  await expect(does).toHaveText('Asleep until a message comes')
  company.answers.members!.members.find(({ name }) => name === 'rev-1')!.state = 'working'
  company.move('staff')
  await expect(does).toContainText('Works on something hidden here')
  // Without any moment nobody says which is the latest.
  for (const row of [...shop.rows, ...bus.rows]) row.written = null
  company.move('store')
  await ring.getByRole('button', { name: 'dev-1' }).click()
  await expect(does).toContainText('Has 3 pieces')
})

// Break: read the members for `staff` alone in page/reading.js.
for (const mark of ['store', 'runs'] as const)
  test(`what a member waits for is read anew when ${mark} moves`, async ({ company, page }) => {
    const member = company.answers.members!.members.find(({ name }) => name === 'dev-2')!
    const waits = { is: 'waits' as const, task: null, row: null, whom: [], since: member.since }
    Object.assign(member, { state: 'idle', stands: { ...waits, for: 'run' } })
    await company.open('/#ring')
    const ring = page.getByRole('region', { name: 'Interactions' })
    await ring.getByRole('button', { name: 'dev-2' }).click()
    await expect(ring.locator('.told .doing')).toContainText('Waits for a test run')
    member.stands = { ...waits, for: 'merge' }
    company.move(mark)
    await expect(ring.locator('.told .doing')).toContainText('Waits for a merge')
  })

// Breaks: leave out whom one waits for; name the owner where nobody is named; call one free that waits for nothing it can name.
test('the list says what a member waits for, that they are free, or why they can’t work', async ({ company, page }) => {
  const member = company.answers.members!.members.find(({ name }) => name === 'dev-2')!
  const waits = { is: 'waits' as const, for: 'run' as const, task: null, row: null, whom: [] as string[], since: member.since }
  const told: [NonNullable<typeof member.stands> | null, RegExp][] = [
    [waits, /Waits for a test run since/],
    [{ ...waits, for: 'review', whom: ['rev-1', 'dev-1'] }, /Waits for a review by rev-1 and dev-1 since/],
    [{ ...waits, for: 'answer' }, /Waits for an answer since/],
    [{ ...waits, for: null, since: null }, /Waits$/],
    [null, /Free since/],
    [{ is: 'unable', why: 'limit' }, /Out of usage since/],
  ]
  member.state = 'idle'
  member.holds = null
  for (const [stands, words] of told) {
    member.stands = stands
    await company.open('/#ring')
    await page.reload()
    const ring = page.getByRole('region', { name: 'Interactions' })
    await ring.getByRole('button', { name: 'dev-2' }).click()
    await expect(ring.locator('.told .doing')).toHaveText(words)
  }
})

// Break: leave the state out of the words.
test('a member whom a question in their window holds up says so in the list', async ({ company, page }, info) => {
  const member = company.answers.members!.members.find(({ name }) => name === 'dev-2')!
  member.state = 'stuck'
  member.stands = { is: 'unable', why: 'question' }
  await company.open('/#ring')
  const ring = page.getByRole('region', { name: 'Interactions' })
  await ring.getByRole('button', { name: 'dev-2' }).click()
  await expect(ring.locator('.told .doing')).toContainText('Waits for an answer in its own window since')
  await page.screenshot({ path: info.outputPath('stuck.png') })
})

// Breaks: name the piece written last in place of the one in their chat; say nothing of a review; or tell what another of their pieces waits for as what this one does.
test('a member shows what their chat holds, and what that waits for', async ({ company, page }, info) => {
  const member = company.answers.members!.members.find(({ name }) => name === 'dev-1')!
  const [shop] = company.answers.tasks!.tasks
  const held = shop.rows[0]!
  const piece = (id: string, written: string) => ({ ...held, id, label: id, owners: ['dev-1'], taken: null, written, on_hold: null })
  shop.rows = [piece('Till', '2026-05-04T08:00:00Z'), piece('Calendar', '2026-05-04T09:35:00Z')]
  const till = { action: 'Till', task: shop.id, row: 'Till', waits: null }
  const waits = { is: 'waits' as const, for: 'answer' as const, task: shop.id, row: 'Calendar', whom: [], since: member.since }
  const told: [Partial<typeof member>, RegExp][] = [
    [{ state: 'working', stands: null, holds: till }, /^Till.*At work/],
    // Between two turns they work on it still, and nothing says since when.
    [{ state: 'idle', stands: null, holds: till }, /^Till.*At work$/],
    [{ state: 'idle', stands: waits, holds: { ...till, waits: 'its review' } }, /^Till.*Waits for its review$/],
    [{ state: 'idle', stands: { ...waits, row: 'Till', for: 'merge' }, holds: { ...till, waits: 'its merge' } }, /^Till.*Waits for a merge since/],
    [{ state: 'idle', stands: { ...waits, for: 'merge' }, holds: { action: 'review of site#12', task: shop.id, row: null, waits: null } }, /^Review of site#12Garden shopWaits for a merge for Calendar since/],
    // Another task's piece of the same name is another piece.
    [{ state: 'idle', stands: { ...waits, task: 'T-0002', row: 'Till', for: 'merge' }, holds: till }, /^Till.*Waits for a merge for Till since/],
    [{ state: 'working', stands: null, holds: { action: 'review of site#12', task: shop.id, row: null, waits: null } }, /^Review of site#12Garden shop.*At work/],
  ]
  for (const [now, words] of told) {
    Object.assign(member, now)
    await company.open('/#ring')
    await page.reload()
    const ring = page.getByRole('region', { name: 'Interactions' })
    await ring.getByRole('button', { name: 'dev-1' }).click()
    await expect(ring.locator('.told .doing')).toHaveText(words)
  }
  await page.screenshot({ path: info.outputPath('review.png') })
})
