import type { InChat, Member, Moved, OpenAsk } from '../page/answers.js'
import { links } from '../page/ring/links.js'
import { sample } from './answers.js'
import { expect, test } from './open.js'

const line = (kind: string) => `#ring .line.${kind}`

test('the ring shows who waits for whom, and a member tells what it waits for', async ({ company, page }, info) => {
  await company.open('/#ring')
  const ring = page.getByRole('region', { name: 'Interactions' })
  await expect(ring.locator('.owner')).toHaveText('5You')
  await expect(ring.locator('.legend')).toContainText('1 member waits for your answer')
  await expect(ring.locator('.legend')).toContainText('1 question waits')
  await expect(ring.locator('.legend')).toContainText('1 review waits')
  await expect(ring.locator('.legend')).toContainText('4 messages')
  await expect(ring.locator('.legend')).toContainText('1 older or postponed question is not shown')
  for (const [kind, count] of [['you', 1], ['asks', 1], ['review', 1], ['wrote', 1]] as const) {
    await expect(page.locator(line(kind))).toHaveCount(count)
  }

  const member = ring.getByRole('button', { name: 'dev-1' })
  await member.click()
  await expect(member).toHaveAttribute('aria-pressed', 'true')
  await expect(ring.locator('.told')).toContainText('waits for you')
  await expect(ring.locator('.told')).toContainText('waits for a review by rev-1')
  await expect(ring.locator('.told')).toContainText('owes dev-2 an answer')
  await expect(ring.locator('.told')).toContainText('2 messages with rev-1')
  await page.screenshot({ path: info.outputPath('ring.png') })
  await ring.getByRole('button', { name: 'Garden shop' }).click()
  await expect(page.getByRole('dialog', { name: 'Garden shop' })).toBeVisible()
})

// Breaks: go by the turn alone in page/ring/links.js.
test('a member between two turns on a piece is not told from one in a turn', () => {
  const holds = { action: 'Till', task: 'T-0001', row: 'Till', waits: null }
  const member = (name: string, holds: InChat | null): Member => ({ name, role: null, state: 'idle', since: null, stands: null, holds })
  const members = { members: [member('has', holds), member('waits', { ...holds, waits: 'its review' }), member('free', null)] }
  const traffic = { ...sample().traffic, since: '2026-05-04T10:00:00Z', messages: [] }
  expect(links({ members, traffic, asks: [], waits: null })!.members.map(({ name, working }) => [name, working])).toEqual([['has', true], ['waits', false], ['free', false]])
})

// Break: say that nobody waits for a member whose only question is an old one.
test('a member whose only question is an old one has none open right now', async ({ company, page }) => {
  const { answers } = company
  answers.asks = answers.asks!.filter(({ state }) => state === 'old').map((ask) => ({ ...ask, from: 'dev-3' }))
  answers.traffic!.messages = []
  await company.open('/#ring')
  const ring = page.getByRole('region', { name: 'Interactions' })
  await ring.getByRole('button', { name: 'dev-3' }).click()
  await expect(ring.locator('.told')).toContainText('No open question or message right now')
  await expect(ring.locator('.legend')).toContainText('1 older or postponed question is not shown')
})

test('a new message is read alone, and the member pressed stays', async ({ company, page }) => {
  await company.open('/#ring')
  const member = page.getByRole('button', { name: 'dev-2' })
  await member.click()
  await expect(page.locator('#read')).toContainText('Read at')
  company.reads()
  const { answers } = company
  answers.asks = answers.asks!.filter(({ id }) => id !== 'M-200014')
  answers.traffic!.messages.push({ id: 'M-200015', at: '2026-05-04T10:20:00Z', from: 'dev-1', to: ['dev-2'], kind: 'answer', re: 'M-200014', task: 'T-0004' })
  company.move('mail')
  // One light runs along the line between the two, and leaves.
  await expect(page.locator('#ring .sent')).toHaveCount(1)
  await expect(page.locator('#ring .sent')).toHaveCount(0)
  await expect(page.locator('#ring .legend')).toContainText('5 messages')
  await expect(page.locator(line('asks'))).toHaveCount(0)
  await expect(member).toHaveAttribute('aria-pressed', 'true')
  await expect(member).toBeFocused()
  expect(company.reads()).toEqual(['messages'])
})

// Break: read the asks beside the stream, or have the stream send them all where one changed.
test('an ask that changes comes alone', async ({ company, page }) => {
  await company.open('/#ring')
  await expect(page.locator('#read')).toContainText('Read at')
  const first = company.answers.asks!.find(({ state }) => state === 'waiting')!
  first.state = 'parked'
  company.streamed = []
  company.move('mail')
  await expect(page.locator('#ring .legend')).toContainText('2 older or postponed questions are not shown')
  expect(company.streamed.flat()).toEqual([JSON.stringify({ ask: [first.id, first.to] })])
})

test('the messages after the last one held join it, and those over half an hour go', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T10:20:00Z' })
  const ask = (id: string, state: OpenAsk['state']): OpenAsk => ({ id, since: '2026-05-04T09:00:00Z', from: 'dev-1', to: 'dev-2', read: null, review: false, state, task: null })
  const sent = (id: string, at: string): Moved => ({ id, at, from: 'dev-1', to: ['dev-2'], kind: 'answer', re: null, task: null })
  company.answers.asks = [ask('M-1', 'old'), ask('M-2', 'old'), ask('M-3', 'parked')]
  const traffic = company.answers.traffic = { messages: [sent('M-10', '2026-05-04T09:55:00Z'), sent('M-11', '2026-05-04T10:15:00Z')], more: false }
  await company.open('/#ring')
  const legend = page.locator('#ring .legend')
  await expect(legend).toContainText('2 messages')
  await expect(legend).toContainText('3 older or postponed')
  company.streamed = []
  traffic.messages.push(sent('M-12', '2026-05-04T10:20:00Z'))
  company.move('mail')
  await expect(legend).toContainText('3 messages')
  await expect(legend).toContainText('3 older or postponed')
  expect(company.streamed).toEqual([['{"message":"M-12"}']])

  // The first is over half an hour old now, and co lets go of it.
  await page.clock.setSystemTime('2026-05-04T10:26:00Z')
  traffic.messages.shift()
  traffic.messages.push(sent('M-13', '2026-05-04T10:26:00Z'))
  company.move('mail')
  await expect.poll(() => company.streamed.at(-1)).toEqual(['{"message":"M-13"}'])
  await expect(legend).toContainText('3 messages')
})

test('a message hidden from now on goes, and a renamed member has one name', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T10:20:00Z' })
  const sent = (id: string, from: string): Moved => ({ id, at: '2026-05-04T10:15:00Z', from, to: ['dev-2'], kind: 'answer', re: null, task: null })
  const traffic = company.answers.traffic = { messages: [sent('M-10', 'ann'), sent('M-11', 'ann')], more: false }
  const ann = { name: 'ann', role: 'member', state: 'idle' as const, since: '2026-05-04T10:00:00Z' }
  company.answers.members!.members.push(ann)
  await company.open('/#ring')
  const legend = page.locator('#ring .legend')
  await expect(legend).toContainText('2 messages')

  traffic.messages.shift()
  company.move('unnamed')
  await expect(legend).toContainText('1 message ')

  ann.name = traffic.messages[0]!.from = 'bea'
  company.move('staff')
  await expect(page.getByRole('button', { name: 'bea' })).toBeVisible()
  company.move('mail')
  await expect(page.getByRole('button', { name: 'ann' })).toHaveCount(0)
})

test('the names of a big company never meet and never leave the page', async ({ company, page }, info) => {
  const names = Array.from({ length: 27 }, (_, i) => `${['developer', 'reviewer', 'lead'][i % 3]}-${i + 1}`)
  names[13] = 'the-developer-with-a-very-long-name-14'
  company.answers.members = {
    members: names.map((name, i) => ({ name, role: 'member', state: i % 4 ? 'working' : 'idle', since: '2026-05-04T10:00:00Z' })),
  }
  const at = '2026-05-04T10:20:00Z'
  const messages: Moved[] = Array.from({ length: 90 }, (_, i) => ({
    id: `M-${i}`, at, from: names[(i * 7) % 20], to: [names[(i * i + 3) % 20]], kind: 'ask', re: null, task: null,
  }))
  company.answers.asks = messages.filter((_, i) => i % 4 === 0).map(({ id, from, to }, i) => ({
    id, since: at, from, to: to[0], read: null, review: i % 3 === 0, state: 'waiting', task: null,
  }))
  company.answers.traffic = { messages, more: false }
  await company.open('/#ring')
  await expect(page.locator('.seat')).toHaveCount(28)
  const met = await page.locator('.seat span, .owner').evaluateAll((all) => {
    const boxes = all.map((one) => one.getBoundingClientRect())
    const out = boxes.filter(({ left, right }) => left < 0 || right > innerWidth).length
    const pairs = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))
    return { out, meet: pairs.length }
  })
  expect(met).toEqual({ out: 0, meet: 0 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({ path: info.outputPath('ring-big.png'), fullPage: true })
})

test('no name stays once what may be shown has changed', async ({ company, page }) => {
  await company.open('/#ring')
  await page.getByRole('button', { name: 'rev-1' }).click()
  company.answers = {}
  company.move('unnamed')
  await expect(page.getByText('The members can’t be read right now.')).toBeVisible()
  await expect(page.getByText('rev-1')).toHaveCount(0)
})

test('an answer that changes nothing of a member leaves the focus in what it tells', async ({ company, page }) => {
  await company.open('/#ring')
  await page.getByRole('button', { name: 'dev-1' }).click()
  const task = page.locator('#ring .told').getByRole('button', { name: 'Garden shop' })
  await task.focus()
  await expect(page.locator('#read')).toContainText('Read at')
  company.answers.traffic!.messages.push({ id: 'M-200016', at: '2026-05-04T10:21:00Z', from: 'rev-1', to: ['dev-2'], kind: 'ask', re: null, task: null })
  company.move('mail')
  await expect(page.locator('#ring .legend')).toContainText('5 messages')
  await expect(task).toBeFocused()
})
