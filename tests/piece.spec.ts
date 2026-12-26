// A press on a piece inside a big task opens the card of that piece, whatever its size on the screen.

import type { Page } from '@playwright/test'
import type { PlanRow } from '../page/answers.js'
import { type Company, drawNothing, expect as soon, names, rest, test } from './open.js'

test.use({ deep: true })
test.beforeEach(() => test.slow())
const expect = soon.configure({ timeout: 30_000 })

/** So far left of its card a planet stands, px. */
const BESIDE = 10

const row = (id: string, state: PlanRow['state'], ...after: string[]): PlanRow =>
  ({ id, label: `The ${id}`, text: `${id}: all that the plan says of it`, owners: ['dev-3'], taken: null, state, after, elsewhere: [], words: [] })

/** Pieces on each orbit: under way, waiting for another and finished. */
const ROWS = [
  row('Survey', 'done'), row('Ground', 'held', 'Survey'), row('Walls', 'waiting', 'Ground'), row('Roof', 'waiting', 'Walls'),
  row('Fence', 'held'), row('Gate', 'waiting', 'Fence'),
]

/** Makes the first task a big one with these pieces; its name. */
function big(company: Company) {
  const [first, ...others] = company.answers['page.tasks']!.tasks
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

/** The card stands with this piece. */
async function shows(page: Page, piece: string, task: string) {
  const card = page.locator('.deck')
  await expect(card.locator('#card-title')).toHaveText(`The ${piece}`)
  await expect(card.locator('.top .quiet')).toHaveText(`A piece of ${task}`)
}

// Breaks: open the card of the whole task; let the lit chain take the press; or address the piece unencoded.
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

// Breaks: leave the words or what it waits for off; or show the task's forms, which would send the piece's id.
test('the card of a piece tells its state, its member, its words and what it waits for, and has the task’s chat', async ({ company, page }) => {
  const task = big(company)
  await into(company, page)
  await page.mouse.click(...Object.values(await planet(page, 'Walls')) as [number, number])
  await shows(page, 'Walls', task)
  const card = page.locator('.deck')
  await card.locator('.tile.status').click()
  await expect(card.locator('.page')).toContainText('Walls: all that the plan says of it')
  await expect(card.locator('.page')).toContainText('The Ground')
  await expect(card.getByRole('button', { name: 'Pause it' })).toHaveCount(0)
  await card.getByRole('button', { name: 'Back' }).click()
  await expect(card.getByRole('button', { name: `Chat of ${task}` })).toBeVisible()
  await card.locator('.tile.team').click()
  await expect(card.locator('.page')).toContainText('dev-3')
  expect(company.queries['page.history'] ?? '').not.toContain('Walls')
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

// Break: let a made-up or broken address open a card or ask the server about it.
test('an address that names no piece the server sent opens nothing and asks for nothing', async ({ company, page }) => {
  big(company)
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  const asked: string[] = []
  page.on('request', (request) => asked.push(decodeURIComponent(request.url())))
  await into(company, page)
  for (const hash of ['#task/T-0001%2FNothing', '#task/T-0001%2Fneeds', '#task/%E0%A4%A']) {
    await page.evaluate((to) => { location.hash = to }, hash)
    await rest(page)
    await expect(page.locator('.deck')).toBeHidden()
  }
  expect(asked.filter((url) => url.includes('Nothing') || url.includes('T-0001/'))).toEqual([])
  expect(errors).toEqual([])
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
