import type { Task } from '../page/answers.js'
import { awake, spoken, standing } from '../page/map/planet.js'
import { learn } from '../page/named.js'
import { kind, KINDS, numbered, settle } from '../page/planets.js'
import { COLOURS } from '../page/planets/colours.js'
import { sample } from './answers.js'
import { expect, test } from './open.js'

/** What the card's ground is painted in, as the browser says it. */
const BASE = 'rgb(19, 13, 11)'

const ids = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => `T-${`${from + i}`.padStart(4, '0')}`)

// Break: take the kind this browser gave out before the company's number, and the two devices differ.
test('a task the company numbered has the planet of its number, whatever this browser gave it', () => {
  settle(['T-0900', 'T-0901'])
  const before = kind('T-0900')
  numbered([{ id: 'T-0900', number: KINDS.indexOf(before) + 1 }, { id: 'T-0901', number: KINDS.length + 1 }])
  settle(['T-0900', 'T-0901'])
  expect(kind('T-0900')).toBe(KINDS[(KINDS.indexOf(before) + 1) % KINDS.length])
  expect(kind('T-0901')).toBe(KINDS[1])
  numbered([])
})

// Breaks: give a kind out though another task has it; or give all out anew when one goes.
test('no two of forty tasks share a planet, and each keeps its own while others come and go', () => {
  settle(ids(1, 41))
  const before = ids(1, 41).map(kind)
  expect(new Set(before).size).toBe(40)
  settle(ids(21, 61))
  expect(ids(21, 41).map(kind)).toEqual(before.slice(20))
  expect(new Set(ids(21, 61).map(kind)).size).toBe(40)
})

// Break: stop once the kinds have run out.
test('with more tasks than kinds, each kind is given out twice at most', () => {
  settle(ids(100, 160))
  const all = ids(100, 160).map(kind)
  for (const one of KINDS) expect(all.filter((other) => other === one).length).toBeLessThanOrEqual(2)
})

// Break: give a kind out anew though its task was shown with it.
test('with more tasks than kinds, none changes its planet when one ends', () => {
  const all = ids(200, 260)
  settle(all)
  const before = new Map(all.map((id) => [id, kind(id)]))
  for (const gone of all) {
    const left = all.filter((id) => id !== gone)
    settle(left)
    for (const id of left) expect(kind(id), `${id} without ${gone}`).toBe(before.get(id))
  }
})

// Break: leave a kind without its light, or give one the colour of one of the two signs.
test('each kind has colours, and none is that of a sign', () => {
  for (const one of KINDS) {
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(COLOURS[one].glow.slice(at, at + 2), 16))
    expect(r > 2.4 * Math.max(g, b), `${one} is like the red sign`).toBe(false)
    expect(g > 1.25 * Math.max(r, b), `${one} is like the mail sign`).toBe(false)
  }
})

// Break: say a member's key where they have a name.
test('a planet tells a voice its share, its orbit, its people and what waits', () => {
  const tasks = sample()['page.tasks']!.tasks
  learn({ ...sample()['page.look']!, names: { 'dev-1': 'Ada' } })
  expect(spoken(tasks[0]!, 2)).toBe('Garden shop, 72 percent done, being built, on Now, on it: Ada, dev-2, rev-1, 2 wait for you')
  expect(spoken(tasks[4]!, 0)).toBe('Choir plan, no plan to count, being looked into, not placed yet')
})

// Breaks, each in turn: let a pause, what waits on the owner or a blocker go unsaid.
test('the second line of a card says whom a task waits for, or whether it moves, and its step', () => {
  const [garden, , recipes, maps] = sample()['page.tasks']!.tasks as [Task, Task, Task, Task]
  learn({ ...sample()['page.look']!, names: { 'dev-1': 'Ada' } })
  const blocker = { id: null, by: null, what: null, since: '2026-05-04T10:00:00Z' }
  const said = [
    standing(garden, 0),
    standing(recipes, 0),
    standing(garden, 1),
    standing({ ...garden, blockers: [{ ...blocker, to: 'owner' }] }, 0),
    standing({ ...maps, blockers: [{ ...blocker, to: null }, { ...blocker, to: 'dev-1' }] }, 0),
    standing({ ...garden, paused: '2026-05-04T10:00:00Z', step: 'planning' }, 1),
  ]
  expect(said).toEqual([
    'At work \u00b7 Being built',
    'At rest \u00b7 Being built',
    'Waits for you \u00b7 Being built',
    'Waits for you \u00b7 Being built',
    'Waits for Ada \u00b7 Being built',
    'Paused \u00b7 Being planned',
  ])
})

// Break: leave out what waits on the owner.
test('only a planet that nobody and nothing moves stands still', () => {
  const [garden, buses, , maps] = sample()['page.tasks']!.tasks
  for (const task of [garden!, buses!]) for (const row of task.rows) row.owners = []
  garden!.prs = []
  // It waits on the owner; its pull request is read; nothing of either.
  expect([awake(garden!, 1), awake(buses!, 0), awake(maps!, 0)]).toEqual([true, true, false])
})

// Breaks: leave the colours of the first task to the next one; or show a card without its picture as empty.
test('the card has the colours of its planet and the planet behind it', async ({ company, page }, info) => {
  await company.open('/#task/T-0001')
  const deck = page.locator('#card .deck')
  await expect(deck).toHaveCSS('background-color', BASE)
  await expect(deck.locator('.planet')).toHaveClass(/there/)
  await expect(deck.locator('.planet')).toHaveJSProperty('width', 640)
  await page.screenshot({ path: info.outputPath('planet.png') })
  await page.evaluate(() => { location.hash = '#task/T-0002' })
  await expect(deck).toHaveCSS('background-color', 'rgb(16, 7, 30)')
})

test('a card whose picture does not load has its colours', async ({ company, page }) => {
  await company.open('/')
  await page.route('**/planets/*.webp', (route) => route.fulfill({ status: 503 }))
  await page.evaluate(() => { location.hash = '#task/T-0001' })
  await expect(page.locator('#card .deck')).toHaveCSS('background-color', BASE)
  await expect(page.locator('#card .planet')).not.toHaveClass(/there/)
  await expect(page.locator('#card .status .now')).toBeVisible()
})

// Break: read or write the glass past kept.js: a closed store throws as the slider is drawn and at each change.
test('the glass opens and moves with a closed store, and a kept number from before still reads', async ({ company, page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('glass', '35'))
  await company.open('/#task/T-0001')
  const slider = page.getByRole('slider', { name: 'How solid the glass is' })
  await page.getByRole('button', { name: 'Glass' }).click()
  await expect(slider).toHaveValue('35')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const closed = () => {
      throw new DOMException('The store is closed', 'SecurityError')
    }
    Storage.prototype.getItem = closed
    Storage.prototype.setItem = closed
  })
  await page.getByRole('button', { name: 'Glass' }).click()
  await slider.fill('60')
  await expect(page.locator('html')).toHaveCSS('--firm', '0.6')
  expect(errors).toEqual([])
})

// Breaks: keep the choice for this card alone; or let Escape close the card while the slider is open.
test('the glass goes from clear to solid, and stays so after a reload', async ({ company, page }, info) => {
  await company.open('/#task/T-0001')
  const open = page.getByRole('button', { name: 'Glass' })
  const slider = page.getByRole('slider', { name: 'How solid the glass is' })
  await expect(slider).toBeHidden()
  await open.click()
  await expect(slider).toBeFocused()
  await expect(slider).toHaveValue('20')
  await page.screenshot({ path: info.outputPath('slider.png') })
  await slider.fill('90')
  await page.keyboard.press('Escape')
  await expect(slider).toBeHidden()
  await expect(page.locator('#card')).toBeVisible()
  await page.reload()
  await open.click()
  await expect(slider).toHaveValue('90')
  await expect(page.locator('html')).toHaveCSS('--firm', '0.9')
  await page.locator('#card h2').click()
  await expect(slider).toBeHidden()
})
