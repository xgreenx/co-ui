// The space under a thumb, on a phone: an eye held in place of V, "The whole" in place of Z, the red number in place of Tab.

import type { Page } from '@playwright/test'
import { type Company, drawNothing, expect as soon, test } from './open.js'

test.use({ deep: true, deviceScaleFactor: 1 })
test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, 'a mouse has the keys')
  test.slow()
})
const expect = soon.configure({ timeout: 30_000 })

const named = (page: Page) => page.locator('.space-title[data-task]:not(.space-unseen)')

/** Puts one finger on a button and answers what lifts it. */
async function hold(page: Page, name: string) {
  const { x, y, width, height } = (await page.getByRole('button', { name, exact: true }).boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
  return () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** Opens the space with nothing drawn; the planets stand still, so a name keeps its place. */
async function enter(page: Page, company: Company) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await company.open()
  await page.evaluate(drawNothing)
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect(page.locator('.space-thumb')).toBeVisible()
}

// Breaks: leave the window's edge out of what `write` covers in space.js: names reach past the right edge. Let
// `CARD.narrow` in seats.js be 28: some show one letter.
test('a held eye names the planets in sight, cuts none at the edge and counts the others', async ({ company, page }) => {
  const { tasks } = company.answers['page.tasks']!
  const few = tasks.length
  while (tasks.length < 39) tasks.push({ ...structuredClone(tasks[tasks.length % few]!), id: `T-1${tasks.length}` })
  await enter(page, company)
  await expect(named(page)).toHaveCount(0)
  const lift = await hold(page, 'Names, while held')
  await expect.poll(() => named(page).count()).toBeGreaterThan(few)
  const { width } = page.viewportSize()!
  const cards = await named(page).evaluateAll((all) => all.map((one) => ({ right: one.getBoundingClientRect().right, width: (one as HTMLElement).offsetWidth, cut: [...one.children].some((words) => words.scrollWidth > words.clientWidth) })))
  expect(Math.max(...cards.map(({ right }) => right))).toBeLessThanOrEqual(width)
  // A name cut to its first letters says nothing.
  expect(cards.filter(({ cut, width }) => cut && width < 60)).toEqual([])
  await expect(page.locator('.space-thumb b')).toHaveText(`+${39 - cards.length}`)
  await lift()
  await expect(named(page)).toHaveCount(0)
  await expect(page.locator('.space-thumb b')).toBeEmpty()
})

// Break: say it after every hold in thumb.js: it stands over names that he has read.
test('a short tap on the eye says to hold it, and a hold does not', async ({ company, page }, info) => {
  await enter(page, company)
  const told = page.locator('.space-thumb').getByRole('status')
  const eye = page.getByRole('button', { name: 'Names, while held', exact: true })
  await eye.tap()
  await expect(told).toHaveText('Hold to see the names')
  await page.screenshot({ path: info.outputPath('told.png') })
  await expect(told).toBeEmpty()
  await eye.tap()
  await expect(told).toHaveText('Hold to see the names')
  const lift = await hold(page, 'Names, while held')
  await expect(told).toBeEmpty()
  await page.waitForTimeout(700)
  await lift()
  // Read once: the words go by themselves after two seconds, and a wait would outlast them.
  expect(await told.textContent()).toBe('')
  await expect(named(page)).toHaveCount(0)
})

// Breaks: leave `pressed.next()` out of space.js: the sun's number leads to the list. Leave out the listener on the
// numbers beside the space: the one in the corner opens a card.
test('the red numbers lead from one planet that waits to the next, and "The whole" leads back', async ({ company, page }) => {
  await enter(page, company)
  await page.locator('.space-sun').tap()
  await expect(named(page)).toHaveCount(1)
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveCount(0)
  const first = await named(page).getAttribute('data-task')
  await page.locator('#needs').tap()
  await expect(page.locator(`.space-title[data-task="${first}"]:not(.space-unseen)`)).toHaveCount(0)
  await expect(named(page)).toHaveCount(1)
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'The whole', exact: true }).tap()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect(named(page)).toHaveCount(0)
})

// Break: give the one pointed out in space.js its place at the right alone: long words run off the window.
test('the words of the planet that waits stand whole in the window', async ({ company, page }) => {
  for (const task of company.answers['page.tasks']!.tasks) task.title = 'Every request over the network has a limit of its own'
  await enter(page, company)
  const { width } = page.viewportSize()!
  const seen = new Set<string | null>()
  for (let i = 0; i < 2; i++) {
    await page.locator('#needs').tap()
    await expect(named(page)).toHaveCount(1)
    await expect.poll(async () => seen.has(await named(page).getAttribute('data-task'))).toBe(false)
    seen.add(await named(page).getAttribute('data-task'))
    await expect.poll(async () => {
      const { x, width: wide } = (await named(page).boundingBox())!
      return x >= 0 && x + wide <= width
    }).toBe(true)
  }
})

// Break: leave `space-unseen` out of what a title begins with in space.js: all lie at the top left until the first picture.
test('no title is seen before the space has given it a place', async ({ company, page }) => {
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0 })
  await company.open()
  await expect.poll(() => page.locator('.space-title[data-task]').count()).toBeGreaterThan(1)
  await expect(page.locator('.space-title:not(.space-unseen)')).toHaveCount(0)
})

// Breaks: leave `went` out of what main.js gives the space: the page is left. Leave `shape.whole` out of main.js: the
// name stays.
test('"back" shows the whole again and stays on the page', async ({ company, page }) => {
  await enter(page, company)
  await page.locator('.space-sun').tap()
  await expect(named(page)).toHaveCount(1)
  await page.locator('#needs').tap()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect(named(page)).toHaveCount(0)
  // From among the pieces of a big task too, in one step.
  await page.locator('.space-sun').tap()
  await expect(named(page)).toHaveCount(1)
  await named(page).tap()
  await expect(page.locator('.space-title[data-task="T-0001"]')).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('.space-title[data-task="T-0001"]')).toHaveCount(1)
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
})

// Break: leave `returned` out of what main.js gives the space.
test('"The whole" takes the step of the way closer away', async ({ company, page }) => {
  await enter(page, company)
  await page.locator('.space-sun').tap()
  await expect(named(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'The whole', exact: true }).tap()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect.poll(() => page.evaluate(() => history.state as unknown)).toBeNull()
})

// Break: leave `if (state?.card) return` and the step below a card out of main.js: the whole comes with the card's end.
test('"back" closes a card first, and leads out of the space after it', async ({ company, page }) => {
  // Without pieces a press on a planet opens its card.
  for (const task of company.answers['page.tasks']!.tasks) task.filled = null
  await enter(page, company)
  await page.locator('.space-sun').tap()
  await expect(named(page)).toHaveCount(1)
  await named(page).tap()
  await expect(page.locator('dialog.card')).toBeVisible()
  await page.goBack()
  await expect(page.locator('dialog.card')).toBeHidden()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
})

// Break: leave `begun` out of `inside` in space.js.
test('the number that waits is first seen at the sun, never in a corner', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const seen: number[] = []
    Object.assign(window, { seen })
    const look = () => {
      const sun = document.querySelector('.space-sun:not(.space-unseen)')?.getBoundingClientRect()
      if (sun) seen.push(sun.x + sun.width / 2)
      setTimeout(look, 0)
    }
    look()
  })
  await company.open()
  await expect(page.locator('.space-title[data-task]').first()).toBeAttached()
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: number[] }).seen.length)).toBeGreaterThan(20)
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen)
  const { width } = page.viewportSize()!
  expect(Math.min(...seen)).toBeGreaterThan(width / 4)
  expect(Math.max(...seen)).toBeLessThan((width * 3) / 4)
})

// Break: give `.space` in space.css a height of its own, `min-height: 26rem`; or take `--thumb` out of
// it, or the safe area out of `--thumb`: the bar lies over a button. Or take it out of the head or the bar there: one
// of them lies in a rounded corner.
test('on its side the phone shows the whole space, with both buttons', async ({ company, page }) => {
  await page.setViewportSize({ width: 734, height: 343 })
  await enter(page, company)
  for (const name of ['Names, while held', 'The whole']) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)
  // Beside the camera too, whose room moves the buttons.
  const cdp = await page.context().newCDPSession(page)
  for (const left of [0, 47, 59]) {
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left, right: left, bottom: 21 } })
    for (const name of ['Names, while held', 'The whole']) {
      const button = page.locator('.space-thumb').getByRole('button', { name, exact: true })
      await expect.poll(async () => (await button.boundingBox())!.x).toBeGreaterThanOrEqual(left)
      const hit = await button.evaluate((one) => {
        const { x, y, width, height } = one.getBoundingClientRect()
        return [0.5, 0.95].every((part) => one.contains(document.elementFromPoint(x + width * part, y + height / 2)))
      })
      expect(hit, `${name} at ${left}`).toBe(true)
    }
    // The red number stands at the edge itself, and keeps its own words from it.
    const out = await page.locator('header > :not(#needs):visible').evaluateAll((all, edge) => all.flatMap((one) => {
      const { left: from, right, bottom, width } = one.getBoundingClientRect()
      return !width || (from >= edge && right <= innerWidth - edge && bottom <= innerHeight - 21) ? [] : [one.id || one.className]
    }), left)
    expect(out, `at ${left}`).toEqual([])
  }
  const lift = await hold(page, 'Names, while held')
  await expect(named(page)).not.toHaveCount(0)
  await lift()
  await expect(named(page)).toHaveCount(0)
})

// Breaks: take `--thumb` out of the bar's place beside a card at the left in space.css: the bar lies over a button; or
// leave `.space-thumb` at the window's edge there: the card covers both.
test('beside a card at the left both buttons and the bar stand free', async ({ company, page }) => {
  await page.setViewportSize({ width: 1180, height: 820 })
  await enter(page, company)
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: 'To the other side' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-card', 'left')
  const buttons = [
    ...['Names, while held', 'The whole'].map((name) => page.locator('.space-thumb').getByRole('button', { name, exact: true })),
    page.locator('#rest .icon').first(),
  ]
  for (const button of buttons) {
    const free = await button.evaluate((one) => {
      const { x, y, width, height } = one.getBoundingClientRect()
      return [0.05, 0.5, 0.95].every((part) => one.contains(document.elementFromPoint(x + width * part, y + height / 2)))
    })
    expect(free, (await button.getAttribute('aria-label')) ?? 'bar').toBe(true)
  }
})
