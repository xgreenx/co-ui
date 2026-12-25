// The first second of the space: its signs and names come with the first picture, where each planet stands at least as
// its light from far, never on an empty black.

import type { Page } from '@playwright/test'
import { expect, test } from './open.js'

test.use({ deep: true })
test.beforeEach(() => test.setTimeout(180_000))

/** How often the space is opened: `OPENINGS=10` for the moments of a measurement. */
const OPENINGS = Number(process.env.OPENINGS ?? 2)

/** When, in ms after the page began, the bar, the sky, the first planet and the first sign or name stood. */
type Moments = { bar?: number; sky?: number; planet?: number; sign?: number }

/** Writes down in the page when each first stood. */
function watch() {
  const moments: Record<string, number> = {}
  Object.defineProperty(window, 'moments', { value: moments })
  const SIGNS = '.space-mark, .space-title, .space-comes, .space-mail'
  new MutationObserver((changes) => {
    for (const { target } of changes) {
      if (moments.sign === undefined && target instanceof Element && target.matches(SIGNS) && !target.classList.contains('space-unseen')) moments.sign = performance.now()
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] })
  const look = () => {
    const bar = document.querySelector('.rest')
    if (moments.bar === undefined && bar instanceof HTMLElement && bar.checkVisibility() && bar.getBoundingClientRect().height) moments.bar = performance.now()
    if (moments.sign === undefined) requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}

async function moments(page: Page): Promise<Moments> {
  await expect.poll(() => page.evaluate(() => (window as unknown as { moments: Moments }).moments.sign), { timeout: 30_000 }).toBeDefined()
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName('space: planet').length), { timeout: 30_000 }).toBe(1)
  return page.evaluate(() => {
    const at = (name: string) => performance.getEntriesByName(name)[0]?.startTime
    return { ...(window as unknown as { moments: Moments }).moments, sky: at('space: sky'), planet: at('space: planet') }
  })
}

// Break: drop `drawn &&` from `inside` in page/space/cards.js, and each sign stands seconds before the sky.
test(`no sign or name stands before the space's first picture, in ${OPENINGS} openings`, async ({ company, page }, info) => {
  await page.addInitScript(watch)
  await company.open()
  const all = [await moments(page)]
  while (all.length < OPENINGS) {
    await page.reload()
    all.push(await moments(page))
  }
  const ms = (n: number | undefined) => (n === undefined ? '-' : Math.round(n).toString())
  console.log(`${info.project.name}: bar, sky, planet, sign (ms)\n${all.map((one) => [one.bar, one.sky, one.planet, one.sign].map(ms).join('\t')).join('\n')}`)
  for (const one of all) expect(one.sign).toBeGreaterThanOrEqual(one.sky ?? Infinity)
})

// Break: take `|| failed` out of `settled` in page/space/painting.js, and no sign stands at all.
test('where the sky can’t be painted, the signs and names stand all the same', async ({ company, page }) => {
  // The painting waits for the chip by a fence: the sky's, the first one asked for, fails, and the planets' come.
  await page.addInitScript(() => {
    const fence = WebGL2RenderingContext.prototype.fenceSync
    let first = true
    WebGL2RenderingContext.prototype.fenceSync = function (...args) {
      if (!first) return fence.apply(this, args)
      first = false
      throw new Error('no fence')
    }
  })
  const told = page.waitForEvent('pageerror', (error) => error.message.includes('no fence'))
  await company.open()
  await told
  await expect(page.locator('.space-mark:not(.space-unseen), .space-title:not(.space-unseen)').first()).toBeVisible({ timeout: 30_000 })
  expect(await page.evaluate(() => performance.getEntriesByName('space: sky').length)).toBe(0)
})
