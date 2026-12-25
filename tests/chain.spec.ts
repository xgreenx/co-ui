// A press on a piece inside a big task: what it waits for and what it holds up shine, and the rest steps back.

import type { PlanRow } from '../page/answers.js'
import { type Company, drawNothing, expect as soon, names, rest, test } from './open.js'

test.use({ deep: true })
test.beforeEach(() => test.slow())
const expect = soon.configure({ timeout: 30_000 })

/** So far left of its card a planet stands, px. */
const BESIDE = 10

const row = (id: string, state: PlanRow['state'], ...after: string[]): PlanRow =>
  ({ id, label: `The ${id}`, text: id, owners: [], taken: null, state, after, elsewhere: [], words: [] })

/** Two chains of open pieces, and a finished one before the first. */
const ROWS = [
  row('Survey', 'done'), row('Ground', 'held', 'Survey'), row('Walls', 'waiting', 'Ground'), row('Roof', 'waiting', 'Walls'), row('Garden', 'waiting', 'Ground'),
  row('Fence', 'held'), row('Gate', 'waiting', 'Fence'),
]

function big(company: Company) {
  const [first, ...others] = company.answers['page.tasks']!.tasks
  first!.filled = { done: 1, all: ROWS.length }
  for (const task of others) task.filled = null
  company.answers['page.rows'] = { rows: ROWS }
}

// Breaks: open the card at the first press; let Escape lead out while a chain is lit; let a press on the empty space keep
// it; or let Z only let go of it.
test('a press on a planet lights it, a second one opens the card, and Escape lets go before it leads out', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  big(company)
  await company.open()
  const title = (id: string) => page.locator(`.space-title[data-task="${id}"]`)
  const walls = title('T-0001/Walls')
  const whole = page.locator('.space-title.space-all:not(.space-unseen)')
  const card = page.locator('dialog.card')
  const sky = page.locator('.space-sky')
  await expect(sky.locator('canvas')).toBeVisible()
  await page.evaluate(drawNothing)
  /** Flies into the task, and tells where the planet stands there. */
  const into = async () => {
    await title('T-0001').focus()
    await page.keyboard.press('Enter')
    await expect(walls).toBeAttached()
    await names(page)
    await expect(page.locator('.space-title[data-task="T-0001/Walls"]:not(.space-unseen)')).toBeVisible()
    await rest(page)
    const { x, y, height } = (await walls.boundingBox())!
    await page.keyboard.up('v')
    return { x: x - BESIDE, y: y + height / 2 }
  }
  let planet = await into()
  const press = async (at: { x: number, y: number }) => {
    await page.mouse.click(at.x, at.y)
    // Away from it, only what is lit has its card.
    await page.mouse.move(4, 400)
  }

  /** The step that "back" undoes: a chain that goes out leaves it. */
  const step = () => page.evaluate(() => history.state as unknown)
  expect(await step()).toEqual({ inside: 'T-0001' })

  await press(planet)
  await expect(whole).toContainText('The Walls')
  await expect(card).toBeHidden()
  await sky.focus()
  await page.keyboard.press('Escape')
  await expect(whole).toHaveCount(0)
  await expect(walls).toBeAttached()
  expect(await step()).toEqual({ inside: 'T-0001' })

  await press(planet)
  await expect(whole).toContainText('The Walls')
  await press({ x: 4, y: 400 })
  await expect(whole).toHaveCount(0)
  expect(await step()).toEqual({ inside: 'T-0001' })

  // The whole system is in sight, so Z leads out of it, whatever is lit.
  await press(planet)
  await expect(whole).toContainText('The Walls')
  await page.keyboard.press('z')
  await expect(walls).not.toBeAttached()
  planet = await into()
  await expect(whole).toHaveCount(0)

  await press(planet)
  await expect(whole).toContainText('The Walls')
  await press(planet)
  await expect(card).toBeVisible()
})

// Breaks: let C only light a chain; or let it ask for the marked planet alone.
test('C lights the chain of the planet that he is at, and lets it go', async ({ company, page }) => {
  test.skip(test.info().project.name === 'android', 'a phone has no keys')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  big(company)
  await company.open()
  const title = (id: string) => page.locator(`.space-title[data-task="${id}"]`)
  const whole = page.locator('.space-title.space-all:not(.space-unseen)')
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  await page.evaluate(drawNothing)
  await title('T-0001').focus()
  await page.keyboard.press('Enter')
  await expect(title('T-0001/Walls')).toBeAttached()
  await title('T-0001/Walls').focus()
  await page.keyboard.press('c')
  await expect(whole).toContainText('The Walls')
  await page.keyboard.press('c')
  await title('T-0001/Walls').blur()
  await expect(whole).toHaveCount(0)
  await title('T-0001/Walls').focus()
  await page.keyboard.press('c')
  await title('T-0001/Walls').blur()
  await expect(whole).toContainText('The Walls')
  await page.keyboard.press('Escape')
  await expect(whole).toHaveCount(0)
  await expect(title('T-0001/Walls')).toBeAttached()
})

// Break: leave `space-done` out in bodies.js, or its colour out of space.css.
test('while V is held the name of a finished piece is grey, and an open one keeps its white', async ({ company, page }) => {
  big(company)
  await company.open()
  const title = (id: string) => page.locator(`.space-title[data-task="${id}"]`)
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  await page.evaluate(drawNothing)
  await title('T-0001').focus()
  await page.keyboard.press('Enter')
  await expect(title('T-0001/Survey')).toBeAttached()
  await names(page)
  for (const id of ['Survey', 'Walls']) await expect(page.locator(`.space-title[data-task="T-0001/${id}"]:not(.space-unseen)`)).toBeVisible()
  const ink = await page.evaluate(() => getComputedStyle(document.querySelector('.space-titles')!).color)
  await expect(title('T-0001/Walls')).toHaveCSS('color', ink)
  await expect(title('T-0001/Survey')).toHaveCSS('color', 'rgb(147, 160, 173)')
  await expect(title('T-0001/Survey').locator('small')).toHaveCSS('color', 'rgb(147, 160, 173)')
})

// Breaks: let every piece shine; or let a finished piece shine as the others step back.
test('the pieces of the chain shine and the others step back', async ({ company, page }) => {
  big(company)
  await company.open()
  const shone = await page.evaluate(async (tasks) => {
    const [{ space }, { plain }] = await Promise.all(['/space/space.js', '/space/look/plain.js'].map((file) => import(file)))
    const lights: Record<string, number> = {}
    const planet = (of: { id: string }) => {
      const one = plain.planet(of)
      return { ...one, wake: (light: number) => { lights[of.id] = light; one.wake(light) } }
    }
    const place = document.body.appendChild(document.createElement('div'))
    const shape = space(place, () => {}, { sight: place, over: [] }, () => {}, { ...plain, planet, system: undefined })
    const [first] = tasks!.tasks
    const pieces = { tasks: ['a', 'b', 'c', 'd'].map((id) => ({ ...first, id, filled: undefined, step: id === 'd' ? 'done' : 'execution' })), unread: 0 }
    const chain = { of: 'b', pieces: new Set(['a', 'b']), steps: [['a', 'b']] }
    const all = [undefined, chain, undefined].map((chain) => {
      shape.update({ tasks: pieces, system: 'x', chain })
      return { ...lights }
    })
    shape.close()
    return all
  }, company.answers['page.tasks'])
  const none = { a: 1, b: 1, c: 1, d: 0.15 }
  expect(shone).toEqual([none, { ...none, c: 0.4 }, none])
})
