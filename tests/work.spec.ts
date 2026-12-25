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
 * The most that each size may count: about twice what it took when this was written, since the count itself moves by a tenth
 * at most. The search took 26 and 62 million steps while the page opened; one that stalled a phone for seconds took 356 and
 * 1,470. A picture took 15,000 and 21,000 steps and up to 37 draws; more than 65 are too many for a phone at any size.
 */
const MOST = [
  { many: 40, search: 55e6, steps: 30_000 },
  { many: 60, search: 125e6, steps: 40_000 },
]
const DRAWS = 65

// Breaks, each in turn: in cards.js let `write` give the cards new room at every picture; in space.js draw each picture
// twice, or write what stands over it six times.
for (const { many, search, steps } of MOST) {
  test(`with ${many} tasks a phone finds room for the cards, and draws a picture, with little work`, async ({ company, page }) => {
    const { tasks } = company.answers['page.tasks']!
    const few = tasks.length
    while (tasks.length < many) tasks.push({ ...structuredClone(tasks[tasks.length % few]!), id: `T-1${tasks.length}` })
    const cdp = await counted(page)
    await page.clock.install()
    await company.open()
    await expect(page.locator('.space-title[data-task]')).toHaveCount(many)
    const look = async () => {
      company.move()
      await page.clock.runFor(3000)
      return work(page, cdp)
    }
    // The first pictures draw the planets and creatures themselves, once.
    const opens = await look()
    const rests = await look()
    await page.keyboard.down('v')
    const cards = await look()
    await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).not.toHaveCount(0)
    for (const one of [opens, cards]) {
      expect.soft(one.search).toBeGreaterThan(0)
      expect.soft(one.search).toBeLessThan(search)
    }
    for (const one of [rests, cards]) {
      expect.soft(one.pictures).toBeGreaterThan(0)
      expect.soft(one.draws).toBeGreaterThan(0)
      expect.soft(one.steps).toBeLessThan(steps)
      expect.soft(one.draws).toBeLessThan(DRAWS)
    }
  })
}
