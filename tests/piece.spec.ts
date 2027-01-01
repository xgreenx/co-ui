// A press on a piece inside a big task opens the card of that piece, whatever its size on the screen.

import type { Page } from '@playwright/test'
import type { PlanRow } from '../page/answers.js'
import { type Company, drawNothing, expect as soon, names, rest, test } from './open.js'

test.use({ deep: true })
test.beforeEach(() => test.slow())
const expect = soon.configure({ timeout: 30_000 })

/** So far left of its card a planet stands, px. */
const BESIDE = 10

/** How much work the pieces are: `Gate` says none. */
const POINTS: Record<string, number> = { Survey: 5, Ground: 1, Walls: 3, Roof: 8, Fence: 0 }

const row = (id: string, state: PlanRow['state'], ...after: string[]): PlanRow =>
  ({ id, points: POINTS[id] ?? null, label: `The ${id}`, text: `${id}: all that the plan says of it`, owners: ['dev-3'], taken: null, state, after, elsewhere: [], words: [] })

/** Pieces on each orbit: under way, waiting for another and finished. */
const ROWS = [
  row('Survey', 'done'), row('Ground', 'held', 'Survey'), row('Walls', 'waiting', 'Ground'), row('Roof', 'waiting', 'Walls'),
  row('Fence', 'held'), row('Gate', 'waiting', 'Fence'),
]

/** Makes the first task a big one with these pieces; its name. */
function big(company: Company) {
  const [first, ...others] = company.answers.tasks!.tasks
  first!.filled = { done: 1, all: ROWS.length }
  first!.rows = ROWS.filter(({ state }) => state !== 'done').map(({ id, label, owners, taken }) => ({ id, label, says: null, owners, taken, written: null, free_for: null, on_hold: null }))
  for (const task of others) task.filled = null
  company.answers['page.rows'] = { rows: ROWS }
  return first!.title ?? first!.id
}

const title = (page: Page, id: string) => page.locator(`.space-title[data-task="${id}"]`)

/** Opens the page and flies into the big task. */
async function into(company: Company, page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await company.open()
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  await page.evaluate(drawNothing)
  await title(page, 'T-0001').focus()
  await page.keyboard.press('Enter')
  await expect(title(page, 'T-0001/Walls')).toBeAttached()
}

/** Where the planet of a piece stands, from beside its card while V is held. */
async function planet(page: Page, piece: string) {
  await names(page)
  const seen = page.locator(`.space-title[data-task="T-0001/${piece}"]:not(.space-unseen)`)
  await expect(seen).toBeVisible()
  await rest(page)
  const { x, y, height } = (await seen.boundingBox())!
  await page.keyboard.up('v')
  return { x: x - BESIDE, y: y + height / 2 }
}

/** What its card says of its points, before whose piece it is. */
const HEADS: Record<string, string> = { Survey: '5 points', Walls: '3 points', Roof: '8 points', Fence: '0 points' }

/** The card stands with this piece and its own points, not those of its task. */
async function shows(page: Page, piece: string, task: string) {
  const card = page.locator('.deck')
  await expect(card.locator('#card-title')).toHaveText(`The ${piece}`)
  await expect(card.locator('.top .quiet')).toHaveText(HEADS[piece] ? `${HEADS[piece]}, a piece of ${task}` : `A piece of ${task}`)
}

// Breaks: open the card of the whole task; leave it the points of its task, or say "0 points" of one that says none; let the lit chain take the press; or address the piece unencoded.
test('a press on a piece opens its own card, at each orbit and size', async ({ company, page }) => {
  const task = big(company)
  await into(company, page)
  // Under way, waiting for another, and finished: each orbit has planets of its own sizes.
  for (const piece of ['Walls', 'Gate', 'Survey']) {
    await page.mouse.click(...Object.values(await planet(page, piece)) as [number, number])
    await shows(page, piece, task)
    expect(await page.evaluate(() => location.hash)).toBe(`#task/T-0001%2F${piece}`)
    await page.keyboard.press('Escape')
    await expect(page.locator('.deck')).toBeHidden()
    await expect(title(page, 'T-0001/Walls')).toBeAttached()
    // The card flew to its planet: the whole system comes into sight again.
    await page.locator('.space-sky').press('z')
  }
  // Enter flies closer, where the planet is large on the screen.
  await title(page, 'T-0001/Roof').focus()
  await page.keyboard.press('Enter')
  await rest(page)
  await page.mouse.click(...Object.values(await planet(page, 'Roof')) as [number, number])
  await shows(page, 'Roof', task)
})

// Breaks: leave the words or what it waits for off; open the chat without the task's questions, or say that they are the piece's; or show the task's forms, which would send the piece's id.
test('the card of a piece tells its state, its member, its words and what it waits for, and has the task’s chat', async ({ company, page }) => {
  const task = big(company)
  const { blockers } = company.answers.waits!
  blockers.splice(0, blockers.length, { ...blockers[0]!, what: 'Which fence does the garden get?', blocker: { task: 'T-0001', id: 'B7' } })
  company.answers.waits!.items = []
  await into(company, page)
  await page.mouse.click(...Object.values(await planet(page, 'Walls')) as [number, number])
  await shows(page, 'Walls', task)
  const card = page.locator('.deck')
  await card.locator('.tile.status').click()
  await expect(card.locator('.page')).toContainText('Walls: all that the plan says of it')
  await expect(card.locator('.page')).toContainText('The Ground')
  await expect(card.getByRole('button', { name: 'Pause it' })).toHaveCount(0)
  await card.getByRole('button', { name: 'Back' }).click()
  // The task's question stands in its chat alone, and its mark says so.
  const chat = card.getByRole('button', { name: `Chat of ${task}, 1 question waits for you` })
  await expect(chat).toBeVisible()
  await expect(card.locator('.tile.needs')).toBeHidden()
  await chat.click()
  await expect(card.locator('.page')).toContainText('Which fence does the garden get?')
  await card.getByRole('button', { name: 'Back' }).click()
  await card.locator('.tile.team').click()
  await expect(card.locator('.page')).toContainText('dev-3')
  expect(company.queries['page.history'] ?? '').not.toContain('Walls')
})

// Breaks: let long words push out what it waits for; tell the task's time as that of a pause; leave out the requests that
// name the piece, or take in those of others; say that nothing was decided, or show the features of the whole task; or
// look for the chat's piece under the id of its planet.
test('the card of a piece says why it is on hold, and has its own requests and its member at work', async ({ company, page }, info) => {
  const task = big(company)
  const [first] = company.answers.tasks!.tasks
  const [pr] = first!.prs
  first!.prs = [{ ...pr!, number: 21, rows: ['Walls', 'Roof'] }, { ...pr!, number: 22, rows: ['Gate'] }]
  first!.spec = { done: 2, building: 1, missing: 1 }
  const long = 'The walls stand on the ground that was laid first. '.repeat(30)
  company.answers['page.rows'] = { rows: ROWS.map((row) => (row.id === 'Walls' ? { ...row, text: long } : row)) }
  first!.rows.find(({ id }) => id === 'Fence')!.on_hold = 'until the ground is dry'
  company.answers.members!.members = [{ name: 'dev-3', role: 'developer', state: 'working', since: first!.last, holds: { action: 'Walls', task: first!.id, row: 'Walls', waits: null } }]
  await into(company, page)
  const card = page.locator('.deck')
  await page.mouse.click(...Object.values(await planet(page, 'Walls')) as [number, number])
  await shows(page, 'Walls', task)
  for (const tile of ['decisions', 'parts', 'spec']) await expect(card.locator(`.tile.${tile}`)).toBeHidden()
  await expect(card.locator('.tile.status .now')).toHaveText('In work')
  await expect(card.locator('.tile.status li').nth(1)).toHaveText('dev-3at work')
  const [member] = company.answers.members!.members
  Object.assign(member!, { state: 'idle', stands: { is: 'waits', for: 'run', task: null, row: null, whom: [], since: null } })
  company.move('staff')
  await expect(card.locator('.tile.status li').nth(1)).toHaveText('dev-3waits for a test run')
  await expect(card.locator('.tile.status .now')).toHaveText('In work')
  // At a laptop's size and a phone's the two tiles that are left fill the card.
  for (const size of [{ width: 1280, height: 800 }, { width: 393, height: 659 }, { width: 760, height: 360 }]) {
    await page.setViewportSize(size)
    await rest(page)
    const [home, team] = [(await card.locator('.home').boundingBox())!, (await card.locator('.tile.team').boundingBox())!]
    expect(home.y + home.height - team.y - team.height).toBeLessThan(20)
    expect(team.width / home.width).toBeGreaterThan(0.9)
    // However much its row says, what it waits for stands whole under that.
    await expect(card.locator('.tile.status li').last()).toContainText('The Ground')
    await expect(card.locator('.tile.status li').last()).toBeInViewport({ ratio: 0.99 })
    await page.screenshot({ path: info.outputPath(`walls-${size.width}.png`) })
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await card.locator('.tile.status').click()
  await expect(card.locator('.page')).toContainText(long.trim())
  await expect(card.locator('.page')).toContainText('21')
  await expect(card.locator('.page')).not.toContainText('22')
  await card.getByRole('button', { name: 'Back' }).click()
  await card.locator('.tile.team').click()
  await expect(card.locator('.mates li')).toContainText('dev-3Waits for a test run')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
  await page.locator('.space-sky').press('z')
  await page.mouse.click(...Object.values(await planet(page, 'Fence')) as [number, number])
  await shows(page, 'Fence', task)
  await expect(card.locator('.tile.status')).toContainText('On holduntil the ground is dry')
  await card.locator('.tile.status').click()
  await expect(card.locator('.page')).toContainText('On hold: until the ground is dry')
  await expect(card.locator('.page')).not.toContainText('Paused')
})

// Breaks: forget the piece after a reload; or decode before the split, so that the piece `needs` opens a page.
test('the address of a piece opens its card after a reload, and back leads to the inside', async ({ company, page }) => {
  const task = big(company)
  await into(company, page)
  await page.mouse.click(...Object.values(await planet(page, 'Walls')) as [number, number])
  await shows(page, 'Walls', task)
  await page.reload()
  await shows(page, 'Walls', task)
  await page.goBack()
  await expect(page.locator('.deck')).toBeHidden()
  await expect(title(page, 'T-0001/Walls')).toBeAttached()
})

// Breaks: let a made-up task open a card; or ask the server about a made-up piece by its name.
test('an address of no task opens nothing, one of no piece says so, and neither is asked for', async ({ company, page }) => {
  const task = big(company)
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  const asked: string[] = []
  page.on('request', (request) => asked.push(decodeURIComponent(request.url())))
  await into(company, page)
  for (const hash of ['#task/T-0999%2FWalls', '#task/%E0%A4%A']) {
    await page.evaluate((to) => { location.hash = to }, hash)
    await rest(page)
    await expect(page.locator('.deck')).toBeHidden()
  }
  // `needs` names a page of a card, and here a piece.
  for (const piece of ['Nothing', 'needs']) {
    await page.evaluate((to) => { location.hash = to }, `#task/T-0001%2F${piece}`)
    await expect(page.locator('.deck .tile.status')).toContainText('This piece is not in the plan')
    await expect(page.locator('.deck .top .quiet')).toHaveText(`A piece of ${task}`)
  }
  expect(asked.filter((url) => /Nothing|T-0999|T-0001\//.test(url))).toEqual([])
  expect(errors).toEqual([])
})

// Breaks: cut a wait that is no address, so that its line is empty; or say that nobody works on a piece that waits for a
// pull request alone, or on one of a paused task, and not why.
test('the card of a piece says that it waits for a pull request, or that its task is paused', async ({ company, page }, info) => {
  const task = big(company)
  const [first] = company.answers.tasks!.tasks
  company.answers['page.rows'] = { rows: [{ ...row('Fence', 'waiting'), words: ['https://github.com/acme/site/pull/12', 'Q-0007 yes', 'run 41', 'release:acme/site@v1.2'] }, row('Gate', 'held')] }
  first!.rows = ['Fence', 'Gate'].map((id) => ({ ...first!.rows[0]!, id, owners: id === 'Gate' ? ['dev-3'] : [], state: id === 'Gate' ? 'taken' as const : 'waits' as const }))
  await company.open('/#task/T-0001%2FFence')
  await shows(page, 'Fence', task)
  const card = page.locator('.deck')
  await expect(card.locator('.tile.status .now')).toHaveText('Waits')
  // The first line is what its row says.
  const waits = ['acme/site#12', 'Q-0007 yes', 'run 41', 'release:acme/site@v1.2']
  await expect(card.locator('.tile.status li > span')).toHaveText([/^Fence: /, ...waits])
  await page.setViewportSize({ width: 393, height: 659 })
  await page.screenshot({ path: info.outputPath('waits.png') })
  await card.locator('.tile.status').click()
  await expect(card.locator('.holds').getByRole('link')).toHaveAttribute('href', 'https://github.com/acme/site/pull/12')
  first!.paused = '2026-05-04T09:00:00+00:00'
  company.move('store')
  await expect(card.locator('.page')).toContainText('Its task is paused since')
  await page.evaluate(() => { location.hash = '#task/T-0001%2FGate' })
  await expect(card.locator('#card-title')).toHaveText('The Gate')
  await expect(card.locator('.tile.status .now')).toHaveText('Its task is paused')
  // Somebody has it, and still nothing is at work in it.
  await expect(card.locator('.tile.status > .runs')).toBeHidden()
  await expect(card.locator('.tile.status')).not.toContainText('dev-3')
})

// Breaks: take the pieces from the space; or say that a piece is not in the plan before that is read, or when it can't be.
test.describe('without 3D', () => {
  test.use({ deep: false })
  test('a link to a piece opens its card, once the plan is read', async ({ company, page }) => {
    const task = big(company)
    let come = () => {}
    company.held['page.rows'] = new Promise((done) => { come = done })
    await company.open('/#task/T-0001%2FWalls')
    const status = page.locator('.deck .tile.status')
    await expect(status).toContainText('Reading the plan…')
    come()
    await shows(page, 'Walls', task)
    await expect(status).toContainText('The Ground')
  })
  test('a piece says when the plan can’t be read', async ({ company, page }) => {
    big(company)
    delete company.answers['page.rows']
    await company.open('/#task/T-0001%2FWalls')
    await expect(page.locator('.deck .tile.status')).toContainText('The plan can’t be read right now')
  })
})

// Break: let a press that comes while the pictures lag light the chain alone.
test.describe('while pictures come slowly', () => {
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      const next = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (then) => window.setTimeout(() => next(then), 200)
    }),
  )
  test('a press on a piece still opens its card', async ({ company, page }) => {
    const task = big(company)
    await into(company, page)
    await page.mouse.click(...Object.values(await planet(page, 'Walls')) as [number, number])
    await shows(page, 'Walls', task)
  })
})
