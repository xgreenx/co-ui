// The first second of the space: its signs and names come with the first picture, where each planet stands at least as
// its light from far, never on an empty black.

import type { Page } from '@playwright/test'
import { type Company, expect, test } from './open.js'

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

/** Opens the space with `paint` before the members' own painting. */
async function paints(company: Company, page: Page, paint: string) {
  await company.open()
  await page.route(({ pathname, search }) => pathname === '/space/look/creatures.js' && !search, (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `import { creatures as own } from '/space/look/creatures.js?own'
      export const creatures = () => {
        const all = own()
        return { ...all, paint: async () => { ${paint}; await all.paint() } }
      }`,
  }))
  await page.reload()
}

const count = (page: Page, name: string) => page.evaluate((name) => performance.getEntriesByName(name).length, name)

// Breaks, each in turn: await `crew.paint` in `unfold` in page/space/painting.js, and the sky waits for the members; take
// `!object.visible ? [] :` out of `frame` in page/space/crowd.js, and an emblem stands, and a member can be taken, before
// he sees it.
test('the sky stands while the members are being painted, and each comes whole', async ({ company, page }) => {
  // Nobody flies then, so each stays where it was.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await paints(company, page, `await new Promise((go) => { window.go = go })`)
  await expect.poll(() => count(page, 'space: sky'), { timeout: 30_000 }).toBe(1)
  await expect(page.locator('.space-mark:not(.space-unseen), .space-title:not(.space-unseen)').first()).toBeVisible()
  const emblems = page.locator('.space-sign:not(.space-unseen)')
  await expect(emblems).toHaveCount(0)
  await page.evaluate(() => (window as unknown as { go(): void }).go())
  await expect(emblems.first()).toBeVisible({ timeout: 30_000 })
  const { x, y, width, height } = (await emblems.first().boundingBox())!
  const taken = page.locator('.space-take')
  await page.mouse.move(x + width / 2, y + height / 2)
  await expect(taken).toHaveCount(1)

  await page.mouse.move(0, 0)
  await page.reload()
  await expect.poll(() => count(page, 'space: sky'), { timeout: 30_000 }).toBe(1)
  await page.mouse.move(x + width / 2, y + height / 2)
  await expect(page.locator('.space-mark:not(.space-unseen), .space-title:not(.space-unseen)').first()).toBeVisible()
  await expect(taken).toHaveCount(0)
})

// Break: take the `catch` out of `join` in page/space/painting.js, and neither a planet nor an emblem comes.
test('where the members can’t be painted, their emblems, the sky and the planets stand all the same', async ({ company, page }) => {
  const told = page.waitForEvent('pageerror', (error) => error.message.includes('no creature'))
  await paints(company, page, `throw new Error('no creature')`)
  await told
  await expect(page.locator('.space-sign:not(.space-unseen)').first()).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => count(page, 'space: planet'), { timeout: 30_000 }).toBe(1)
  expect(await count(page, 'space: sky')).toBe(1)
})

// Breaks, each in turn: begin `opening` and `joined`, or only `joined`, behind the return for no new planet in `prepare`
// in page/space/painting.js, and neither stands, or no emblem; or take `|| !planets.order.length` out of
// page/space/space.js, and no number stands.
test('with no open task the number at the sun and the members stand all the same', async ({ company, page }) => {
  company.answers['page.tasks'] = { tasks: [], unread: 0 }
  await company.open()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveText('5', { timeout: 30_000 })
  await expect(page.locator('.space-sign:not(.space-unseen)').first()).toBeVisible({ timeout: 30_000 })
})
