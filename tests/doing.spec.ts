import { expect, test } from './open.js'

/** 45 minutes after the first member took the piece on the calendar. */
const NOW = new Date('2026-05-04T10:20:00Z')
const LONG = 'The days without delivery, with every holiday of each town the garden shop sells to'

// Breaks: take the first piece for the one written last; cut its title after two lines; leave its short name out; count the piece on hold; say of one who sleeps that they work on something; or say "At rest" of a member at work whose pieces are not shown.
test('a member in the list says which piece they hold, of several the latest, and since when they are at work', async ({ company, page }, info) => {
  await page.clock.setFixedTime(NOW)
  const [shop, bus, , maps] = company.answers['page.tasks']!.tasks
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
  await expect(does).toHaveText(/^Calendar: days without deliveryOld maps for 45 minAt rest since/)
  // One who sleeps works on nothing.
  await ring.getByRole('button', { name: 'rev-1' }).click()
  await expect(does).toHaveText('Asleep until a message comes')
  company.answers['page.members']!.members.find(({ name }) => name === 'rev-1')!.state = 'working'
  company.move('staff')
  await expect(does).toContainText('Works on something hidden here')
  // Without any moment nobody says which is the latest.
  for (const row of [...shop.rows, ...bus.rows]) row.written = null
  company.move('store')
  await ring.getByRole('button', { name: 'dev-1' }).click()
  await expect(does).toContainText('Has 3 pieces')
})

// Break: leave the state out of the words.
test('a member whom a question in their window holds up says so in the list', async ({ company, page }, info) => {
  const member = company.answers['page.members']!.members.find(({ name }) => name === 'dev-2')!
  member.state = 'stuck'
  await company.open('/#ring')
  const ring = page.getByRole('region', { name: 'Interactions' })
  await ring.getByRole('button', { name: 'dev-2' }).click()
  await expect(ring.locator('.told .doing')).toContainText('Waits for an answer in its own window since')
  await page.screenshot({ path: info.outputPath('stuck.png') })
})
