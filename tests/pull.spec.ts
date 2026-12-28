// A planet pulled onto another orbit, with the mouse and with a finger.

import type { Page } from '@playwright/test'
import type { PlanRow } from '../page/answers.js'
import { meant, pull, reached } from '../page/space/pull.js'
import { sample } from './answers.js'
import { drawNothing, expect as soon, names, rest, test, type Company } from './open.js'

/** A card begins so far right of its planet's middle, px. */
const BESIDE = 22
const expect = soon.configure({ timeout: 30_000 })

// Breaks: leave an orbit without a planet at the sun; let the nearest orbit win however short the way was.
test('every orbit can be reached, and a nudge means none', () => {
  expect(reached([1000, 2000, 3000])).toEqual([1000, 2000, 3000])
  for (const lines of [[0, 2000, 3000], [1000, 0, 3000], [1000, 2000, 0], [1000, 0, 0], [0, 2000, 0], [0, 0, 3000]]) {
    const all = reached(lines)
    lines.forEach((line, i) => expect(line ? all[i] : line, `${lines}`).toBe(line))
    expect(all[0], `${lines}`).toBeGreaterThan(0)
    expect(all, `${lines}`).toEqual(all.toSorted((a, b) => a - b))
    expect(new Set(all).size, `${lines}`).toBe(3)
  }
  const lines = [1000, 2000, 3000]
  expect(meant(lines, 0, 1000, 1100)).toBeUndefined()
  expect(meant(lines, 0, 1000, 1900)).toBe(1)
  expect(meant(lines, 0, 1000, 5000)).toBe(2)
  expect(meant(lines, 2, 3000, 900)).toBe(0)
  // One that stands nearer to the next orbit than to its own.
  expect(meant(lines, 0, 1600, 1650)).toBeUndefined()
  expect(meant(lines, 0, 1600, 1950)).toBe(1)
})

// Breaks: count how much nearer the hand came to the orbit's line, not how far it went; or leave its room out of `needs`; or
// take one on no orbit for one on Later.
test('from wherever a planet stands, each other orbit is in reach, and a nudge to either side means none', () => {
  for (const lines of [[1072, 1461, 2900], [1000, 2000, 3000], [900, 3400, 3900]]) {
    for (const own of [0, 1, 2]) {
      for (let from = 760; from <= 3900; from += 20) {
        const near = Array.from({ length: 13 }, (_, i) => meant(lines, own, from, from + (i - 6) * 10))
        expect(new Set(near), `${lines}, ${own} at ${from}`).toEqual(new Set([undefined]))
        const all = new Set(Array.from({ length: 700 }, (_, i) => meant(lines, own, from, i * 10)))
        expect(all, `${lines}, ${own} at ${from}`).toEqual(new Set([undefined, ...[0, 1, 2].filter((one) => one !== own)]))
      }
    }
    for (let from = 760; from <= 3900; from += 20) {
      expect(meant(lines, -1, from, from + 60), `on none, at ${from}`).toBeUndefined()
      const all = new Set(Array.from({ length: 700 }, (_, i) => meant(lines, -1, from, i * 10)))
      expect(all, `${lines}, on none, at ${from}`).toEqual(new Set([undefined, 0, 1, 2]))
    }
  }
})

// Breaks: leave the words as they were while the view moves; let a hand that went less than 16 px on the screen mean an
// orbit, however far that is on the plane.
test('the line at the hand names the orbit the task goes to, also where the view moved under a hand that rests', () => {
  const [task] = sample().tasks!.tasks
  const did: string[] = []
  let far = 1000
  const V = { aim: () => ({ intersectPlane: (_: unknown, spot: { set(x: number, y: number, z: number): unknown }) => spot.set(far, 0, 0) }) }
  const at = { x: 1000, y: 0, z: 0 }
  const one = { at, x: 0, y: 0, px: 20, task: { ...task!, orbit: 'now' }, touch: { hold() {} } }
  const hand = pull(V as never, { aim() {} } as never, {
    lines: () => [1000, 2000, 3000],
    say: (words, name) => did.push(`${words}, ${name}`),
    hush() {},
    move: (_, to) => did.push(to),
  })
  hand.take(one as never, false, { x: 0, y: 0 })
  far = 2000
  hand.move({ x: 11, y: 11 })
  hand.move({ x: 20, y: 0 })
  hand.frame()
  far = 3000
  hand.frame()
  hand.frame()
  hand.end(true)
  expect(did).toEqual(['Pull it to another orbit, Garden shop', 'To Next, Garden shop', 'To Later, Garden shop', 'later'])
})

test.describe('in the space', () => {
  test.use({ deep: true, viewport: { width: 900, height: 600 } })
  test.beforeEach(() => test.slow())

  // Breaks: write a fault into the orbits' shader; light the line inside the one that is meant; leave it alight.
  test('the orbit under the hand shines, and one without a planet has its line then', async ({ company, page }) => {
    await company.open()
    const seen = await page.evaluate(async () => {
      const files = ['/space/ground.js', '/three/three.js']
      const [{ ground }, T] = await Promise.all(files.map((file) => import(file)))
      const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
      renderer.setSize(400, 400)
      const floor = ground()
      const scene = new T.Scene().add(floor.group)
      const eye = new T.PerspectiveCamera((2 * Math.atan(1 / 5) * 180) / Math.PI, 1, 1, 10_000)
      eye.position.set(0, 5000, 0.01)
      eye.lookAt(0, 0, 0)
      /** How bright it is at each of three distances from the sun, away from its axes. */
      const at = (lines?: number[], lit?: number) => {
        floor.aim(lines, lit)
        renderer.render(scene, eye)
        const paper = new OffscreenCanvas(400, 400).getContext('2d')!
        paper.drawImage(renderer.domElement, 0, 0)
        return [300, 600, 900].map((far) => {
          const { data } = paper.getImageData(200 + (far / 5) * 0.6 - 2, 200 + (far / 5) * 0.8 - 2, 5, 5)
          return Math.max(...data.filter((_, i) => i % 4 === 1))
        })
      }
      floor.orbits([300, 0, 900])
      return { rest: at(), aimed: at([300, 600, 900], 1), after: at() }
    })
    const { rest, aimed, after } = seen
    expect(rest[1]).toBeLessThan(10)
    expect(aimed[1]).toBeGreaterThan(150)
    expect(aimed[1]).toBeGreaterThan(2 * Math.max(aimed[0], aimed[2]))
    expect(Math.min(rest[0], rest[2], aimed[0], aimed[2])).toBeGreaterThan(10)
    expect(after).toEqual(rest)
  })

  const line = (page: Page) => page.locator('.space-carry')
  const sent = (company: Company) => company.sent.flatMap((one) => (one.send === 'word' ? [one.word] : []))

  function writes(company: Company) {
    company.press = (sent) => {
      if (sent.send === 'ask') return { ask: { sentence: 'Garden shop goes to Next.', mark: 'c4' } }
      if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'Garden shop goes to Next.', undoable: true } }
    }
  }

  /** The middle of the planet, and of the sun. */
  async function ends(page: Page) {
    const card = (await page.locator('.space-title[data-task="T-0001"]').boundingBox())!
    const sun = (await page.locator('.space-sun').boundingBox())!
    return { from: { x: card.x - BESIDE, y: card.y + card.height / 2 }, sun: { x: sun.x + sun.width / 2, y: sun.y + sun.height / 2 } }
  }

  async function enter(page: Page) {
    await page.evaluate(drawNothing)
    await expect(page.locator('.space-sky canvas')).toBeVisible()
    await names(page)
    await expect(page.locator('.space-title[data-task="T-0001"]:not(.space-unseen)')).toBeVisible()
    await expect.poll(async () => (await ends(page)).from.x).toBeGreaterThan(0)
  }

  /** Goes outwards from the sun until the hand means the next orbit. */
  async function outwards(page: Page, move: (x: number, y: number) => Promise<void>) {
    const { from, sun } = await ends(page)
    const long = Math.hypot(from.x - sun.x, from.y - sun.y)
    for (let way = 4; way < 400; way += 6) {
      await move(from.x + ((from.x - sun.x) / long) * way, from.y + ((from.y - sun.y) / long) * way)
      if ((await line(page).isVisible()) && (await line(page).textContent())!.startsWith('To Next')) return
    }
    throw new Error('the next orbit was not reached')
  }

  /** Takes the planet with the mouse and pulls it to the next orbit. */
  async function pulled(page: Page) {
    const { from } = await ends(page)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await outwards(page, (x, y) => page.mouse.move(x, y))
    await expect(line(page)).toHaveText('To Next Garden shop')
  }

  // Breaks: send no word as the hand lets go; send one for a nudge, or after Escape.
  test('the mouse pulls a planet to another orbit, and one press takes that back', async ({ company, page }) => {
    writes(company)
    await company.open()
    await enter(page)
    const { from } = await ends(page)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 8, from.y + 3, { steps: 3 })
    await expect(line(page)).toHaveText('Pull it to another orbit Garden shop')
    await page.mouse.up()
    await expect(line(page)).toBeHidden()
    await pulled(page)
    await page.keyboard.press('Escape')
    await expect(line(page)).toBeHidden()
    await page.mouse.up()
    expect(company.sent).toEqual([])

    // It swings home.
    await page.waitForTimeout(2500)
    await pulled(page)
    await page.mouse.up()
    const dialog = page.locator('dialog.say')
    await expect(dialog.locator('.goes')).toBeVisible()
    expect(sent(company)).toEqual([{ says: 'orbit', task: 'T-0001', to: 'next' }])
    await rest(page)
    await dialog.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => sent(company).at(-1)).toEqual({ says: 'undo', word: 'W-0001' })
  })

  // Breaks: leave the orbits out while he is in a task; send the piece as a task; or let a finished one be pulled.
  test('inside a task a piece is pulled to another orbit, and a finished one stays', async ({ company, page }) => {
    writes(company)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const piece = (id: string, state: PlanRow['state']): PlanRow =>
      ({ id, label: `The ${id}`, text: id, owners: [], taken: null, state, after: [], elsewhere: [], words: [] })
    const rows = [piece('Walls', 'waiting'), piece('Roof', 'waiting'), piece('Survey', 'done')]
    company.answers.tasks!.tasks[0]!.filled = { done: 1, all: rows.length }
    company.answers['page.rows'] = { rows }
    await company.open()
    await enter(page)
    await page.keyboard.up('v')
    await page.locator('.space-title[data-task="T-0001"]').focus()
    await page.keyboard.press('Enter')
    const title = (id: string) => page.locator(`.space-title[data-task="T-0001/${id}"]:not(.space-unseen)`)
    await expect(page.locator('.space-title[data-task="T-0001/Walls"]')).toBeAttached()
    await names(page)
    await expect(title('Walls')).toBeVisible()
    await expect(title('Survey')).toBeVisible()
    await rest(page)
    /** Takes its planet and goes a long way out from the middle of the window. */
    const pull = async (id: string) => {
      const { x, y, height } = (await title(id).boundingBox())!
      const from = { x: x - BESIDE, y: y + height / 2 }
      const sun = (await page.locator('.space-sun').boundingBox())!
      const [dx, dy] = [from.x - sun.x - sun.width / 2, from.y - sun.y - sun.height / 2]
      const long = Math.hypot(dx, dy)
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      for (let way = 4; way < 200; way += 6) await page.mouse.move(from.x + (dx / long) * way, from.y + (dy / long) * way)
    }
    await pull('Survey')
    await expect(line(page)).toBeHidden()
    await page.mouse.up()
    expect(sent(company)).toEqual([])

    await pull('Walls')
    await expect(line(page)).toHaveText(/^To (Next|Later) The Walls$/)
    const to = (await line(page).textContent())!.includes('Next') ? 'next' : 'later'
    await page.mouse.up()
    await expect(page.locator('dialog.say .goes')).toBeVisible()
    expect(sent(company)).toEqual([{ says: 'row_orbit', task: 'T-0001', row: 'Walls', to }])
  })

  // Break: measure the hand's way from the planet's own place, over the plane or under it, and let 0 px on the screen do.
  for (const more of [0, 35]) {
    test(`a nudge means no orbit, however high its planet stands, with ${more} tasks more`, async ({ company, page }) => {
      // Each planet stays where it was measured until the hand presses there.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1440, height: 900 })
      const { tasks } = company.answers.tasks!
      // Short names, so that each of the 40 finds room for its card, whatever the letters of the machine.
      tasks.push(...Array.from({ length: more }, (_, i) => ({ ...tasks[0]!, id: `T-${1000 + i}`, title: `${i}`, orbit: (['now', 'next', 'later'] as const)[i % 3]! })))
      await company.open()
      await enter(page)
      const cards = page.locator('.space-title[data-task]:not(.space-unseen)')
      await expect(cards).toHaveCount(5 + more)
      const ids = await cards.evaluateAll((all) => all.map((card) => (card as HTMLElement).dataset.task!))
      const said: string[] = []
      for (const id of ids) {
        // In a crowd a card stands a little over or under its planet, and right beside it once it is the only one.
        const card = page.locator(`.space-title[data-task="${id}"]`)
        const crowded = (await card.boundingBox())!
        await page.mouse.move(crowded.x + crowded.width / 2, crowded.y + crowded.height / 2)
        await expect(card).toHaveClass(/space-all/)
        await page.keyboard.up('v')
        await expect(cards).toHaveCount(1)
        const alone = (await card.boundingBox())!
        const at = { x: crowded.x - 12, y: alone.y + alone.height / 2 }
        await page.mouse.move(at.x, at.y)
        await page.mouse.down()
        const words: string[] = []
        for (const [x, y] of [[14, 0], [-14, 0], [0, 14], [0, -14]] as const) {
          await page.mouse.move(at.x + x, at.y + y)
          if (await line(page).isVisible()) words.push((await line(page).textContent())!)
        }
        expect(words.length, `the hand has ${id} at each nudge`).toBe(4)
        said.push(...words)
        await page.keyboard.press('Escape')
        await page.mouse.up()
        await names(page)
        await expect(cards).toHaveCount(5 + more)
      }
      expect(said.filter((words) => words.startsWith('To '))).toEqual([])
    })
  }

  // Break: take a task on no orbit for one on Later.
  test('a task on no orbit is pulled to Later, and a long name takes one line at the hand', async ({ company, page }, info) => {
    writes(company)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const [one] = company.answers.tasks!.tasks
    one!.orbit = null
    one!.title = 'A garden shop that sells more kinds of seeds than any other one in town'
    await company.open()
    await enter(page)
    const { from, sun } = await ends(page)
    const long = Math.hypot(from.x - sun.x, from.y - sun.y)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await expect(async () => {
      for (let way = 16; way < 200; way += 8) {
        await page.mouse.move(from.x + ((from.x - sun.x) / long) * way, from.y + ((from.y - sun.y) / long) * way)
        if ((await line(page).textContent())!.startsWith('To ')) return
      }
      throw new Error('no orbit was reached')
    }).toPass({ timeout: 5000 })
    await expect(line(page)).toHaveText(/^To Later /)
    expect((await line(page).boundingBox())!.height).toBeLessThan(60)
    await page.screenshot({ path: info.outputPath('hand.png') })
    await page.mouse.up()
    await expect(page.locator('dialog.say .goes')).toBeVisible()
    expect(sent(company)).toEqual([{ says: 'orbit', task: 'T-0001', to: 'later' }])
  })

  // Breaks: leave the planet's place as it was when the hand lets go; keep it there after a refusal.
  test('it stays where it was let go, and goes home when nothing was written down', async ({ company, page }) => {
    company.press = () => ({ refused: 'Not now.' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    await enter(page)
    const { from } = await ends(page)
    const off = async () => {
      const now = await ends(page)
      return Math.hypot(now.from.x - from.x, now.from.y - from.y)
    }
    await pulled(page)
    await page.mouse.up()
    const dialog = page.locator('dialog.say')
    await expect(dialog).toContainText('Not now.')
    await expect.poll(off).toBeGreaterThan(20)
    await page.waitForTimeout(1500)
    expect(await off()).toBeGreaterThan(20)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect.poll(off).toBeLessThan(12)
  })

  // Breaks: leave `follow` out of space.js; or seat the tasks there as they were read.
  test('a move in the list shows in the space at once, and the next answers leave the planet there', async ({ company, page }) => {
    writes(company)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    await enter(page)
    const { from } = await ends(page)
    const off = async (at: { x: number, y: number }) => {
      const now = await ends(page)
      return Math.hypot(now.from.x - at.x, now.from.y - at.y)
    }
    await page.evaluate(() => (location.hash = '#priorities'))
    await page.getByRole('combobox', { name: 'Priority of Garden shop' }).selectOption('Next')
    await expect(page.locator('#priorities aside')).toContainText('Moved.')
    await page.evaluate(() => (location.hash = ''))
    await expect.poll(() => off(from)).toBeGreaterThan(20)
    // A card that was hidden has its height, and so its place, only with the next picture.
    await rest(page)
    const { from: there } = await ends(page)
    company.answers.tasks!.tasks[0]!.orbit = 'next'
    company.answers.tasks!.tasks[0]!.title = 'Garden shop, read anew'
    company.move('store')
    await expect(page.locator('.space-title[data-task="T-0001"]')).toContainText('read anew')
    await rest(page)
    expect(await off(there)).toBeLessThan(12)
  })

  // Breaks: only `ask()` for a picture as the space comes back, in space.js; or leave the measure before it out.
  test('a card stands in its place in the first picture after another view', async ({ company, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    await enter(page)
    const card = page.locator('.space-title[data-task="T-0001"]')
    await page.evaluate(() => (location.hash = '#priorities'))
    await expect(card).toBeHidden()
    // What comes meanwhile is laid out without a size.
    company.answers.tasks!.tasks[0]!.title = 'Garden shop, read anew'
    company.move('store')
    await expect(page.locator('#priorities')).toContainText('read anew')
    await rest(page)
    const first = await card.evaluate(async (one) => {
      location.hash = ''
      // The task after a picture sees what was painted.
      const painted = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      do await painted()
      while (!one.getClientRects().length)
      const { x, y } = one.getBoundingClientRect()
      return { x, y }
    })
    await rest(page)
    const { x, y } = (await card.boundingBox())!
    expect(Math.hypot(x - first.x, y - first.y)).toBeLessThan(1)
  })

  // Breaks: ask for pictures while another view hides the space, in pace.js; or lay a planet that changes its orbit
  // meanwhile on its way there, in space.js.
  test('behind another view the space draws nothing, and comes back as the tasks are by then', async ({ company, page }) => {
    await company.open()
    await enter(page)
    const card = page.locator('.space-title[data-task="T-0001"]')
    await page.evaluate(() => (location.hash = '#priorities'))
    await expect(card).toBeHidden()
    await rest(page)
    await page.evaluate(() => {
      const counted = Object.assign(window, { asked: 0 })
      const real = requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (draws) => {
        counted.asked++
        return real(draws)
      }
    })
    Object.assign(company.answers.tasks!.tasks[0]!, { title: 'Garden shop, read anew', orbit: 'later' })
    company.move('store')
    await expect(page.locator('#priorities')).toContainText('read anew')
    await page.waitForTimeout(1000)
    expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0)
    const speed = await card.evaluate(async (one) => {
      const painted = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      const stands = () => ({ at: performance.now(), ...one.getBoundingClientRect().toJSON() })
      location.hash = ''
      do await painted()
      while (!one.getClientRects().length)
      const first = stands()
      // Long enough for a planet on its way to come there, however slowly the pictures come.
      for (let n = 0; n < 15 || performance.now() < first.at + 1000; n++) await painted()
      const last = stands()
      return Math.hypot(last.x - first.x, last.y - first.y) / ((last.at - first.at) / 1000)
    })
    // It goes round the sun with all the others, some 2 px a second.
    expect(speed).toBeLessThan(10)
  })

  // Break: let `now` in pace.js draw without taking back the picture on its way.
  test('back from another view the space asks for one picture at a time', async ({ company, page }) => {
    await company.open()
    await enter(page)
    // Hidden and shown by hand, nothing but the space itself asks for a picture as it comes back.
    const space = page.locator('#shape')
    await space.evaluate((one) => new Promise<void>((done) => {
      new ResizeObserver(() => one.clientWidth || requestAnimationFrame(() => done())).observe(one)
      one.style.display = 'none'
    }))
    // Another room for the cards.
    await page.setViewportSize({ width: 1100, height: 700 })
    const most = await space.evaluate(async (one) => {
      const [asks, cancels] = [requestAnimationFrame.bind(window), cancelAnimationFrame.bind(window)]
      /** The pictures on their way, each with what draws it. */
      const waits = new Map<number, FrameRequestCallback>()
      /** How often each has drawn. */
      const drawn = new Map<FrameRequestCallback, number>()
      let most = 0
      let goes = () => {}
      const going = new Promise<void>((done) => (goes = done))
      window.requestAnimationFrame = (draws) => {
        const id = asks((now) => {
          waits.delete(id)
          draws(now)
          drawn.set(draws, (drawn.get(draws) ?? 0) + 1)
          if (drawn.get(draws) === 3) goes()
        })
        waits.set(id, draws)
        most = Math.max(most, [...waits.values()].filter((one) => one === draws).length)
        return id
      }
      window.cancelAnimationFrame = (id) => {
        waits.delete(id)
        cancels(id)
      }
      one.style.display = ''
      // In the middle of a zoom, so that the picture it comes back with asks for the next one at once.
      one.querySelector('canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaY: -300, clientX: 700, clientY: 400, bubbles: true, cancelable: true }))
      // However slow the machine, the space has drawn again and again by then.
      await going
      return most
    })
    expect(most).toBe(1)
  })

  // Break: let the space keep its moves for itself.
  test('a planet let go on another orbit stands there in the list too, until its form closes with nothing written down', async ({ company, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    company.press = () => ({ refused: 'Not now.' })
    await company.open()
    await enter(page)
    const next = page.locator('#priorities section').filter({ hasText: /^Next \d/ }).locator('.name')
    await page.evaluate(() => (location.hash = '#priorities'))
    await expect(next).toHaveText(['Recipe book'])
    await page.evaluate(() => (location.hash = ''))
    const dialog = page.locator('dialog.say')
    await pulled(page)
    await page.mouse.up()
    await expect(dialog).toContainText('Not now.')
    await expect(next).toHaveText(['Recipe book', 'Garden shop'])
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(next).toHaveText(['Recipe book'])
    writes(company)
    await pulled(page)
    await page.mouse.up()
    await expect(dialog.locator('.goes')).toBeVisible()
    await expect(next).toHaveText(['Recipe book', 'Garden shop'])
  })

  // Breaks, in `rests` of hands.js: wait for all of the rest in one part; or take the planet however late the last part ends.
  for (const [still, begins] of [[205, 0], [300, 0], [120, 100]] as const) test(`a swipe that began while the page stood still for ${still} ms, ${begins} ms after the press, moves no task`, async ({ company, page }) => {
    writes(company)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    await enter(page)
    const { from, sun } = await ends(page)
    const far = 200 / Math.hypot(from.x - sun.x, from.y - sun.y)
    const to = { x: from.x + (from.x - sun.x) * far, y: from.y + (from.y - sun.y) * far }
    const said = await page.evaluate(async ([from, to, still, begins]) => {
      const sky = document.querySelector<HTMLElement>('.space-sky')!
      sky.setPointerCapture = () => {}
      const send = (type: string, { x, y }: { x: number; y: number }) =>
        sky.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }))
      send('pointerdown', from!)
      // The finger's moves wait behind the timer of its rest.
      const moves = new Promise<void>((done) =>
        setTimeout(() => {
          send('pointermove', { x: (from!.x + to!.x) / 2, y: (from!.y + to!.y) / 2 })
          send('pointermove', to!)
          done()
        }, 201),
      )
      if (begins) await new Promise((go) => setTimeout(go, begins))
      const until = performance.now() + still
      while (performance.now() < until);
      await moves
      const said = document.querySelector('.space-carry:not([hidden])')?.textContent ?? ''
      send('pointerup', to!)
      return said
    }, [from, to, still, begins] as const)
    expect(said).toBe('')
    await expect(page.locator('dialog.say')).toBeHidden()
    expect(sent(company)).toEqual([])
  })

  // Breaks: take the planet as the finger comes down; let a second finger send the word.
  test('a finger that rested on a planet pulls it, and one that moves at once turns the view', async ({ company, page }) => {
    writes(company)
    // The planets hold still, so a slow machine finds them where they were.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    await enter(page)
    /** Sends each 50 ms after the one before, by the page's own clock: a slow machine lets none rest longer than that. */
    const sends = (...all: [type: string, x: number, y: number, pointerId?: number][]) =>
      page.evaluate(async (all) => {
        const sky = document.querySelector<HTMLElement>('.space-sky')!
        // No browser captures a finger that a script made.
        sky.setPointerCapture = () => {}
        for (const [i, [type, x, y, pointerId = 7]] of all.entries()) {
          if (i) await new Promise((go) => setTimeout(go, 50))
          sky.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, pointerType: 'touch', clientX: x, clientY: y }))
        }
      }, all)
    const send = (...one: Parameters<typeof sends>[0]) => sends(one)
    const first = (await ends(page)).from
    await sends(['pointerdown', first.x, first.y], ['pointermove', first.x + 30, first.y])
    await expect(line(page)).toBeHidden()
    await send('pointerup', first.x + 30, first.y)
    await page.keyboard.press('0')
    await expect.poll(async () => Math.hypot((await ends(page)).from.x - first.x, (await ends(page)).from.y - first.y)).toBeLessThan(5)

    for (const second of [true, false]) {
      const { from } = await ends(page)
      await send('pointerdown', from.x, from.y)
      await expect(line(page)).toHaveText('Pull it to another orbit Garden shop')
      await outwards(page, (x, y) => send('pointermove', x, y))
      if (second) {
        await send('pointerdown', 450, 500, 8)
        await expect(line(page)).toBeHidden()
        await send('pointerup', 450, 500, 8)
      }
      await send('pointerup', from.x, from.y)
      if (second) await expect.poll(async () => Math.hypot((await ends(page)).from.x - from.x, (await ends(page)).from.y - from.y)).toBeLessThan(5)
    }
    await expect(page.locator('dialog.say .goes')).toBeVisible()
    expect(sent(company)).toEqual([{ says: 'orbit', task: 'T-0001', to: 'next' }])
  })
})
