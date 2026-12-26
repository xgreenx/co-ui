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

// Breaks: let the chain take the press, so that no card opens; let Escape lead out while a chain is lit; let a press on
// the empty space keep it; or let Z only let go of it.
test('a press on a planet lights it and opens its card, and Escape lets go before it leads out', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  big(company)
  await company.open()
  const title = (id: string) => page.locator(`.space-title[data-task="${id}"]`)
  const walls = title('T-0001/Walls')
  const whole = page.locator('.space-title.space-all:not(.space-unseen)')
  const card = page.locator('.deck #card-title')
  const sky = page.locator('.space-sky')
  await expect(sky.locator('canvas')).toBeVisible()
  await page.evaluate(drawNothing)
  /** Where the planet stands now: a card flies to its planet. */
  const measure = async () => {
    await names(page)
    await expect(page.locator('.space-title[data-task="T-0001/Walls"]:not(.space-unseen)')).toBeVisible()
    await rest(page)
    const { x, y, height } = (await walls.boundingBox())!
    await page.keyboard.up('v')
    return { x: x - BESIDE, y: y + height / 2 }
  }
  /** Flies into the task, and tells where the planet stands there. */
  const into = async () => {
    await title('T-0001').focus()
    await page.keyboard.press('Enter')
    await expect(walls).toBeAttached()
    return measure()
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

  /** Closes the card by "back", which leads to the inside again, and lets the space have the keys and the pointer. */
  const shut = async () => {
    await page.goBack()
    await expect(card).toBeHidden()
    expect(await step()).toEqual({ inside: 'T-0001' })
    // The card flew to its planet: Z brings the whole system into sight again.
    await sky.focus()
    await page.keyboard.press('z')
    await expect(walls).toBeAttached()
    await rest(page)
    planet = await measure()
    await sky.focus()
  }

  await press(planet)
  await expect(whole).toContainText('The Walls')
  await expect(card).toHaveText('The Walls')
  // The card's step lies over that of the way in.
  expect(await step()).toEqual({ card: true, inside: 'T-0001' })
  await shut()
  await expect(whole).toContainText('The Walls')
  await page.keyboard.press('Escape')
  await expect(whole).toHaveCount(0)
  await expect(walls).toBeAttached()
  expect(await step()).toEqual({ inside: 'T-0001' })

  await press(planet)
  await expect(whole).toContainText('The Walls')
  await shut()
  await press({ x: 4, y: 400 })
  await expect(whole).toHaveCount(0)
  expect(await step()).toEqual({ inside: 'T-0001' })

  // The whole system is in sight, so Z leads out of it, whatever is lit.
  await press(planet)
  await expect(whole).toContainText('The Walls')
  await shut()
  await page.keyboard.press('z')
  await expect(walls).not.toBeAttached()
  planet = await into()
  await expect(whole).toHaveCount(0)

  await press(planet)
  await expect(whole).toContainText('The Walls')
  await expect(card).toHaveText('The Walls')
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

// Breaks: hand `lines.set` in space.js the steps of the lit chain alone, or draw each line by itself.
test('inside a big task the line of each step stands without a press, all in one draw', async ({ company, page }) => {
  await page.addInitScript(() => {
    const drawn = { counts: [] as number[] }
    const draw = WebGL2RenderingContext.prototype.drawElements
    WebGL2RenderingContext.prototype.drawElements = function (mode, count, type, offset) {
      drawn.counts.push(count)
      draw.call(this, mode, count, type, offset)
    }
    Object.assign(window, { drawn })
  })
  big(company)
  await company.open()
  const title = (id: string) => page.locator(`.space-title[data-task="${id}"]`)
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  // Four steps between open pieces, of two triangles each.
  const lines = () => page.evaluate(() => {
    const { drawn } = window as unknown as { drawn: { counts: number[] } }
    return drawn.counts.splice(0).includes(4 * 6)
  })
  await expect(page.locator('.space-title:not(.space-unseen), .space-mark:not(.space-unseen)').first()).toBeVisible()
  expect(await lines()).toBe(false)
  await title('T-0001').focus()
  await page.keyboard.press('Enter')
  await expect(title('T-0001/Walls')).toBeAttached()
  await expect.poll(lines).toBe(true)
})

// Breaks: give each line the light of a lit one in `set`; or make the geometry anew at each picture.
test('a lit chain is brighter than the other lines, and no picture makes room for them anew', async ({ company, page }) => {
  await company.open()
  const seen = await page.evaluate(async () => {
    const [{ chained }, { PerspectiveCamera, Vector3 }] = await Promise.all(['/space/chain.js', '/three/three.js'].map((file) => import(file)))
    const lines = chained()
    const eye = new PerspectiveCamera()
    const bodies = new Map(Array.from({ length: 249 }, (_, i) => [`${i}`, { seenAt: new Vector3(i * 5, 0, 0), radius: 1 }]))
    const steps = Array.from({ length: 248 }, (_, i) => [`${i}`, `${i + 1}`])
    const light = (step: number) => lines.object.geometry.getAttribute('light').getX(step * 4)
    lines.set(steps)
    lines.frame(bodies, eye, 800, 0)
    const [room, calm] = [lines.object.geometry, light(0)]
    lines.set(steps, [steps[0]])
    for (let i = 0; i < 3; i++) lines.frame(bodies, eye, 800, i)
    const told = { calm, lit: light(0), beside: light(1), same: lines.object.geometry === room, shown: [lines.object.visible] }
    lines.frame(undefined, eye, 800, 0)
    told.shown.push(lines.object.visible)
    // A piece without its planet yet: its line has no length.
    lines.frame(new Map([...bodies].slice(1)), eye, 800, 0)
    const { geometry } = lines.object
    return { ...told, length: geometry.getAttribute('to').getX(0) - geometry.getAttribute('from').getX(0) }
  })
  expect(seen.lit).toBeGreaterThan(seen.calm)
  expect(seen.calm).toBeGreaterThan(seen.beside)
  expect(seen).toMatchObject({ same: true, shown: [true, false], length: 0 })
})

// Breaks: let every piece shine; or in bodies.js give a finished piece the planet of its kind.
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
  // The finished one is a dead world, which never shines.
  const none = { a: 1, b: 1, c: 1 }
  expect(shone).toEqual([none, { ...none, c: 0.4 }, none])
})
