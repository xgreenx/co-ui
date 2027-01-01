// The chat of a piece, and the line that says who reads what he writes there.

import type { Page } from '@playwright/test'
import type { Reads, Said, Talk } from '../page/answers.js'
import { type Company, expect, test } from './open.js'
import { row } from './pieces.js'
import { about, answering, page as part } from './talk.js'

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
