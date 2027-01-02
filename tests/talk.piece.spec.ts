// The chat of a piece, and the line that says who reads what he writes there.

import type { Page } from '@playwright/test'
import type { Reads, Said, Talk } from '../page/answers.js'
import { type Company, expect, rest, test } from './open.js'
import { row } from './pieces.js'
import { about, answering, grown, page as part } from './talk.js'

const word = (id: string, of: string, text: string): Said =>
  ({ place: `2026-05-04T09:00:00/${id}`, day: '2026-05-04', at: '2026-05-04T09:00:00+00:00', kind: 'word', id, text, task: 'T-0001', row: of, readers: [], settled: [] })
const working = (by: string | null, works: boolean, of = 'Walls'): Reads => ({ is: 'piece', key: `developer/work/T-0001/${of}`, by, works })

/** A task of these pieces, whose talks answer by the row asked for. */
function pieces(company: Company, talks: Record<string, Talk>, ids = ['Walls', 'Roof']) {
  const [first] = company.answers.tasks!.tasks
  first!.filled = { done: 0, all: ids.length }
  company.answers['page.rows'] = { rows: ids.map((id) => row(id, 'held')) }
  answering(company)
  company.part = (asked) => talks[asked.get('row') ?? '']
}

/** Opens the chat on the card that the address names. */
async function chat(page: Page) {
  await page.locator('#card').getByRole('button', { name: /^Chat/ }).click()
  const talk = page.locator('#card .talk')
  return { talk, text: talk.getByRole('textbox', { name: 'Write here' }), send: talk.getByRole('button', { name: 'Send', exact: true }), reader: talk.locator('.readby') }
}

// Breaks: ask for the talk of the whole task; send a comment or how far he read without the row; or share what he typed between the chats.
test('the card of each piece has its own chat, and a comment there is about that piece', async ({ company, page }, info) => {
  pieces(company, {
    '': { ...part(3, 1), goes_to: { is: 'member', lead: 'lead-1', why: 'epic' } },
    Walls: { entries: [word('W-0011', 'Walls', 'How high are the walls?')], next: null, hidden: 0, goes_to: working('dev-3', true) },
    Roof: { entries: [word('W-0012', 'Roof', 'Which tiles?')], next: null, hidden: 0, goes_to: working(null, false, 'Roof') },
  })
  await company.open('/#task/T-0001%2FWalls')
  const { talk, text, send, reader } = await chat(page)
  await expect(talk.locator('.log li.yours')).toHaveText([/^How high are the walls\?/])
  await expect(reader).toHaveText('dev-3 works on it')
  await expect.poll(() => company.seen).toEqual([{ send: 'seen', task: 'T-0001', row: 'Walls', place: '2026-05-04T09:00:00/W-0011' }])
  await page.screenshot({ path: info.outputPath('piece.png') })
  await page.setViewportSize({ width: 393, height: 659 })
  await expect(reader).toBeInViewport()
  await page.screenshot({ path: info.outputPath('phone.png') })
  await text.fill('Two metres')
  await send.click()
  await expect(text).toHaveValue('')
  expect(about(company).map(({ word }) => word)).toEqual([{ says: 'about', task: 'T-0001', row: 'Walls', text: 'Two metres' }])
  await text.fill('Not sent yet')

  await page.evaluate(() => { location.hash = '#task/T-0001%2FRoof' })
  await expect(page.locator('#card-title')).toHaveText('The Roof')
  const roof = await chat(page)
  await expect(roof.talk.locator('.log li.yours')).toHaveText([/^Which tiles\?/])
  await expect(roof.reader).toHaveText('Waits, nobody works on it')
  await expect(roof.text).toHaveValue('')
  await page.evaluate(() => { location.hash = '#task/T-0001%2FWalls' })
  await expect(page.locator('#card-title')).toHaveText('The Walls')
  await expect((await chat(page)).text).toHaveValue('Not sent yet')
})

// Break: name the second row of one word by its id in the page, which no plan knows.
test('the second piece of one word has the chat, the questions and the decisions of that word', async ({ company, page }) => {
  pieces(company, { Walls: { entries: [word('W-0011', 'Walls', 'How high are the walls?')], next: null, hidden: 0, goes_to: working('dev-3', true) } }, ['Walls', 'Walls~2'])
  const { waits } = company.answers
  waits!.items = [{ ...waits!.items[0]!, n: 1, what: 'Brick or wood?', row: 'Walls' }]
  company.answers.tasks!.tasks[0]!.decisions = [{ id: 'P-0002', day: '2026-05-04', text: 'Brick, not wood.', rows: ['Walls'] }]
  await company.open('/#task/T-0001%2FWalls~2')
  await expect(page.locator('#card .tile.decisions li')).toHaveText([/^Brick, not wood\./])
  await expect(page.locator('#card .tile.needs .say')).toHaveText('Brick or wood?')
  const { talk, text, send, reader } = await chat(page)
  await expect(talk).toContainText('How high are the walls?')
  await expect(reader).toHaveText('dev-3 works on it')
  await expect.poll(() => company.seen).toEqual([{ send: 'seen', task: 'T-0001', row: 'Walls', place: '2026-05-04T09:00:00/W-0011' }])
  await text.fill('Two metres')
  await send.click()
  await expect(text).toHaveValue('')
  expect(about(company).map(({ word }) => word)).toEqual([{ says: 'about', task: 'T-0001', row: 'Walls', text: 'Two metres' }])
})

// Break: send the number that stands for a hidden name as a row, which co refuses.
test('a piece whose name is hidden has the chat of its task', async ({ company, page }) => {
  pieces(company, { '': { ...part(3, 1), goes_to: { is: 'member', lead: 'lead-1', why: 'epic' } } })
  company.answers['page.rows'] = { rows: [row('Walls', 'held'), { ...row('Roof', 'held'), id: null, label: null, text: null }] }
  await company.open('/#task/T-0001%2Frow%202')
  const { talk, text, send, reader } = await chat(page)
  await expect(page.locator('#card .page h3').first()).toHaveText(/^Chat of /)
  await expect(talk.getByText('Sentence 3', { exact: true })).toBeVisible()
  await expect(reader).toHaveText('lead-1 answers here')
  await expect.poll(() => company.seen).toEqual([{ send: 'seen', task: 'T-0001', place: 'p3' }])
  await text.fill('Which one is this?')
  await send.click()
  await expect(text).toHaveValue('')
  expect(about(company).map(({ word }) => word)).toEqual([{ says: 'about', task: 'T-0001', text: 'Which one is this?' }])
  // It is the chat of the task, with its questions.
  await expect(talk).toContainText('Offer delivery on Sundays?')
})

// Breaks: guess a row in the chat of a task with two pieces; or send none where the single piece is the one asked.
for (const [name, goes, sent] of [
  ['one piece names that piece', working('dev-3', true, 'Menu~2'), { row: 'Menu~2' }],
  ['one piece whose name is hidden names none', { ...working('dev-3', true), key: null }, {}],
  ['two pieces names none', { is: 'member', lead: 'lead-1', why: 'epic' }, {}],
] as [string, Reads, object][])
  test(`a comment in the chat of a task with ${name}`, async ({ company, page }) => {
    pieces(company, { '': { ...part(2, 1), goes_to: goes } })
    await company.open('/#task/T-0001')
    const { text, send, reader } = await chat(page)
    await expect(reader).not.toBeEmpty()
    await text.fill('On Sundays too')
    await send.click()
    await expect(text).toHaveValue('')
    expect(about(company).map(({ word }) => word)).toEqual([{ says: 'about', task: 'T-0001', ...sent, text: 'On Sundays too' }])
  })

// Breaks: say that nobody has a piece whose member has no name here; leave out why no piece is asked; or read it once alone.
test('the line at the field says who reads him, and follows each change', async ({ company, page }) => {
  const talk: Talk = part(60, 11, 'p11')
  pieces(company, { Walls: talk })
  await company.open('/#task/T-0001%2FWalls')
  const { talk: place, text, reader } = await chat(page)
  await expect(place.getByText('Sentence 60', { exact: true })).toBeVisible()
  await expect(reader).toBeHidden()
  await text.fill('While I write')
  const lead = { is: 'member', lead: 'lead-1' } as const
  for (const [goes, says] of [
    [working(null, false), 'Waits, nobody works on it'],
    [working('dev-3', false), 'dev-3 has it and is called back'],
    [working(null, true), 'A member works on it'],
    [{ ...lead, why: 'epic' }, 'lead-1 answers here'],
    [{ ...lead, why: 'over' }, 'This piece is over. lead-1 answers here'],
    [{ ...lead, why: 'closed' }, 'This task is closed. lead-1 answers here'],
    [{ ...lead, why: 'no_piece' }, 'This piece is not in the plan. lead-1 answers here'],
    [{ ...lead, lead: null, why: 'other_program' }, 'Whoever has this piece can’t be asked here. The manager answers here'],
    [{ ...lead, why: 'a later reason' }, 'lead-1 answers here'],
  ] as [Reads, string][]) {
    talk.goes_to = goes
    company.move('store')
    await expect(reader).toHaveText(says)
  }
  // Nothing was said, and no log moved: a member began a turn.
  talk.goes_to = working('dev-3', false)
  company.move('store')
  await expect(reader).toHaveText('dev-3 has it and is called back')
  talk.goes_to = working('dev-3', true)
  company.move('staff')
  await expect(reader).toHaveText('dev-3 works on it')
  await expect(text).toBeFocused()
  await expect(text).toHaveValue('While I write')
})

// Break: let what is joined of two parts lose it.
test('who reads him stays once older entries are read', async ({ company, page }) => {
  const newest: Talk = { ...part(60, 11, 'p11'), goes_to: working('dev-3', true) }
  pieces(company, {})
  company.part = (asked) => (asked.has('before') ? { ...part(10, 1), goes_to: working(null, false) } : newest)
  await company.open('/#task/T-0001%2FWalls')
  const { talk, reader } = await chat(page)
  await talk.getByRole('button', { name: 'Earlier' }).click()
  await expect(talk.getByText('Sentence 1', { exact: true })).toBeAttached()
  await expect(reader).toHaveText('dev-3 works on it')
  newest.entries.unshift({ ...part(61, 61).entries[0]! })
  company.move('mail')
  await expect(talk.getByText('Sentence 61', { exact: true })).toBeAttached()
  await expect(talk.getByText('Sentence 1', { exact: true })).toBeAttached()
  await expect(reader).toHaveText('dev-3 works on it')
})

const waiting = (id: string): Said => ({ ...word(id, 'Walls', 'How high?'), to_lead: true, stands: { is: 'sent', to: null, since: '2026-05-04T09:00:00+00:00' } } as Said)
const sends = (company: Company) => about(company).map(({ form, word }) => ({ form, word }))

// Breaks: draw the button where co does not offer it; lose why a press was refused once the talk is read anew; or name the piece on its own card.
test('a comment that nobody has read goes to the lead, and a refusal says who has it', async ({ company, page }, info) => {
  const ended: Said = { place: '2026-05-04T08:00:00/end-1', day: '2026-05-04', at: '2026-05-04T08:00:00+00:00', kind: 'ended', row: 'Walls', end: 'done', prs: ['https://github.com/acme/site/pull/12'] }
  const talks: Record<string, Talk> = { Walls: { entries: [waiting('W-0012'), word('W-0011', 'Walls', 'Why?'), ended], next: null, hidden: 0, goes_to: working(null, false) } }
  pieces(company, talks)
  await company.open('/#task/T-0001%2FWalls')
  const { talk } = await chat(page)
  const ask = talk.getByRole('button', { name: 'Ask the lead now' })
  await grown(page)
  await rest(page)
  await expect(ask).toHaveCount(1)
  await expect(talk.locator('.theirs > p')).toHaveText('This piece is done: acme/site/pull/12')
  await expect(talk.locator('.yours small').first()).not.toContainText('Walls')
  await page.screenshot({ path: info.outputPath('ask.png') })

  const answer = Promise.withResolvers<void>()
  company.press = async (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'Ask the lead now', mark: 'c4' } }
    await answer.promise
    return { refused: 'dev-3 has read W-0012' }
  }
  await ask.click()
  const told = talk.locator('.lead [role=status]')
  await expect(told).toHaveText('Sent. Waiting for the answer…')
  // Somebody reads it while the press is on its way.
  talks.Walls!.entries[0] = { ...word('W-0012', 'Walls', 'How high?'), stands: { is: 'taken', by: 'dev-3', role: 'developer', since: null } } as Said
  company.move('mail')
  await expect(ask).toHaveCount(0)
  answer.resolve()
  await expect(told).toHaveText('dev-3 has read W-0012')
  await expect(talk).toContainText('dev-3 has read it')
  expect(sends(company).map(({ word }) => word)).toEqual([{ says: 'to_lead', word: 'W-0012' }])
})

// Break: begin a new press after one without an answer, which would ask the lead twice; or forget it in another chat.
test('a press without an answer goes again as it was, from another chat too', async ({ company, page }) => {
  const talks: Record<string, Talk> = Object.fromEntries(['', 'Walls'].map((of) => [of, { entries: [waiting('W-0012')], next: null, hidden: 0, goes_to: working(null, false) }]))
  pieces(company, talks)
  company.press = (sent) => (sent.send === 'ask' ? { ask: { sentence: 'Ask the lead now', mark: 'c4' } } : undefined)
  await company.open('/#task/T-0001%2FWalls')
  const { talk } = await chat(page)
  await grown(page)
  await rest(page)
  await talk.getByRole('button', { name: 'Ask the lead now' }).click()
  await expect(page.locator('#card .talk .lead')).toContainText('No answer came.')
  await page.evaluate(() => { location.hash = '#task/T-0001' })
  await expect(page.locator('#card-title')).not.toHaveText('The Walls')
  const again = (await chat(page)).talk.getByRole('button', { name: 'Send it again' })
  await grown(page)
  await rest(page)
  answering(company)
  await again.click()
  await expect(again).toHaveCount(0)
  const [first, second, ...others] = sends(company)
  expect([second, others]).toEqual([first, []])
})

// Break: go by the entry alone, which an older part of the talk holds as it was before the press.
test('an older comment that went to the lead is not offered again', async ({ company, page }) => {
  const newest = part(60, 11, 'p11')
  pieces(company, {})
  company.part = (asked) => ({ ...(asked.has('before') ? { entries: [waiting('W-0012')], next: null, hidden: 0 } : newest), goes_to: working(null, false) })
  await company.open('/#task/T-0001%2FWalls')
  const { talk } = await chat(page)
  await grown(page)
  await talk.getByRole('button', { name: 'Earlier' }).click()
  await expect(talk.locator('.lead')).toBeAttached()
  await rest(page)
  await talk.getByRole('button', { name: 'Ask the lead now' }).click()
  await expect(talk.locator('.lead')).toHaveText('It was handed on.')
  newest.entries.unshift(part(61, 61).entries[0]!)
  company.move('mail')
  await expect(talk.getByText('Sentence 61', { exact: true })).toBeAttached()
  await expect(talk.getByRole('button', { name: 'Ask the lead now' })).toHaveCount(0)
})

// Breaks: let the focus fall to the page as the button goes; or press it by the mouse alone.
test('a press by the keyboard leaves the keyboard in the chat', async ({ company, page }) => {
  pieces(company, { Walls: { entries: [waiting('W-0012')], next: null, hidden: 0, goes_to: working(null, false) } })
  await company.open('/#task/T-0001%2FWalls')
  const { talk } = await chat(page)
  await talk.getByRole('button', { name: 'Ask the lead now' }).focus()
  await page.keyboard.press('Enter')
  await expect(talk.locator('.lead')).toHaveText('It was handed on.')
  expect(await talk.evaluate((one) => one.contains(document.activeElement))).toBe(true)
})

// Breaks: call a dropped piece "this" in the chat of a task with one piece left; or keep what the chat was told first once the task gets a second.
test('the chat of a task names the piece that ended, and each entry’s once it has several', async ({ company, page }) => {
  const ended: Said = { place: '2026-05-04T10:00:00/end-1', day: '2026-05-04', at: '2026-05-04T10:00:00+00:00', kind: 'ended', row: 'Fence', end: 'dropped', prs: [] }
  pieces(company, { '': { entries: [ended, word('W-0011', 'Walls', 'How high?')], next: null, hidden: 0 } }, ['Walls'])
  await company.open('/#task/T-0001')
  const { talk } = await chat(page)
  await expect(talk.locator('.theirs > p')).toHaveText('Fence was dropped')
  const foot = talk.locator('.yours small')
  await expect(foot).not.toContainText('Walls')
  company.answers.tasks!.tasks[0]!.filled = { done: 0, all: 2 }
  company.move('store')
  await expect(foot).toContainText('Walls')
})

// Breaks: show the questions or decisions of the whole task, or of another piece; leave a tile over another one; or leave the piece out at a question in the task's chat.
test('the card of a piece has its own questions and decisions', async ({ company, page }, info) => {
  pieces(company, { '': part(1, 1), Walls: part(1, 1), Roof: part(1, 1) })
  const [first] = company.answers.tasks!.tasks
  first!.decisions = [
    { id: 'P-0003', day: '2026-05-04', text: 'All of it is red.', rows: [] },
    { id: 'P-0002', day: '2026-05-04', text: 'Brick, not wood.', rows: ['Walls', 'Roof'] },
  ]
  const [item] = company.answers.waits!.items
  company.answers.waits!.items = [{ ...item!, n: 1, what: 'How high are the walls?', row: 'Walls' }, { ...item!, n: 2, what: 'Who pays?', row: undefined }]
  const card = page.locator('#card')
  const apart = () => card.locator('.home > .tile:visible').evaluateAll((all) => {
    const boxes = all.map((one) => one.getBoundingClientRect())
    return boxes.every((a, i) => boxes.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1))
  })
  const sizes = [{ width: 1280, height: 800 }, { width: 393, height: 659 }, { width: 760, height: 360 }]
  await company.open('/#task/T-0001%2FWalls')
  for (const [piece, asks, decides] of [['Walls', true, true], ['Roof', false, true], ['Walls', true, false]] as const) {
    if (!decides) {
      first!.decisions = []
      company.move('store')
    }
    await page.evaluate((to) => { location.hash = `#task/T-0001%2F${to}` }, piece)
    await expect(page.locator('#card-title')).toHaveText(`The ${piece}`)
    await expect(card.locator('.tile.needs')).toBeVisible({ visible: asks })
    await expect(card.locator('.tile.decisions')).toBeVisible({ visible: decides })
    for (const size of sizes) {
      await page.setViewportSize(size)
      await rest(page)
      expect(await apart(), `${piece} at ${size.width}`).toBe(true)
      await page.screenshot({ path: info.outputPath(`${piece}-${decides}-${size.width}.png`) })
    }
    await page.setViewportSize(sizes[0]!)
    if (asks) await expect(card.locator('.tile.needs .say')).toHaveText('How high are the walls?')
    if (decides) await expect(card.locator('.tile.decisions li')).toHaveText([/^Brick, not wood\./])
  }
  await expect(card.locator('.tile.status .now')).toHaveText('Waits for you')
  const { talk } = await chat(page)
  await expect(talk).toContainText('How high are the walls?')
  await expect(talk).not.toContainText('Who pays?')
  await expect(talk.locator('.ask .of')).toBeHidden()
  await page.evaluate(() => { location.hash = '#task/T-0001' })
  await expect((await chat(page)).talk).toContainText('Who pays?')
  const asks = page.locator('#card .talk .ask')
  await expect(asks.filter({ hasText: 'How high are the walls?' }).locator('.of')).toHaveText('Walls')
  await expect(asks.filter({ hasText: 'Who pays?' }).locator('.of')).toBeHidden()
  await page.screenshot({ path: info.outputPath('asks.png') })
})
