// The work of the space at a phone's size, counted and not timed: how many functions and turns of a loop run, and how
// often the graphics chip is told to draw. A busy machine takes longer, and counts the same.

import type { CDPSession, Page } from '@playwright/test'
import { expect, test } from './open.js'

test.use({ deep: true, viewport: { width: 390, height: 750 }, hasTouch: true })
test.skip(({ browserName }) => browserName !== 'chromium', 'V8 alone counts')
test.beforeEach(() => test.setTimeout(180_000))

/** Counts from before the page loads: V8 counts only in what it compiles from then on. */
async function counted(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true })
  await page.addInitScript(() => {
    window.name = '0'
    for (const draw of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) {
      WebGL2RenderingContext.prototype[draw] = () => void (window.name = `${Number(window.name) + 1}`)
    }
  })
  return cdp
}

/** What ran since the last look: the search for the cards' places, and one picture without it. */
async function work(page: Page, cdp: CDPSession) {
  const { result } = await cdp.send('Profiler.takePreciseCoverage')
  const all = result.filter(({ url }) => /\/(space|three)\//.test(url))
  const steps = (of: typeof result) => of.flatMap(({ functions }) => functions).flatMap(({ ranges }) => ranges).reduce((sum, { count }) => sum + count, 0)
  const own = all.filter(({ url }) => url.endsWith('/space/seats.js'))
  const drawn = all.filter(({ url }) => url.endsWith('/space/space.js')).flatMap(({ functions }) => functions).find(({ functionName }) => functionName === 'draw')
  const pictures = drawn?.ranges[0]?.count ?? 0
  const draws = await page.evaluate(() => Number(window.name))
  await page.evaluate(() => void (window.name = '0'))
  return { search: steps(own), pictures, steps: (steps(all) - steps(own)) / pictures, draws: draws / pictures }
}

/**
 * The most that each size may count. The search took 9.7 and 24.5 million steps while the page opened, the same each time:
 * a fifth more is room for a small change, and no more, since it stands in the page's longest stall on a phone. One that
 * stalled a phone for seconds took 356 and 1,470. An answer that changes nothing sets off none. A picture with the cards shown took 15,000 to 15,300 and
 * 20,200 to 20,600 steps, and 18.6 to 19.2 draws, sixteen tests at once too: it may take twice the steps. Drawn twice it
 * took 38 draws.
 */
const MOST = [
  { many: 40, search: 12e6, steps: 30_000 },
  { many: 60, search: 30e6, steps: 40_000 },
]
const DRAWS = 30
/** What giving all planets their seats again may count, with no search. */
const SEATS = 1e5

// Breaks, each in turn: in cards.js let `write` give the cards new room at every picture; in space.js draw each picture
// twice, or write what stands over it six times; in seats.js reckon a kept seat anew.
for (const { many, search, steps } of MOST) {
  test(`with ${many} tasks a phone finds room for the cards, and draws a picture, with little work`, async ({ company, page }) => {
    const { tasks } = company.answers['page.tasks']!
    const few = tasks.length
    while (tasks.length < many) tasks.push({ ...structuredClone(tasks[tasks.length % few]!), id: `T-1${tasks.length}` })
    const cdp = await counted(page)
    await page.clock.install()
    await company.open()
    await expect(page.locator('.space-title[data-task]')).toHaveCount(many, { timeout: 60_000 })
    const look = async () => {
      company.move()
      await page.clock.runFor(3000)
      return work(page, cdp)
    }
    const opens = await look()
    // The painting of the planets and creatures, once each, draws beside the pictures, and longer on a busy machine.
    await expect.poll(async () => {
      await look()
      return page.locator('canvas[aria-busy]').first().getAttribute('aria-busy')
    }, { timeout: 120_000 }).toBe('false')
    // The tasks come anew, and no planet moves for it.
    tasks[0]!.title = 'Another name'
    company.move('store')
    await expect.poll(async () => {
      await page.clock.runFor(3000)
      return page.locator('.space-title[data-task]', { hasText: 'Another name' }).count()
    }).toBe(1)
    const still = await work(page, cdp)
    await page.keyboard.down('v')
    const cards = await look()
    await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).not.toHaveCount(0)
    expect.soft(still.search).toBeGreaterThan(0)
    expect.soft(still.search).toBeLessThan(SEATS)
    for (const one of [opens, cards]) {
      expect.soft(one.search).toBeGreaterThan(0)
      expect.soft(one.search).toBeLessThan(search)
    }
    expect.soft(cards.pictures).toBeGreaterThan(0)
    expect.soft(cards.draws).toBeGreaterThan(0)
    expect.soft(cards.steps).toBeLessThan(steps)
    expect.soft(cards.draws).toBeLessThan(DRAWS)
  })
}
