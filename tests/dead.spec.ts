// The finished pieces inside a big task are dead worlds: one program and one draw for all of them.

import type { Page } from '@playwright/test'
import type { PlanRow } from '../page/answers.js'
import { type Company, expect, test } from './open.js'

test.use({ deep: true })
test.beforeEach(() => test.setTimeout(180_000))

const row = (id: string, state: PlanRow['state']): PlanRow =>
  ({ id, label: `The ${id}`, text: id, owners: [], taken: null, state, after: [], elsewhere: [], words: [] })

/** A task with 4 open pieces and `over` finished ones. */
function big(company: Company, over: number) {
  const [first, ...others] = company.answers['page.tasks']!.tasks
  first!.filled = { done: over, all: over + 4 }
  for (const task of others) task.filled = null
  company.answers['page.rows'] = { rows: [...Array.from({ length: over }, (_, i) => row(`Old ${i}`, 'done')), ...Array.from({ length: 4 }, (_, i) => row(`Piece ${i}`, 'waiting'))] }
}

/** Counts from before the page loads: the programs made, and the draws. */
const counts = (page: Page) =>
  page.addInitScript(() => {
    const kept = Object.assign(window, { made: 0, draws: 0 })
    const { linkProgram, drawElements, drawElementsInstanced } = WebGL2RenderingContext.prototype
    Object.assign(WebGL2RenderingContext.prototype, {
      linkProgram(this: WebGL2RenderingContext, ...all: Parameters<typeof linkProgram>) {
        kept.made++
        linkProgram.apply(this, all)
      },
      drawElements(this: WebGL2RenderingContext, ...all: Parameters<typeof drawElements>) {
        kept.draws++
        drawElements.apply(this, all)
      },
      drawElementsInstanced(this: WebGL2RenderingContext, ...all: Parameters<typeof drawElementsInstanced>) {
        kept.draws++
        drawElementsInstanced.apply(this, all)
      },
    })
  })
const made = (page: Page) => page.evaluate(() => (window as unknown as { made: number }).made)

async function painted(page: Page) {
  await expect(page.locator('canvas[aria-busy]').first()).toHaveAttribute('aria-busy', 'false', { timeout: 120_000 })
}

/** Flies into the task, and answers how many programs its inside made. */
async function into(company: Company, page: Page, pieces: number) {
  await counts(page)
  await company.open()
  await expect(page.locator('.space-title[data-task="T-0001"]')).toBeAttached({ timeout: 60_000 })
  await painted(page)
  const before = await made(page)
  await page.locator('.space-title[data-task="T-0001"]').dispatchEvent('click')
  await expect(page.locator('.space-title[data-task^="T-0001/"]')).toHaveCount(pieces, { timeout: 60_000 })
  // The first picture of the inside begins the painting.
  await expect.poll(async () => (await made(page)) - before, { timeout: 60_000 }).toBeGreaterThan(0)
  await painted(page)
  return (await made(page)) - before
}

/** An open piece makes a program for its own world and one that paints its ground; beside these stand the star and the ground of the dead. */
const MOST = 4 * 2 + 6

// Break: in bodies.js give a finished piece the planet of its kind.
test('200 finished pieces make no program of their own', async ({ company, page }) => {
  big(company, 200)
  expect(await into(company, page, 204)).toBeLessThanOrEqual(MOST)
})

// Break: in space.js let `rich` be true for all, with the break above.
test('all finished pieces are one draw', async ({ company, page }) => {
  big(company, 200)
  await into(company, page, 204)
  expect(await most(page)).toBeLessThan(60)
})

/** The most draws of ten pictures one after another. */
const most = (page: Page) =>
  page.evaluate(async () => {
    const kept = window as unknown as { draws: number }
    let most = 0
    for (let i = 0; i < 10; i++) {
      kept.draws = 0
      await new Promise((next) => requestAnimationFrame(next))
      most = Math.max(most, kept.draws)
    }
    return most
  })

// Break: in bodies.js keep a planet whatever becomes of its piece.
test('a piece that ends becomes a dead world while he looks', async ({ company, page }) => {
  big(company, 4)
  await into(company, page, 8)
  const before = await most(page)
  for (const one of company.answers['page.rows']!.rows) one.state = 'done'
  company.answers['page.tasks']!.tasks[0]!.filled = { done: 8, all: 8 }
  company.move('store')
  // Each of the 4 had a draw of its own.
  await expect.poll(() => most(page), { timeout: 30_000 }).toBeLessThanOrEqual(before - 4)
})

/** The light of a ball left and right of its middle, and how far its three colours lie apart, 0 to 255. */
const seen = (page: Page, over: number | undefined) =>
  page.evaluate(async (over) => {
    const files = ['/space/look/dead.js', '/three/three.js']
    const [{ balls }, T] = await Promise.all(files.map((file) => import(file)))
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
    renderer.setSize(120, 120)
    const many = balls()
    const scene = new T.Scene().add(many.object)
    const eye = new T.PerspectiveCamera(32, 1, 1, 40_000)
    eye.position.set(1000, 0, 200)
    eye.updateMatrixWorld()
    const ball = { size: 40, tone: '#909090', light: 1 }
    // The second is out of sight: it brings the ground of the dead ones.
    const both = [{ ...ball, at: { x: 1000, y: 0, z: 0 }, over }, { ...ball, at: { x: -1000, y: 0, z: 0 }, over: 1 }]
    await new Promise<void>((done) => many.frame(both, renderer, done))
    renderer.render(scene, eye)
    const paper = new OffscreenCanvas(120, 120).getContext('2d')!
    paper.drawImage(renderer.domElement, 0, 0)
    const { data } = paper.getImageData(0, 0, 120, 120)
    const halves = [0, 0]
    const tones = new Set<number>()
    for (let i = 0; i < 120 * 120; i++) {
      halves[i % 120 < 60 ? 0 : 1]! += data[i * 4]! / (60 * 120)
      // A column well inside the lit side: only its ground changes along it.
      if (i % 120 === 45 && Math.abs(Math.floor(i / 120) - 60) < 20) tones.add(data[i * 4]!)
    }
    many.close()
    renderer.dispose()
    return { left: halves[0]!, right: halves[1]!, spread: Math.max(...tones) - Math.min(...tones) }
  }, over)

// Breaks: light the balls from the other side; leave the ground out; give it to a living planet from afar too.
test('a dead world is lit from the sun and has craters, a living one from afar has a plain ground', async ({ company, page }) => {
  await company.open()
  const dead = await seen(page, 7)
  const far = await seen(page, undefined)
  for (const { left, right } of [dead, far]) expect(left).toBeGreaterThan(right * 1.8)
  expect(dead.spread).toBeGreaterThan(far.spread + 15)
})
