// The space in 3D. A picture is drawn by the processor here and may take seconds: it is small, nothing asks how fast it
// is, and a test that only reads words has the browser draw nothing.

import type { Page } from '@playwright/test'
import type { PlanRow } from '../page/answers.js'
import { bend } from '../page/space/look/creatures/herd.js'
import { SUNS } from '../page/space/look/suns.js'
import { Vector3 } from '../page/three/three.js'
import { waiting } from '../page/waiting.js'
import { drawNothing, expect as soon, look, names, plain, rest, tab, test } from './open.js'

test.use({ deep: true, viewport: { width: 900, height: 600 } })
test.beforeEach(() => test.slow())
const expect = soon.configure({ timeout: 30_000 })

/** Some for the whole sky, so that a few fade in and a few are there. */
const decided = Array.from({ length: 40 }, (_, i) => ({ id: `P-${i}`, day: '2026-05-02', task: null, words: `Words ${i}.`, settles: null, replaced_by: null }))

const title = (page: Page, id: string) => page.locator(`.space-title[data-task="${id}"]`)
const seen = (page: Page, id: string) => page.locator(`.space-title[data-task="${id}"]:not(.space-unseen)`)

async function middle(page: Page, selector: string) {
  const box = (await page.locator(selector).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Opens the space, with the names shown, and waits for its first picture; `painted` for a test that looks at more than words. */
async function enter(page: Page, painted = false) {
  if (!painted) await page.evaluate(drawNothing)
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  await names(page)
  await expect(seen(page, 'T-0001')).toBeVisible()
  // Until then all words lie in the corner.
  await expect.poll(async () => (await title(page, 'T-0001').boundingBox())!.x).toBeGreaterThan(0)
}

test('the space shows every task and counts what waits', async ({ company, page }, info) => {
  await company.open()
  await enter(page, true)
  await expect(page.locator('.space-sun')).toHaveText('5')
  await expect(page.locator('#needs')).toHaveText('5')
  await expect(page.locator('#count')).toBeHidden()
  for (const id of ['T-0001', 'T-0002', 'T-0003', 'T-0004', 'T-0005']) await expect(seen(page, id)).toBeVisible()
  await expect(title(page, 'T-0001')).toContainText('Garden shop')
  await page.screenshot({ path: info.outputPath('space.png') })
})

// Break: let `marked()` in marks.js look at `asks` alone, or `past()` answer 0: a mark then takes its planet's name away.
test('a red mark stands beside what waits on the owner and what is blocked', async ({ company, page }, info) => {
  const [, , , fourth] = company.answers.tasks!.tasks
  fourth!.blockers = [{ id: 'B1', by: 'dev-1', what: 'The key', to: 'dev-2', since: '2026-05-04T10:35:00Z' }]
  await company.open()
  await enter(page)
  await expect(page.getByRole('img', { name: 'Waits for you' })).toHaveCount(2)
  const mark = page.getByRole('img', { name: 'Blocked' })
  await expect(mark).toBeVisible()
  await expect(mark).not.toHaveClass(/space-unseen/)
  for (const { id } of company.answers.tasks!.tasks) await expect(seen(page, id)).toBeVisible()
  // The planet stands between its sign and its card.
  const [at, card] = [(await mark.boundingBox())!, (await title(page, fourth!.id).boundingBox())!]
  expect(card.x - at.x - at.width).toBeGreaterThan(0)
  expect(card.x - at.x - at.width).toBeLessThan(80)
  expect(Math.abs(card.y + card.height / 2 - at.y - at.height / 2)).toBeLessThan(40)
  await page.screenshot({ path: info.outputPath('marks.png') })
})

// Break: count in `asksOf` or in `all` of waiting.js what he has just pressed.
test('a press takes the sign off its planet and one off the sun before the list knows of it', async ({ company, page }) => {
  const waits = company.answers.waits!
  waits.items = waits.items.filter(({ n }) => n !== 1)
  company.press = () => ({ is: 'pressed', at: '2026-05-04T11:00:00Z', link: null })
  await company.open()
  await enter(page)
  const signs = page.getByRole('img', { name: 'Waits for you' })
  await expect(signs).toHaveCount(2)
  await expect(page.locator('.space-sun')).toHaveText('4')
  await page.evaluate(() => (location.hash = '#waits/2'))
  const item = page.locator('#waits details[open]')
  await item.locator('.press').click()
  await expect(item).toContainText('It is on its way.')
  await page.evaluate(() => (location.hash = '#shape'))
  await expect(page.locator('.space-sun')).toHaveText('3')
  await expect(page.locator('#needs')).toHaveText('3')
  await expect(signs).toHaveCount(1)
})

// Breaks, each in turn: leave `coming` out of `letters` in marks.js; let a second press read the pieces again in inner.js.
test('Enter on a big task shows at its planet that the pieces are on their way, until they stand', async ({ company, page }, info) => {
  let come = () => {}
  company.held['page.rows'] = new Promise((done) => { come = done })
  company.answers.mail = { ...company.answers.mail!, tasks: [{ task: 'T-0004', unread: 2, rows: [] }] }
  await company.open()
  await enter(page, true)
  const sign = page.getByRole('img', { name: 'Its pieces are on their way' })
  await expect(sign).toBeHidden()
  company.reads()
  await title(page, 'T-0004').focus()
  await page.keyboard.press('Enter')
  await expect(sign).toHaveCSS('opacity', '1')
  await page.keyboard.press('Enter')
  // At its planet, in the place of the letter there.
  await expect(page.locator('.space-mail')).toHaveCSS('opacity', '0')
  const [dots, card] = [(await sign.boundingBox())!, (await title(page, 'T-0004').boundingBox())!]
  expect(card.x - dots.x).toBeGreaterThan(0)
  expect(card.x - dots.x).toBeLessThan(120)
  await page.screenshot({ path: info.outputPath('coming.png') })
  expect(company.reads().filter((route) => route === 'page.rows')).toHaveLength(1)
  come()
  await expect(page.locator('.space-title[data-task^="T-0004/"]').first()).toBeAttached()
  await expect(sign).toBeHidden()
})

test('the head lies over the space, the buttons about the company in one bar at the bottom left', async ({ company, page }) => {
  await company.open()
  const { width, height } = page.viewportSize()!
  const bar = page.locator('#rest')
  const stop = page.getByRole('button', { name: 'Stop all work' })
  await enter(page)
  expect(await page.locator('.space-sky').boundingBox()).toEqual({ x: 0, y: 0, width, height })
  await expect(page.getByRole('button', { name: 'View', exact: true })).toBeInViewport({ ratio: 1 })
  await expect(stop).toBeVisible()
  const low = (await bar.boundingBox())!
  expect(low.x).toBeLessThan(30)
  expect(low.y + low.height).toBeGreaterThan(height - 30)
  // No name stands under the head's glass.
  const glass = await page.locator('header > :visible').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect))
  const names = await page.locator('.space-title:not(.space-unseen)').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect))
  const under = names.filter((name) => glass.some((one) => name.left < one.right && one.left < name.right && name.top < one.bottom && one.top < name.bottom))
  expect(under).toEqual([])

  // Every other view keeps its head at the top.
  await company.see('Roles')
  await expect(page.getByRole('button', { name: 'View', exact: true })).toBeHidden()
  await expect.poll(async () => (await stop.boundingBox())!.y).toBeLessThan(height / 4)
})

// Break: leave the rule for `.short` out of space.css: the words fall below the window.
test('over the space the names of the bar and the word on a short press stand inside the window', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'a phone has them under "More"')
  await company.open()
  await enter(page)
  for (const name of ['New task', 'Stop all work']) {
    const button = page.getByRole('button', { name })
    await button.hover()
    await expect(button.locator('span')).toHaveCSS('opacity', '1')
    await expect(button.locator('span')).toBeInViewport({ ratio: 1 })
  }
  await page.getByRole('button', { name: 'Stop all work' }).click()
  const said = page.getByText('Hold for one second')
  await expect(said).toBeInViewport({ ratio: 1 })
})

/** So far left of a card its planet is under the pointer, px. */
const BESIDE = 10

/** Where a task's planet is. */
async function planet(page: Page, id: string) {
  const { x, y, height } = (await title(page, id).boundingBox())!
  return { x: x - BESIDE, y: y + height / 2 }
}

test.describe('at two dots a pixel', () => {
  test.use({ deviceScaleFactor: 2 })

  /** Break: have a press look for its planet in the picture's dots, not in the page's pixels. */
  test('the space shows its planets, and a press on one opens its card', async ({ browserName, company, page }) => {
    test.skip(browserName !== 'webkit', 'the others keep the density of their device in every test')
    plain(company)
    await company.open()
    await enter(page, true)
    expect(await page.evaluate(() => devicePixelRatio)).toBe(2)
    for (const { id } of company.answers.tasks!.tasks) await expect(seen(page, id)).toBeVisible()
    const { x, y } = await planet(page, 'T-0001')
    await page.mouse.click(x, y)
    await expect(page.getByRole('dialog', { name: 'Garden shop' })).toBeVisible()
  })
})

/** Break: open the card alone, and the space behind it stays far. */
test('a press opens the task of a planet and flies there', async ({ company, page }, info) => {
  plain(company)
  await company.open()
  await enter(page, true)
  const { x, y } = await planet(page, 'T-0001')
  await page.mouse.click(x, y)
  await expect(page.getByRole('dialog', { name: 'Garden shop' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  // Close by, its name stays; the others lie outside.
  await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).toHaveCount(1)
  await expect(seen(page, 'T-0001')).toBeVisible()
  await page.screenshot({ path: info.outputPath('near.png') })
})

for (const id of ['T-0001', 'T-0002', 'T-0003', 'T-0004', 'T-0005']) {
  test(`the wheel over the words of ${id} comes close to it`, async ({ company, page }) => {
    await company.open()
    await enter(page)
    const words = await middle(page, `.space-title[data-task="${id}"]`)
    await page.mouse.move(words.x, words.y)
    for (let i = 0; i < 60; i++) await page.mouse.wheel(0, -60)
    await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).toHaveCount(1)
    await expect(seen(page, id)).toBeVisible()
  })
}

// Break: draw all at once in `warm`, or don't wait for the chip after a painted piece.
test('the chip gets one new program at a time, and none at the first way to a planet', async ({ company, page }) => {
  await page.addInitScript(() => {
    // What is painted once, into a picture of its own, uses programs too: only those that draw on the screen count.
    let screen = true
    const bind = WebGL2RenderingContext.prototype.bindFramebuffer
    WebGL2RenderingContext.prototype.bindFramebuffer = function (kind, picture) {
      screen = picture === null
      bind.call(this, kind, picture)
    }
    const used = new Set<WebGLProgram>()
    const drawn = new Set<WebGLProgram>()
    // The new ones since the page last waited until the chip was done, and the most there ever were.
    let [fresh, most, whole] = [0, 0, false]
    const use = WebGL2RenderingContext.prototype.useProgram
    WebGL2RenderingContext.prototype.useProgram = function (program) {
      if (program && screen) used.add(program)
      // What is drawn ahead goes into one dot.
      if (program && screen && !this.isEnabled(this.SCISSOR_TEST)) whole = true
      if (program && !drawn.has(program)) most = Math.max(most, ++fresh)
      if (program) drawn.add(program)
      use.call(this, program)
    }
    const mark = WebGL2RenderingContext.prototype.fenceSync
    WebGL2RenderingContext.prototype.fenceSync = function (...how) {
      fresh = 0
      return mark.apply(this, how)
    }
    Object.assign(window, { programs: () => used.size, most: () => most, whole: () => whole })
  })
  const programs = () => page.evaluate(() => (window as unknown as { programs(): number }).programs())
  plain(company)
  await company.open()
  await enter(page, true)
  await page.waitForFunction(() => (window as unknown as { whole(): boolean }).whole())
  await expect(page.locator('.space-sky canvas')).toHaveAttribute('aria-busy', 'false')
  const before = await programs()
  const { x, y } = await planet(page, 'T-0001')
  await page.mouse.click(x, y)
  await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).toHaveCount(1)
  expect(await programs()).toBe(before)
  expect(await page.evaluate(() => (window as unknown as { most(): number }).most())).toBe(1)
})

// Break: have the space wait for its planets, or draw a planet that has no ground yet.
test('the space stands before its planets, whose lights stand for them meanwhile', async ({ company, page }) => {
  plain(company)
  await company.open()
  const seen = await page.evaluate(async (tasks) => {
    const [{ space }, { plain }] = await Promise.all(['/space/space.js', '/space/look/plain.js'].map((file) => import(file)))
    const place = document.body.appendChild(document.createElement('div'))
    place.style.cssText = 'position:fixed;inset:0;width:1600px;height:1000px'
    // Whether this space, not the page's own, drew a picture on the screen: what is drawn ahead goes into one dot.
    let whole = false
    const draw = WebGL2RenderingContext.prototype.drawElements
    WebGL2RenderingContext.prototype.drawElements = function (...what) {
      if (place.contains(this.canvas as HTMLCanvasElement) && !this.getParameter(this.FRAMEBUFFER_BINDING) && !this.isEnabled(this.SCISSOR_TEST)) whole = true
      draw.apply(this, what)
    }
    let paint = () => {}
    const painted = new Promise<void>((done) => { paint = done })
    const shown: { visible: boolean }[] = []
    let lights: number[] = []
    const planet = (of: object) => {
      const one = { ...plain.planet(of), paint: () => painted }
      shown.push(one.group)
      return one
    }
    const far = () => {
      const one = plain.far()
      return { ...one, frame: (of: { px: number }[], ...rest: unknown[]) => { lights = of.map(({ px }) => px); one.frame(of, ...rest) } }
    }
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, planet, far })
    shape.update({ tasks })
    const canvas = place.querySelector('canvas')!
    const until = async (what: () => boolean) => { while (!what()) await new Promise((done) => requestAnimationFrame(done)) }
    await until(() => whole)
    const before = { drawn: shown.filter(({ visible }) => visible).length, lights: lights.filter((px) => px <= 3).length }
    paint()
    await until(() => canvas.ariaBusy === 'false')
    await until(() => shown.some(({ visible }) => visible))
    const after = shown.filter(({ visible }) => visible).length
    shape.close()
    return { before, after: after > 0 }
  }, company.answers.tasks)
  expect(seen).toEqual({ before: { drawn: 0, lights: 5 }, after: true })
})

test('after a pause the wheel goes on to the same planet', async ({ company, page }) => {
  await company.open()
  await enter(page)
  const words = await middle(page, '.space-title[data-task="T-0003"]')
  await page.mouse.move(words.x, words.y)
  for (let i = 0; i < 60; i++) {
    // By then the planet is on its way to the middle, and nothing is at the pointer.
    if (i === 6) await page.waitForTimeout(600)
    await page.mouse.wheel(0, -60)
  }
  await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).toHaveCount(1)
  await expect(seen(page, 'T-0003')).toBeVisible()
})

// Break: leave the listener for `toggle` out of space.js: with still planets the words stay away.
test('the words that the window of the view covered are back once it closes', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await company.open()
  await enter(page)
  await expect(seen(page, 'T-0003')).toBeVisible()
  await page.evaluate(() => {
    const all = new CSSStyleSheet()
    all.replaceSync('#sight:popover-open { inset: 0 !important; width: 100vw !important; height: 100vh !important }')
    document.adoptedStyleSheets = [all]
  })
  await page.locator('#eye').click()
  await expect(seen(page, 'T-0003')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(seen(page, 'T-0003')).toBeVisible()
})

const state = (page: Page) => page.evaluate(() => history.state as unknown)
const sun = (page: Page) => page.locator('.space-sun:not(.space-unseen)')

/** The space with planets alone, without motion, and the keyboard in it. */
async function steps(company: Parameters<typeof plain>[0], page: Page, address?: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  plain(company)
  await company.open(address)
  await page.evaluate(drawNothing)
  await page.locator('.space-sky').focus()
}

// Break: leave `returned` out of what main.js gives the space.
test('Z and Escape take the step of the way closer away', async ({ company, page }) => {
  await steps(company, page)
  await expect(sun(page)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(sun(page)).toHaveCount(0)
  expect(await state(page)).toEqual({ inside: true })
  await page.keyboard.press('z')
  await expect(sun(page)).toBeVisible()
  await expect.poll(() => state(page)).toBeNull()
  await page.keyboard.press('Tab')
  await expect(sun(page)).toHaveCount(0)
  // The first steps out of the planet, the last shows the whole.
  await expect(async () => {
    await page.keyboard.press('Escape')
    expect(await state(page)).toBeNull()
  }).toPass()
  await expect(sun(page)).toBeVisible()
})

// Break: leave `returned()` out of `enter`.
test('a page loaded anew begins with the whole, and no step is left', async ({ company, page }) => {
  await steps(company, page)
  await expect(sun(page)).toBeVisible()
  await page.keyboard.press('Tab')
  expect(await state(page)).toEqual({ inside: true })
  await page.reload()
  await expect(sun(page)).toBeVisible()
  await expect.poll(() => state(page)).toBeNull()
})

// Break: leave `went()` out of `drawCard`.
test('"back" closes a card that was opened from the whole, and then shows the whole again', async ({ company, page }) => {
  await steps(company, page)
  await expect(sun(page)).toBeVisible()
  await title(page, 'T-0003').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('dialog.card')).toBeVisible()
  await expect(sun(page)).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('dialog.card')).toBeHidden()
  await expect(sun(page)).toHaveCount(0)
  await page.goBack()
  await expect(sun(page)).toBeVisible()
})

// Break: in systems.js, hand `returned` on as it is.
test('the way into a big task is one step, which "back" and Escape each undo', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const [task] = company.answers.tasks!.tasks
  task!.filled = { done: 0, all: 30 }
  await company.open()
  await page.evaluate(drawNothing)
  for (const out of [() => page.goBack(), () => page.keyboard.press('Escape')]) {
    await title(page, task!.id).press('Enter')
    await expect(title(page, task!.id)).toBeHidden()
    expect(await state(page)).toEqual({ inside: task!.id })
    await out()
    await expect(title(page, task!.id)).toBeAttached()
    await expect.poll(() => state(page)).toBeNull()
  }
})

// Breaks: in inner.js, tell of the way in once the pieces came; or in main.js, leave `shape.whole` out of `popstate`.
test('"back" before the pieces of a big task come stays in the space, and they open nothing later', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const [task] = company.answers.tasks!.tasks
  task!.filled = { done: 0, all: 30 }
  let come = () => {}
  company.held['page.rows'] = new Promise((done) => { come = done })
  await company.open('/#waits')
  await page.evaluate(() => { location.hash = '#shape' })
  await page.evaluate(drawNothing)
  await title(page, task!.id).press('Enter')
  await expect(page.locator('.space-comes')).toBeVisible()
  await page.goBack()
  expect(new URL(page.url()).hash).toBe('#shape')
  await expect(page.locator('.space-comes')).toBeHidden()
  const came = page.waitForResponse(/rows/)
  come()
  await came
  await expect(title(page, task!.id)).toBeVisible()
  await expect(page.locator(`.space-title[data-task^="${task!.id}/"]`)).toHaveCount(0)
  expect(await state(page)).toBeNull()
  await page.goBack()
  expect(new URL(page.url()).hash).toBe('#waits')
})

// Break: in `popstate`, leave out what follows `if (far)`.
test('a page loaded anew in another view leads back into the big task he was in', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(drawNothing)
  const [task] = company.answers.tasks!.tasks
  task!.filled = { done: 0, all: 30 }
  const pieces = page.locator(`.space-title[data-task^="${task!.id}/"]`)
  await company.open()
  await title(page, task!.id).press('Enter')
  await expect(pieces.first()).toBeAttached()
  await page.evaluate(() => { location.hash = '#waits' })
  await expect.poll(() => state(page)).toBeNull()
  await page.reload()
  await expect(page.locator('#waits')).toBeVisible()
  await page.goBack()
  await expect(pieces.first()).toBeAttached()
  await expect.poll(() => state(page)).toEqual({ inside: task!.id })
  await page.goBack()
  await expect(title(page, task!.id)).toBeAttached()
  await expect(pieces).toHaveCount(0)
  expect(await state(page)).toBeNull()
})

// Breaks: in `popstate`, leave out `shape.into`; or `history.back()` after it.
test('"forward" leads into the big task again, and to a planet it adds no step', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const [task] = company.answers.tasks!.tasks
  task!.filled = { done: 0, all: 30 }
  const pieces = page.locator(`.space-title[data-task^="${task!.id}/"]`)
  await company.open('/#waits')
  await page.evaluate(() => { location.hash = '#shape' })
  await page.evaluate(drawNothing)
  await title(page, task!.id).press('Enter')
  await expect(pieces.first()).toBeAttached()
  await page.goBack()
  await expect(pieces).toHaveCount(0)
  await page.goForward()
  await expect(pieces.first()).toBeAttached()
  expect(await state(page)).toEqual({ inside: task!.id })
  await page.goBack()
  await expect(pieces).toHaveCount(0)
  await expect(sun(page)).toBeVisible()
  await page.locator('.space-sky').focus()
  await page.keyboard.press('Tab')
  await expect(sun(page)).toHaveCount(0)
  await page.goBack()
  await expect(sun(page)).toBeVisible()
  await page.evaluate(() => history.forward())
  await page.waitForTimeout(300)
  await expect.poll(() => state(page)).toBeNull()
  await expect(sun(page)).toBeVisible()
  await page.goBack()
  expect(new URL(page.url()).hash).toBe('#waits')
})

// Break: in `popstate`, ask `shape.away` in place of `far`: on the flight home he still stands elsewhere.
test('"forward" on the flight back to the whole leads into the big task again', async ({ company, page }) => {
  const [task] = company.answers.tasks!.tasks
  task!.filled = { done: 0, all: 30 }
  const pieces = page.locator(`.space-title[data-task^="${task!.id}/"]`)
  await company.open()
  await page.evaluate(drawNothing)
  await title(page, task!.id).press('Enter')
  await expect(pieces.first()).toBeAttached()
  await expect(sun(page)).toBeVisible()
  // Closer to a piece, so that the way home is a flight.
  await page.locator('.space-sky').focus()
  await page.keyboard.press('Tab')
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    addEventListener('popstate', () => history.forward(), { once: true })
    history.back()
  })
  await expect.poll(() => state(page)).toEqual({ inside: task!.id })
  await expect(pieces.first()).toBeAttached()
})

// The card stands beside the space only in a wide window.
test.describe('beside a card', () => {
  test.use({ viewport: { width: 1200, height: 700 } })

  // Break: in `went`, push the step on top of the card.
  test('a way closer beside a card that a link opened is undone after the card', async ({ company, page }) => {
    await steps(company, page, '/#task/T-0003')
    await expect(page.locator('dialog.card')).toBeVisible()
    await page.locator('.space-sky').focus()
    await page.keyboard.press('Tab')
    await expect.poll(() => state(page)).toEqual({ card: true, inside: true })
    await page.goBack()
    await expect(page.locator('dialog.card')).toBeHidden()
    await expect(sun(page)).toHaveCount(0)
    await page.goBack()
    await expect(sun(page)).toBeVisible()
  })

  // Break: leave `owed` out of `popstate`.
  for (const [by, path] of [['a link', '/#task/T-0003'], ['a press', '/']] as const)
    test(`a way closer while a page of a card that ${by} opened is read is undone after the card`, async ({ company, page }) => {
      await steps(company, page, path)
      const card = page.locator('dialog.card')
      if (by === 'a press') await page.evaluate(() => {
        history.pushState({ card: true }, '', '#task/T-0003')
        dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
      })
      await card.getByRole('button', { name: 'Open Status' }).click()
      await expect(card.locator('.page')).toBeVisible()
      await page.locator('.space-sky').focus()
      await page.keyboard.press('Tab')
      await expect(sun(page)).toHaveCount(0)
      await page.goBack()
      await expect(card.locator('.page')).toBeHidden()
      await expect(card).toBeVisible()
      await expect.poll(() => state(page)).toEqual({ card: true, inside: true })
      await page.goBack()
      await expect(card).toBeHidden()
      await expect(sun(page)).toHaveCount(0)
      await page.goBack()
      await expect(sun(page)).toBeVisible()
    })

  // Break: leave `undone` out of `popstate`.
  test('Z beside a card leaves no step under it', async ({ company, page }) => {
    await steps(company, page)
    await expect(sun(page)).toBeVisible()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page.locator('dialog.card')).toBeVisible()
    await page.locator('.space-sky').focus()
    await page.keyboard.press('z')
    await expect(sun(page)).toBeVisible()
    await page.goBack()
    await expect(page.locator('dialog.card')).toBeHidden()
    await expect.poll(() => state(page)).toBeNull()
  })
})

// Breaks, each in turn, in keys.js: let Tab go to any task; leave `closest('button, a')` out of Enter; answer Tab with
// nothing that waits; let Enter open the last one that Tab came to, marked or not. Or, in space.js, let `whole` keep the mark.
test('Tab goes to the next one that waits, Enter opens it, and Z shows the whole again', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  plain(company)
  await company.open()
  await page.evaluate(drawNothing)
  await page.locator('.space-sky').focus()
  const cards = page.locator('.space-title[data-task]:not(.space-unseen)')
  // No names by themselves.
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect(cards).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(cards).toHaveCount(1)
  const first = await cards.getAttribute('data-task')
  await page.keyboard.press('Tab')
  await expect(cards).not.toHaveAttribute('data-task', first!)
  const second = await cards.getAttribute('data-task')
  await page.keyboard.press('Shift+Tab')
  await expect(cards).toHaveAttribute('data-task', first!)
  await page.keyboard.press('Enter')
  await expect(page.locator('dialog.card')).toBeVisible()
  await expect.poll(() => new URL(page.url()).hash).toContain(first!)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.card')).toBeHidden()
  // Enter on a button is that button's own.
  await title(page, second!).focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => new URL(page.url()).hash).toContain(second!)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.card')).toBeHidden()
  await page.locator('.space-sky').focus()
  const away = page.url()
  for (const home of ['z', 'Home']) {
    await page.keyboard.press('Tab')
    await expect(cards).toHaveCount(1)
    await page.keyboard.press(home)
    await expect(cards).toHaveCount(0)
    // Enter opens only what is marked.
    await page.keyboard.press('Enter')
    await expect(page.locator('dialog.card')).toBeHidden()
    expect(page.url()).toBe(away)
  }
  await names(page)
  await expect(cards).toHaveCount(5)
  await page.keyboard.up('v')
  await expect(cards).toHaveCount(0)
})

// Break: set `inside` in `went` of main.js before it looks for an open card.
test('a card beside the space that closes leaves the view where Tab brought it', async ({ company, page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  plain(company)
  await company.open()
  await enter(page)
  await title(page, 'T-0002').focus()
  await page.keyboard.up('v')
  await page.keyboard.press('Enter')
  const card = page.locator('dialog.card')
  await expect(card).toBeVisible()
  expect(await card.evaluate((one) => one.matches(':modal'))).toBe(false)
  await page.locator('.space-sky').focus()
  await page.keyboard.press('Tab')
  const sun = page.locator('.space-sun:not(.space-unseen)')
  await expect(sun).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
  await rest(page)
  await expect(sun).toHaveCount(0)
})

// Breaks, each in turn: in seats.js let every card be tall; in space.js leave `first(one) ||` out of what a card says.
test('a card says how its task stands where that has room, and the one under the pointer always does', async ({ company, page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  const { tasks } = company.answers.tasks!
  const [one] = tasks
  // Short names, so that each finds room for its card, whatever the letters of the machine.
  tasks.push(...Array.from({ length: 35 }, (_, i) => ({ ...one!, id: `T-${1000 + i}`, title: `${i}`, orbit: (['now', 'next', 'later'] as const)[i % 3]! })))
  await company.open()
  await enter(page)
  const cards = page.locator('.space-title[data-task]:not(.space-unseen)')
  // No second line takes another card's place.
  await expect(cards).toHaveCount(40)
  const boxes = await cards.evaluateAll((all) => all.map((card) => ({ ...(card.getBoundingClientRect().toJSON() as DOMRect), says: card.lastElementChild!.textContent })))
  const said = boxes.filter(({ says }) => says)
  expect(said.length).toBeGreaterThan(18)
  expect(Math.max(...boxes.map(({ height }) => height))).toBeLessThan(36)
  expect(boxes.filter((a) => boxes.some((b) => a !== b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))).toEqual([])
  await page.screenshot({ path: info.outputPath('facts.png') })
  const short = cards.filter({ has: page.locator('small:empty') })
  const id = await short.first().getAttribute('data-task')
  const { x, y, height } = (await title(page, id!).boundingBox())!
  await page.mouse.move(x - BESIDE, y + height / 2)
  await expect(title(page, id!)).toContainText('\u00b7')
})

test('a drag and a held key fly, and the space is seen from below', async ({ company, page }) => {
  await company.open()
  await enter(page)
  const sun = async () => (await page.locator('.space-sun').boundingBox())!
  const sky = (await page.locator('.space-sky').boundingBox())!
  const from = { x: sky.x + 40, y: sky.y + sky.height - 90 }
  const drag = async (right: number, down: number) => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + right, from.y + down, { steps: 4 })
    await page.mouse.up()
  }
  const before = await sun()
  await drag(120, 0)
  await expect.poll(async () => Math.abs((await sun()).x - before.x - 120)).toBeLessThan(12)
  await page.keyboard.down('d')
  await expect.poll(async () => (await sun()).x).toBeLessThan(before.x)
  await page.keyboard.up('d')
  await page.keyboard.press('0')
  await expect.poll(async () => Math.abs((await sun()).x - before.x)).toBeLessThan(3)
  // From below, what stood lowest stands highest.
  const ids = ['T-0001', 'T-0002', 'T-0003', 'T-0004', 'T-0005']
  const down = async (id: string) => (await title(page, id).boundingBox())!.y - (await sun()).y
  const downs = await Promise.all(ids.map(down))
  const lowest = ids[downs.indexOf(Math.max(...downs))]
  await page.keyboard.down('Shift')
  for (let i = 0; i < 3; i++) await drag(0, -300)
  await page.keyboard.up('Shift')
  await expect.poll(() => down(lowest)).toBeLessThan(-60)
})

test('a key that is let go under Cmd stops', async ({ company, page }) => {
  await company.open()
  await enter(page)
  // Both keys go down in the page: a slow machine would send the second one once the sun is far away.
  await page.evaluate(async () => {
    const x = () => document.querySelector('.space-sun')!.getBoundingClientRect().x
    const key = (code: string, more = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, ...more }))
    const before = x()
    key('KeyD', { key: 'd' })
    while (x() > before - 20) await new Promise(requestAnimationFrame)
    key('MetaLeft', { key: 'Meta', metaKey: true })
    // Flying on, he stands still only at the end of the space, with the sun far out of the picture.
    for (let last = x(), still = 0; still < 10;) {
      await new Promise(requestAnimationFrame)
      still = x() === last ? still + 1 : 0
      last = x()
    }
  })
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
})

test('one finger turns the space, two shift it and come closer', async ({ browserName, company, page }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test put two fingers down')
  await company.open()
  await enter(page)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  const sky = (await page.locator('.space-sky').boundingBox())!
  const low = sky.y + sky.height - 120
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]) => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x: sky.x + x, y, id })) })
  }
  const at = (selector: string) => middle(page, selector)
  const apart = async () => {
    const [sun, planet] = [await at('.space-sun'), await at('.space-title[data-task="T-0002"]')]
    return { x: planet.x - sun.x, y: planet.y - sun.y }
  }
  const [sun, before] = [await at('.space-sun'), await apart()]
  await touch('touchStart', [200, low])
  for (let i = 1; i <= 8; i++) await touch('touchMove', [200 + i * 30, low])
  await touch('touchEnd')
  await expect.poll(async () => Math.hypot((await apart()).x - before.x, (await apart()).y - before.y)).toBeGreaterThan(40)
  // Its words may change their side; a shift would carry it the finger's 240.
  const turned = await at('.space-sun')
  expect(Math.abs(turned.x - sun.x)).toBeLessThan(120)
  // A finger on a card would press that.
  await page.keyboard.up('v')
  await touch('touchStart', [400, low], [500, low])
  for (let i = 1; i <= 8; i++) await touch('touchMove', [400 + i * 12, low], [500 + i * 12, low])
  await touch('touchEnd')
  await expect.poll(async () => (await at('.space-sun')).x - turned.x).toBeGreaterThan(60)
  await touch('touchStart', [400, low], [500, low])
  for (let i = 1; i <= 8; i++) await touch('touchMove', [400 - i * 18, low], [500 + i * 18, low])
  await touch('touchEnd')
  await names(page)
  await expect.poll(() => page.locator('.space-title[data-task]:not(.space-unseen)').count()).toBeLessThan(5)
})

// Break, in hands.js: leave a finger on a button out of `fingers`.
test('two fingers zoom also where the first lies on the sun\'s number, and one alone still presses it', async ({ company, page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium takes fingers over its protocol')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await company.open()
  await enter(page)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) })
  const planet = page.locator('.space-title[data-task="T-0002"]')
  const away = async () => {
    const [sun, other] = [await middle(page, '.space-sun'), (await planet.boundingBox())!]
    return Math.hypot(other.x - sun.x, other.y - sun.y)
  }
  const [before, { x, y }] = [await away(), await middle(page, '.space-sun')]
  await touch('touchStart', [x, y])
  await touch('touchStart', [x, y], [x + 60, y])
  for (let i = 1; i <= 8; i++) await touch('touchMove', [x - i * 4, y], [x + 60 + i * 4, y])
  await touch('touchEnd')
  await expect.poll(async () => (await away()) / before).toBeGreaterThan(1.5)
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  const at = await middle(page, '.space-sun')
  await touch('touchStart', [at.x, at.y])
  await touch('touchEnd')
  // The press flies to the planet that waits, away from the sun.
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveCount(0)
})

test('with nothing that waits Tab reaches every task, and Enter opens it', async ({ company, page }) => {
  plain(company)
  company.answers.waits!.items = []
  company.answers.waits!.blockers = []
  await company.open()
  await enter(page)
  await title(page, 'T-0001').focus()
  for (const id of ['T-0002', 'T-0003', 'T-0004', 'T-0005']) {
    await tab(page)
    await expect(title(page, id)).toBeFocused()
  }
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Choir plan' })).toBeVisible()
})

// Breaks, each in turn, in space.js: call `limits` in place of `settle` in `resize`; leave `fresh()` out of `steer.whole`.
test('a window that is dragged wider is measured once, when it holds still, or as he asks for the whole', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await company.open()
  // The page's own file, with a count of how often it measures.
  await page.route(({ pathname, search }) => pathname === '/space/seats.js' && !search, (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `export * from '/space/seats.js?own'
      import { measure as own } from '/space/seats.js?own'
      export const measure = (...all) => { window.measures = (window.measures ?? 0) + 1; return own(...all) }`,
  }))
  await page.reload()
  await enter(page)
  await page.clock.runFor(1000)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const measures = () => page.evaluate(() => (window as unknown as { measures: number }).measures)
  const drag = async (from: number) => {
    for (let width = from; width < from + 200; width += 20) {
      await page.setViewportSize({ width, height: 600 })
      await expect.poll(() => page.locator('.space-sky').evaluate((sky) => sky.clientWidth === innerWidth && sky.querySelector('canvas')!.clientWidth === innerWidth)).toBe(true)
      await page.clock.runFor(50)
    }
  }
  const before = await measures()
  expect(before).toBeGreaterThan(0)
  await drag(920)
  expect(await measures()).toBe(before)
  await page.clock.runFor(1000)
  expect(await measures()).toBe(before + 1)
  await drag(700)
  await page.keyboard.press('z')
  expect(await measures()).toBe(before + 2)
  await page.clock.runFor(1000)
  expect(await measures()).toBe(before + 2)
})

// Breaks, each in turn, in space.js: put the cards of `first` before `spots`; make `ASIDE` `[0]`; or, in titles.js, leave
// `whole` out of what a measure is kept for.
test('the card of the planet he points at covers no sign of another', async ({ company, page }) => {
  const answer = company.answers.tasks!
  const blockers = answer.tasks.find(({ blockers }) => blockers.length)!.blockers
  answer.tasks = Array.from({ length: 40 }, (_, i) => ({ ...answer.tasks[i % 5]!, id: `T-${1000 + i}`, blockers }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await company.open()
  await page.evaluate(drawNothing)
  await expect(page.locator('.space-mark:not(.space-unseen)')).toHaveCount(40)
  const covered = await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done))
    const box = (one: Element) => one.getBoundingClientRect()
    const sky = document.querySelector('.space-sky')!
    const found: string[] = []
    for (const mark of document.querySelectorAll('.space-mark')) {
      const { right, bottom } = box(mark)
      const at = { clientX: right + 6, clientY: bottom + 3, bubbles: true, pointerType: 'mouse' }
      sky.dispatchEvent(new PointerEvent('pointermove', at))
      for (let i = 0; i < 4; i++) await frame()
      const card = document.querySelector('.space-title.space-all:not(.space-unseen)')
      if (!card) { found.push('no card'); continue }
      const own = box(card)
      for (const other of document.querySelectorAll('.space-mark')) {
        const it = box(other)
        if (own.left < it.right && it.left < own.right && own.top < it.bottom && it.top < own.bottom) found.push(card.textContent!)
      }
    }
    return found
  })
  expect(covered).toEqual([])
})

// Breaks, each in turn: leave `waits`, `store` or `mail` out of `letters` in reading.js; leave `one.asks` out of `unread` in space.js.
test('a letter stands at a planet with something unread, until he has read it or something waits on him there', async ({ company, page }) => {
  const mail = (...tasks: string[]) => { company.answers.mail = { tasks: tasks.map((task) => ({ task, unread: 2, rows: [] })) } }
  const asks = new Set(waiting(company.answers.waits).map(({ task }) => task))
  const all = company.answers.tasks!.tasks.map(({ id }) => id)
  const red = all.find((id) => asks.has(id))!
  const [one, other] = all.filter((id) => !asks.has(id))
  mail(red, one!, other!)
  await company.open()
  await enter(page)
  const letters = page.getByRole('img', { name: '2 new to read' })
  await expect(letters).toHaveCount(2)
  // A talk read to its end moves the mark of what waits.
  mail(red, one!)
  company.move('waits')
  await expect(letters).toHaveCount(1)
  mail(red, one!, other!)
  company.move('mail')
  await expect(letters).toHaveCount(2)
  mail(red, other!)
  company.move('store')
  await expect(letters).toHaveCount(1)
})

test('a new answer changes a planet and leaves the view', async ({ company, page }) => {
  await company.open()
  await enter(page)
  company.answers.tasks!.tasks[0].filled = { done: 19, all: 25 }
  company.answers.tasks!.tasks.pop()
  company.move('prs')
  await expect(title(page, 'T-0001')).toHaveAccessibleName(/76 percent done/)
  await expect(title(page, 'T-0005')).toHaveCount(0)
  for (const id of ['T-0001', 'T-0002', 'T-0003', 'T-0004']) await expect(seen(page, id)).toBeVisible()
})

test('a planet that went and came back is painted again', async ({ company, page }) => {
  plain(company)
  await company.open()
  const painted = await page.evaluate(async (tasks) => {
    const [{ space }, { plain }] = await Promise.all(['/space/space.js', '/space/look/plain.js'].map((file) => import(file)))
    let count = 0
    const planet = (of: object) => ({ ...plain.planet(of), paint: async () => { count++ } })
    const place = document.body.appendChild(document.createElement('div'))
    const sky = (of: object) => ({ ...plain.sky(of), paint: undefined })
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, planet, sky })
    const after: number[] = []
    for (const answer of [tasks, tasks, undefined, tasks]) {
      shape.update({ tasks: answer })
      while (place.querySelector('canvas')!.ariaBusy === 'true') await new Promise((done) => setTimeout(done))
      after.push(count)
    }
    shape.close()
    return after
  }, company.answers.tasks)
  expect(painted).toEqual([5, 5, 5, 10])
})

// Break: close the planets of the system he leaves, let the way back forget them, or keep the planet of a task that ended.
test('the way into a system and out of it paints no planet anew', async ({ company, page }) => {
  plain(company)
  await company.open()
  const seen = await page.evaluate(async (tasks) => {
    const [{ space }, { plain }] = await Promise.all(['/space/space.js', '/space/look/plain.js'].map((file) => import(file)))
    let [painted, closed] = [0, 0]
    const planet = (of: object) => {
      const one = plain.planet(of)
      return { ...one, paint: async () => { painted++ }, close: () => { closed++; one.close() } }
    }
    const place = document.body.appendChild(document.createElement('div'))
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, planet, system: undefined })
    const inner = { tasks: tasks!.tasks.slice(0, 2).map((task: object, nth: number) => ({ ...task, id: `Piece ${nth}` })), unread: 0 }
    const after: number[][] = []
    const fewer = { ...tasks, tasks: tasks!.tasks.slice(1) }
    for (const parts of [{ tasks }, { tasks: inner, system: 'one' }, { tasks }, { tasks: inner, system: 'one' }, { tasks: fewer }, { tasks }]) {
      shape.update(parts)
      while (place.querySelector('canvas')!.ariaBusy === 'true') await new Promise((done) => setTimeout(done))
      after.push([painted, closed])
    }
    shape.close()
    return { after, left: painted - closed }
  }, company.answers.tasks)
  // A task that ended while he was in the system lets go of its planet.
  expect(seen).toEqual({ after: [[5, 0], [7, 0], [7, 0], [7, 0], [7, 1], [8, 1]], left: 0 })
})

// Breaks: keep the planets of each system he was in; keep a system as it was drawn while its task has more pieces.
test('five systems later the space keeps the planets of the company and of one system', async ({ company, page }) => {
  plain(company)
  await company.open()
  const seen = await page.evaluate(async (tasks) => {
    const [{ space }, { plain }] = await Promise.all(['/space/space.js', '/space/look/plain.js'].map((file) => import(file)))
    let open = 0
    const drawn: number[] = []
    const planet = (of: object) => {
      const one = plain.planet(of)
      open++
      return { ...one, close: () => { open--; one.close() } }
    }
    const system = (of: { pieces: number }) => {
      drawn.push(of.pieces)
      return planet({ ...of, radius: 60 })
    }
    const place = document.body.appendChild(document.createElement('div'))
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, planet, system })
    const [first, ...rest] = tasks!.tasks
    const company = (all: number) => ({ ...tasks, tasks: [{ ...first, filled: { done: 0, all } }, ...rest.map((task: object) => ({ ...task, filled: undefined }))] })
    const inside = (of: string) => ({ tasks: rest.slice(0, 2).map((task: object, nth: number) => ({ ...task, id: `${of} ${nth}`, filled: undefined })), unread: 0 })
    const after: number[] = []
    const show = async (parts: object) => {
      shape.update(parts)
      while (place.querySelector('canvas')!.ariaBusy === 'true') await new Promise((done) => setTimeout(done))
      after.push(open)
    }
    await show({ tasks: company(30) })
    for (const one of ['a', 'b', 'c', 'd', 'e']) await show({ tasks: inside(one), system: one })
    await show({ tasks: company(30) })
    const same = [...drawn]
    await show({ tasks: inside('e'), system: 'e' })
    await show({ tasks: company(60) })
    shape.close()
    return { after, same, drawn, open }
  }, company.answers.tasks)
  // Straight from one system into the next he may still turn back.
  expect(seen).toEqual({ after: [5, 7, 9, 9, 9, 9, 7, 7, 7], same: [30], drawn: [30, 60], open: 0 })
})

// Break: leave `z-index` out of `.space-sun`.
test('no mark stands over the number that waits', async ({ company, page }) => {
  await company.open()
  await enter(page)
  const sun = await middle(page, '.space-sun')
  const top = await page.locator('.space-sun').evaluate((it, { x, y }) => {
    const mark = document.querySelector<HTMLElement>('.space-mark')!.cloneNode(true) as HTMLElement
    it.parentElement!.append(mark)
    mark.hidden = false
    mark.classList.remove('space-unseen')
    Object.assign(mark.style, { transform: 'none', left: `${it.getBoundingClientRect().x}px`, width: '20rem', height: '100%', pointerEvents: 'auto' })
    return document.elementsFromPoint(x, y).findIndex((one) => it.contains(one)) < document.elementsFromPoint(x, y).indexOf(mark)
  }, sun)
  expect(top).toBe(true)
})

test('what happened to the tasks and what was decided is read in 3D alone, and only as it moved', async ({ company, page }) => {
  company.missing = { files: ['space/space.js'], told: true }
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  const before = company.reads()
  for (const read of ['day', 'page.decisions', 'notes']) expect(before).not.toContain(read)
  expect(company.queries['page.stream']).toMatch(/topics=table%2Cstaff%2Cmail%2Cswitches%2Cmessages&/)
  company.missing = null
  await page.reload()
  await enter(page)
  const all: string[] = []
  const past = () => (all.push(...company.reads()), [...new Set(all)].filter((read) => !before.includes(read)).toSorted())
  await expect.poll(past).toEqual(['day', 'notes', 'page.decisions'])
  await expect.poll(() => new URLSearchParams(company.queries['page.stream']).get('topics')).toBe('table,staff,mail,switches,messages,day,notes')
  company.reads()
  const later = new Set<string>()
  company.answers.traffic!.messages.pop()
  company.move('mail')
  // The ask from before the space stood is answered too, though nobody hears it.
  await expect.poll(() => [...company.reads().reduce((all, read) => all.add(read), later)]).toEqual(['messages'])
})

// Break: put the name at a share of `MEMBER`.
test('a name stands below the lowest part of its member', async ({ company, page }) => {
  await company.open()
  const below = await page.evaluate(async () => {
    const names = '/space/names.js'
    const { names: named }: typeof import('../page/space/names.js') = await import(names)
    const V = { eye: { near: 0.1 }, size: { w: 900, h: 900 }, room: { left: 0, right: 0 }, seen: () => ({ x: 450, y: 450, deep: 50, unit: 20 }) }
    const at = { x: 0, y: 0, z: 0 }
    const [title] = named(document.body)([{ name: 'dev-1', at, reach: 3 }], V as never)
    return title!.spots.find(({ up }) => up === 0)!.y
  })
  expect(below).toBeGreaterThanOrEqual(450 + 3 * 20)
})

// Break: round the emblem's place, or leave out `zIndex`.
test('an emblem moves as its member does, behind the emblem of a nearer one', async ({ company, page }) => {
  await company.open()
  const [steps, order, gone] = await page.evaluate(async () => {
    const file = '/space/signs.js'
    const { signs }: typeof import('../page/space/signs.js') = await import(file)
    const V = { eye: { near: 0.1 }, size: { w: 900, h: 900 }, seen: ({ x, y, z }: { x: number, y: number, z: number }) => ({ x, y, deep: z, unit: 20 }) }
    const layer = document.body.appendChild(document.createElement('div'))
    const draw = signs(layer)
    const one = (name: string, x: number, z: number) => ({ name, at: { x, y: 400, z }, sign: 'crown', rests: false, close: 0 })
    draw([one('a', 400, 50)], V as never, [])
    const moves = layer.firstElementChild as HTMLElement
    const left = () => Number(/translate\(([-\d.]+)px/.exec(moves.style.transform)![1])
    const places = [400, 400.3, 400.6, 401.1].map((x) => {
      draw([one('a', x, 50), one('b', 410, 40)], V as never, [])
      return left() - x
    })
    const order = [...layer.children].map((sign) => Number((sign as HTMLElement).style.zIndex))
    draw([one('b', 410, 40)], V as never, [])
    return [places.map((place) => place - places[0]!), order, layer.childElementCount]
  })
  for (const step of steps) expect(Math.abs(step)).toBeLessThan(0.01)
  expect(new Set(order)).toEqual(new Set([-1, -2]))
  expect(gone).toBe(1)
})

// Breaks: give every emblem one size, or leave `lies` out.
test('an emblem is small from far, and gives way to a sign or a word', async ({ company, page }) => {
  await company.open()
  await page.addStyleTag({ url: '/space.css' })
  const [far, close, free, covered] = await page.evaluate(async () => {
    const file = '/space/signs.js'
    const { signs }: typeof import('../page/space/signs.js') = await import(file)
    const layer = document.body.appendChild(document.createElement('div'))
    const draw = signs(layer)
    const member = { name: 'a', at: { x: 0, y: 0, z: 0 }, sign: 'crown', rests: false, close: 0 }
    /** Its side where a length of 1 is `unit` px. */
    const at = (unit: number, written: { x: number, y: number, right: number, bottom: number }[] = []) => {
      draw([member], { eye: { near: 0.1 }, size: { w: 900, h: 900 }, seen: () => ({ x: 450, y: 450, deep: 50, unit }) } as never, written)
      const sign = layer.firstElementChild!
      return { wide: sign.getBoundingClientRect().width, unseen: sign.classList.contains('space-unseen') }
    }
    return [at(0.3), at(5), at(0.3, [{ x: 460, y: 440, right: 480, bottom: 460 }]), at(0.3, [{ x: 454, y: 440, right: 480, bottom: 460 }])]
  })
  expect(far!.wide).toBeCloseTo(12)
  expect(close!.wide).toBeCloseTo(16)
  expect([free!.unseen, covered!.unseen]).toEqual([false, true])
})

// Breaks: write the names at all times, or never; or leave out those at the planet pointed at.
test('the members have their names while the cards are asked for, and those at a planet while it is pointed at', async ({ company, page }) => {
  await company.open()
  await enter(page)
  const names = page.locator('.space-name')
  await expect(page.locator('.space-name:not(.space-unseen)').first()).toBeVisible()
  await expect(page.locator('.space-sign').first()).toBeAttached()
  const planets = await Promise.all(company.answers.tasks!.tasks.map(({ id }) => planet(page, id)))
  await page.keyboard.up('v')
  await expect(names).toHaveCount(0)
  // Attached, not seen: a name may find no room.
  await expect(async () => {
    const named = async (at: { x: number, y: number }) => {
      await page.mouse.move(at.x, at.y)
      return names.first().waitFor({ state: 'attached', timeout: 2_000 }).then(() => true, () => false)
    }
    for (const at of planets) if (await named(at)) return
    throw new Error('no planet names its members')
  }).toPass({ timeout: 30_000 })
})

test('a member flies to the task whose row it takes', async ({ company, page }) => {
  await company.open()
  const { tasks: tasks, members: members } = company.answers
  const states = await page.evaluate(async (parts) => {
    const files = ['/space/space.js', '/space/look/plain.js', '/three/three.js']
    const [{ space }, { plain }, { Group }] = await Promise.all(files.map((file) => import(file)))
    // A picture each tenth of a second of its own time, as fast as they are drawn: a member may wait 20 s for its ring to lead the right way.
    let now = performance.now()
    const later = window.setTimeout.bind(window)
    window.requestAnimationFrame = (draw) => later(() => draw((now += 100)))
    window.setTimeout = ((then: () => void) => later(then)) as typeof window.setTimeout
    const seen = new Set<string>()
    let pictures = 0
    const frame = (fliers: { name: string, state: string }[]) => {
      pictures++
      for (const { name, state } of fliers) if (name === 'dev-1') seen.add(state)
      return fliers.map(() => 0)
    }
    const flock = () => ({ object: new Group(), frame, close() {} })
    const place = document.body.appendChild(document.createElement('div'))
    place.style.cssText = 'position:fixed;width:200px;height:120px'
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, flock })
    const moves = { asks: [], messages: [], more: false }
    shape.update(parts)
    shape.live({ day: { events: [], next: null, unread: 0 }, moves })
    const until = async (over: () => boolean) => {
      while (!over()) await new Promise((done) => later(done, 10))
    }
    // The members come once they are painted.
    await until(() => seen.size > 0)
    await until(() => pictures > 5)
    const before = [...seen]
    const all = parts.tasks!.tasks
    const rows = all.flatMap((task) => {
      const its = task.rows.filter(({ owners }) => owners.includes('dev-1'))
      task.rows = task.rows.filter((row) => !its.includes(row))
      return its
    })
    all.find(({ id }) => id === 'T-0004')!.rows.push(...rows)
    parts.members!.members.find(({ name }) => name === 'dev-1')!.holds!.task = 'T-0004'
    shape.update(parts)
    const from = pictures
    await until(() => seen.has('way') || pictures > from + 250)
    shape.close()
    return [before, [...seen]]
  }, { tasks, members })
  expect(states).toEqual([['work'], ['work', 'way']])
})

// Break: let a rest go up to `PICTURES.most`.
test('at rest the whole space moves in at most 12 pictures a second, and a touch brings the full pace', async ({ company, page }) => {
  test.slow()
  await company.open()
  await page.locator('.space').waitFor()
  const { tasks: tasks, members: members, 'page.look': look } = company.answers
  const [touched, rest, again] = await page.evaluate(async (parts) => {
    const files = ['/space/space.js', '/space/look/plain.js']
    const [{ space }, { plain }] = await Promise.all(files.map((file) => import(file)))
    // The page's own space behind this one draws no more once the browser has told it that it is hidden.
    document.querySelector<HTMLElement>('.space')!.style.display = 'none'
    for (const _ of [1, 2]) await new Promise(requestAnimationFrame)
    // A picture each tenth of a second of its own time. What is kept is how long the space waits before it asks for the
    // next one: the look at whether the shaders are ready waits too, and asks for none.
    let now = performance.now()
    const later = window.setTimeout.bind(window)
    let asks = false
    window.requestAnimationFrame = (draw) => (asks = true, later(() => draw((now += 100))))
    performance.now = () => now
    let waits: number[] = []
    window.setTimeout = ((then: () => void, ms = 0) => {
      return later(() => {
        asks = false
        then()
        if (asks && ms > 0) waits.push(ms)
      })
    }) as typeof window.setTimeout
    const place = document.body.appendChild(document.createElement('div'))
    place.style.cssText = 'position:fixed;inset:0;width:1600px;height:1000px'
    // Painting waits too, so nothing is painted.
    const sky = (of: { radius: number }) => ({ ...plain.sky(of), paint: () => new Promise(() => {}) })
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, sky })
    shape.update(parts)
    shape.live({ day: { events: [], next: null, unread: 0 }, moves: { asks: [], messages: [], more: false } })
    const quickest = async (seconds: number) => {
      const [from] = [now, (waits = [])]
      while (now < from + seconds * 1000) await new Promise((done) => later(done, 5))
      return Math.round(1000 / (Math.min(...waits) + 10))
    }
    const touch = () => {
      place.querySelector('.space-sky')!.dispatchEvent(new WheelEvent('wheel', { deltaY: -1, clientX: 800, clientY: 500, cancelable: true }))
    }
    await quickest(1)
    touch()
    const touched = await quickest(5)
    await quickest(10)
    let rest = await quickest(10)
    // Its first view, taken once the browser has told its size, is a touch too. On a slow machine it comes this late.
    if (rest > 12) await quickest(10)
    if (rest > 12) rest = await quickest(10)
    touch()
    const again = await quickest(5)
    shape.close()
    return [touched, rest, again]
  }, { tasks, members, look })
  expect(touched).toBeGreaterThanOrEqual(30)
  expect(rest).toBe(12)
  expect(again).toBeGreaterThanOrEqual(30)
})

// Breaks: let `frame` of said.js want the next picture while its seconds stand; or have space.js wait for a planet that
// changes its orbit while nothing travels.
test('behind another window the space draws nothing once it stands', async ({ company, page }) => {
  company.answers['page.decisions'] = { decisions: decided, next: null, unread: 0 }
  await company.open()
  const { tasks: tasks, waits: waits, 'page.look': look } = company.answers
  const still = await page.evaluate(async (parts) => {
    const files = ['/space/space.js', '/space/look/plain.js']
    const [{ space }, { plain }] = await Promise.all(files.map((file) => import(file)))
    let now = performance.now()
    let asked = 0
    const later = window.setTimeout.bind(window)
    window.requestAnimationFrame = (draw) => (asked++, later(() => draw((now += 100))))
    performance.now = () => now
    window.setTimeout = ((then: () => void) => later(then)) as typeof window.setTimeout
    /** Whether no picture is asked for any more. */
    const stands = async () => {
      for (let i = 0; i < 40; i++) {
        const from = asked
        await new Promise((done) => later(done, 250))
        if (asked === from) return true
      }
      return false
    }
    let front = false
    document.hasFocus = () => front
    // The page may have opened its own space already, in front.
    window.dispatchEvent(new Event('blur'))
    const place = document.body.appendChild(document.createElement('div'))
    place.style.cssText = 'position:fixed;inset:0;width:1600px;height:1000px'
    const sky = (of: { radius: number }) => ({ ...plain.sky(of), paint: undefined })
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, sky })
    shape.update(parts)
    // A planet changes its orbit in the picture only once it is drawn itself.
    while (place.querySelector('canvas')!.ariaBusy !== 'false') await new Promise((done) => later(done, 5))
    const opened = await stands()
    front = true
    window.dispatchEvent(new Event('focus'))
    place.querySelector('.space-sky')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    const from = now
    while (now < from + 10_000) await new Promise((done) => later(done, 5))
    front = false
    window.dispatchEvent(new Event('blur'))
    const left = await stands()
    // The planet he is close to goes further out.
    const moved = parts.tasks!.tasks.map((task) => ({ ...task, orbit: task.orbit === 'now' ? 'later' as const : task.orbit }))
    shape.update({ ...parts, tasks: { ...parts.tasks!, tasks: moved } })
    const carried = await stands()
    shape.close()
    return { opened, left, carried }
  }, { tasks, waits, look })
  expect(still).toEqual({ opened: true, left: true, carried: true })
})

test('the members start at their tasks also when their answer comes first', async ({ company, page }) => {
  test.slow()
  await company.open()
  const { tasks: tasks, members: members } = company.answers
  const states = await page.evaluate(async ({ tasks, members }) => {
    const files = ['/space/space.js', '/space/look/plain.js', '/three/three.js']
    const [{ space }, { plain }, { Group }] = await Promise.all(files.map((file) => import(file)))
    const seen = new Set<string>()
    let pictures = 0
    const frame = (fliers: { state: string }[]) => (pictures++, fliers.map(({ state }) => (seen.add(state), 0)))
    const flock = () => ({ object: new Group(), frame, close() {} })
    const more = async (from = pictures) => {
      while (pictures < from + 3) await new Promise((done) => setTimeout(done, 20))
    }
    const place = document.body.appendChild(document.createElement('div'))
    place.style.cssText = 'position:fixed;inset:0'
    const shape = space(place, () => {}, { sight: place, over: [], beside: [], put: () => {} }, () => {}, { ...plain, flock })
    shape.update({ members })
    await more()
    shape.update({ members, tasks })
    // They come once they are painted.
    while (!seen.size) await more()
    shape.close()
    return [...seen]
  }, { tasks, members })
  expect(states).toContain('work')
  expect(states).not.toContain('way')
})

// Breaks: do not listen for the 3D that comes back; or leave the lists under the space.
test('the lists stand in while the browser has taken its 3D away', async ({ company, page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      const context = Reflect.apply(real, this, [kind, ...rest])
      if (kind === 'webgl2') Object.assign(window, { chip: context.getExtension('WEBGL_lose_context') })
      return context
    } as typeof real
  })
  const chip = (does: 'loseContext' | 'restoreContext') =>
    page.evaluate((name) => (window as unknown as { chip: WEBGL_lose_context }).chip[name](), does)
  await company.open()
  await enter(page, true)
  await chip('loseContext')
  await expect(page.locator('#shape')).toContainText('The browser has taken the 3D away for a moment')
  await expect(page.locator('#priorities').getByRole('button', { name: 'Garden shop' })).toBeVisible()
  await expect(page.locator('#eye')).toBeHidden()
  await chip('restoreContext')
  await expect(page.locator('.space-sky canvas')).toBeVisible()
  await names(page)
  await expect(seen(page, 'T-0001')).toBeVisible()
  await expect(page.locator('#priorities')).toBeHidden()
  await expect(page.locator('#eye')).toBeVisible()
})

// Break: let `ask` in pace.js ask for a picture whatever `signal` says.
test('a space whose 3D is taken away while it is being painted draws no more', async ({ company, page }) => {
  await page.addInitScript(() => {
    const real = requestAnimationFrame.bind(window)
    const counted = Object.assign(window, { pictures: 0 })
    window.requestAnimationFrame = (draws) => {
      counted.pictures++
      return real(draws)
    }
    // It draws each part in one dot first, before the first picture.
    const scissor = WebGL2RenderingContext.prototype.scissor
    WebGL2RenderingContext.prototype.scissor = function (...dot) {
      scissor.apply(this, dot)
      if (dot[2] === 1) setTimeout(() => this.getExtension('WEBGL_lose_context')?.loseContext())
    }
  })
  const pictures = () => page.evaluate(() => (window as unknown as { pictures: number }).pictures)
  await company.open()
  await expect(page.locator('#shape')).toContainText('The browser has taken the 3D away for a moment')
  await expect(page.locator('#priorities').getByRole('button', { name: 'Garden shop' })).toBeVisible()
  // Whatever was on its way has come.
  await page.waitForTimeout(1000)
  const before = await pictures()
  await page.waitForTimeout(1000)
  expect(await pictures()).toBe(before)
})

/** Has the graphics card move points of a body, each given by its attributes; `size` is a unit's length in dots. */
const moved = (page: Page, size: number, points: Record<string, number[]>[]) =>
  page.evaluate(
    async ([size, points]) => {
      const path = '/space/look/creatures/shaders.js'
      const { BODY }: typeof import('../page/space/look/creatures/shaders.js') = await import(path)
      const gl = document.createElement('canvas').getContext('webgl2')!
      const program = gl.createProgram()
      const head = `#version 300 es
#define attribute in
#define varying out
uniform mat4 projectionMatrix, modelViewMatrix;
in mat4 instanceMatrix;
in vec3 position, normal;
`
      const paint = '#version 300 es\nprecision highp float;\nout vec4 dot;\nvoid main() { dot = vec4(1.); }'
      for (const [kind, text] of [[gl.VERTEX_SHADER, head + BODY], [gl.FRAGMENT_SHADER, paint]] as const) {
        const shader = gl.createShader(kind)!
        gl.shaderSource(shader, text)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)!)
        gl.attachShader(program, shader)
      }
      gl.transformFeedbackVaryings(program, ['gl_Position', 'near'], gl.INTERLEAVED_ATTRIBS)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!)
      gl.useProgram(program)
      const same = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
      for (const name of ['projectionMatrix', 'modelViewMatrix'])
        gl.uniformMatrix4fv(gl.getUniformLocation(program, name), false, same)
      // The shader takes a body at the eye itself for a thousandth away.
      gl.uniform1f(gl.getUniformLocation(program, 'tall'), size / 1000)
      const matrix = gl.getAttribLocation(program, 'instanceMatrix')
      for (let i = 0; i < 4; i++) gl.vertexAttrib4fv(matrix + i, same.slice(i * 4, i * 4 + 4))
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer())
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, 20, gl.STREAM_READ)
      return points.map((point) => {
        for (const [name, values] of Object.entries(point)) {
          const at = gl.getAttribLocation(program, name)
          if (at >= 0) gl.vertexAttrib4fv(at, [...values, 0, 0, 0].slice(0, 4))
        }
        gl.beginTransformFeedback(gl.POINTS)
        gl.drawArrays(gl.POINTS, 0, 1)
        gl.endTransformFeedback()
        const told = new Float32Array(5)
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, told)
        const [x, y, z, , near] = told
        return { at: [x, y, z], near }
      })
    },
    [size, points] as const,
  )

const STILL = { live: [0, 0, 0, 1], self: [0, 0, 0, 0], tissue: [0, 0, 0, 0], normal: [0, 1, 0], limb: [0, 0, 0, 0] }

// Break: change one number in the last lines of `BODY`, or in `bend`.
test('the lamps of a creature move as its body does', async ({ company, page }) => {
  await company.open()
  const poses = [
    { beat: 3, start: 0.6, fold: 0.2, haste: 0.4, ask: 1, off: true },
    { beat: 47, start: 0.1, fold: 0.9, haste: 0.7, ask: 0, off: false },
  ]
  const spots = [[0.8, 0.1, -0.2], [-0.1, 0.3, 0.1], [-1.4, -0.2, 0.3]].flatMap((spot) =>
    poses.map((pose) => ({ spot: new Vector3(...spot), pose })),
  )
  const bodies = await moved(
    page,
    900,
    spots.map(({ spot, pose: { beat, fold, haste, off, ask, start } }) => ({
      ...STILL,
      position: spot.toArray(),
      live: [beat, fold, off ? haste : -haste, 1],
      self: [0, ask, start, 1.25],
    })),
  )
  for (const [i, { spot, pose }] of spots.entries()) {
    const body = new Vector3(...bodies[i].at)
    expect(body.distanceTo(spot)).toBeGreaterThan(0.01)
    expect(body.distanceTo(bend(spot.clone(), pose, 1.25))).toBeLessThan(0.0005)
  }
})

// Breaks: leave the widening out, or the fainter light.
test('a thin limb far away is as wide as a dot, and as much fainter', async ({ company, page }) => {
  await company.open()
  // A point on top of a tube through the middle; its last number is how thick the tube is.
  const tube = (thick: number) => ({ ...STILL, position: [0, thick, 0], limb: [0, 0, 0, thick] })
  const [thin, thick] = await moved(page, 50, [tube(0.004), tube(0.05)])
  expect(thin.at[1] * 50).toBeCloseTo(0.87)
  expect(thin.near).toBeCloseTo((0.004 * 50) / 0.87)
  expect(thick.at[1]).toBeCloseTo(0.05)
  expect(thick.near).toBe(1)
})

/** How red and how blue the sun is, each against the third colour. */
async function hue(page: Page) {
  // Its number stands on its edge at the upper left; the words are left out, by a script, for the page takes no foreign style.
  const { x, y, width, height } = (await page.locator('.space-sun').boundingBox())!
  const words = (visibility: 'hidden' | '') => page.locator('.space-titles').evaluate((it: HTMLElement, to) => { it.style.visibility = to }, visibility)
  await words('hidden')
  const [side, wide] = [8, 48]
  // One pixel for each point, also where the window has more.
  const picture = await page.screenshot({ clip: { x: x + width / 2, y: y + height / 2, width: wide, height: wide }, scale: 'css' })
  await words('')
  const places = [8, 16, 24, 32].map((at) => [at, at])
  return page.evaluate(async ({ from, places, side }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(from), (one) => one.charCodeAt(0))]))
    const canvas = new OffscreenCanvas(image.width, image.height)
    const paper = canvas.getContext('2d')!
    paper.drawImage(image, 0, 0)
    const means = places.map(([x, y]) => {
      const { data } = paper.getImageData(x!, y!, side, side)
      return [0, 1, 2].map((at) => data.reduce((sum, one, i) => (i % 4 === at ? sum + one : sum), 0) / (data.length / 4))
    })
    const light = (mean: number[]) => mean[0]! + mean[1]! + mean[2]!
    const [red, third, blue] = means.toSorted((a, b) => light(b) - light(a))[0]!
    return { red: red! / third!, blue: blue! / third!, light: red! + third! + blue! }
  }, { from: picture.toString('base64'), places, side })
}

for (const { kept, gold } of [
  { kept: { sky: 'amber', sun: 'gold' }, gold: true },
  { kept: { sun: 'no such sun' }, gold: false },
]) {
  test(`the sun for a kept ${kept.sun} is ${gold ? 'gold' : 'the usual blue'}`, async ({ company, page }) => {
    await page.addInitScript((colours) => localStorage.setItem('space-colours', JSON.stringify(colours)), kept)
    await company.open()
    await enter(page, true)
    await expect.poll(async () => {
      const { red, blue, light } = await hue(page)
      // The sky is far darker.
      return light > 300 && (gold ? red > 1.1 && blue < 1 : blue > 1.1 && red < 1)
    }).toBe(true)
  })
}

// Breaks: in space.js leave the company's sun visible beside the star of a system; draw no star; or keep the star on the
// way out.
test('a system has its own star in its middle, and the way out brings the usual sun back', async ({ company, page }) => {
  const [task] = company.answers.tasks!.tasks
  task!.filled = { done: 0, all: 30 }
  await page.addInitScript((id) => localStorage.setItem('suns', JSON.stringify({ [id]: 'redGiant' })), task!.id)
  await company.open()
  await enter(page, true)
  const is = (wanted: 'red' | 'blue') => expect.poll(async () => {
    const { red, blue, light } = await hue(page)
    return light > 150 && (wanted === 'red' ? red > 1.1 && blue < 1 : blue > 1.1 && red < 1)
  }).toBe(true)
  await is('blue')
  await title(page, task!.id).press('Enter')
  await expect(title(page, task!.id)).toBeHidden()
  await is('red')
  await page.keyboard.press('Escape')
  await expect(seen(page, task!.id)).toBeVisible()
  await is('blue')
})

// Breaks: have `passes()` in tint.js make new uniforms in place of the old: the shaders keep the old ones. Leave out the
// line on `:popover-open` in hands.js: in Safari the panel stays.
test('a press in the window of the view changes the sun at once, and the choice stays', async ({ company, page }, info) => {
  await company.open()
  await enter(page, true)
  await page.locator('#eye').click()
  const suns = page.getByRole('group', { name: 'Sun' })
  await expect(suns.getByRole('button', { name: 'Blue' })).toHaveAttribute('aria-pressed', 'true')
  await suns.getByRole('button', { name: 'Gold' }).click()
  await page.screenshot({ path: info.outputPath('look.png') })
  await page.keyboard.press('Escape')
  await expect(suns).toBeHidden()
  await expect.poll(async () => {
    const { red, blue, light } = await hue(page)
    return light > 300 && red > 1.1 && blue < 1
  }).toBe(true)
  await page.reload()
  await page.locator('#eye').click()
  await expect(suns.getByRole('button', { name: 'Gold' })).toHaveAttribute('aria-pressed', 'true')
})

// Breaks: leave `now.self` out of `step()` in chooser.js, or `still`; or call `changed()` there each time: an open page
// that nobody looks at then never comes to rest.
test('colours change by themselves only once asked, and never where less motion is wanted', async ({ company, page }) => {
  await company.open()
  const kept = await page.evaluate(async () => {
    const file = '/space/look/chooser.js'
    const { chooser }: typeof import('../page/space/look/chooser.js') = await import(file)
    const bar = document.body.appendChild(document.createElement('div'))
    let touches = 0
    const one = chooser(bar, () => {}, () => touches++)
    const now = () => {
      const { sky, sun } = JSON.parse(localStorage.getItem('space-colours') ?? '{"sky":"blue","sun":"blue"}')
      return `${sky} ${sun}`
    }
    one.step(500, false)
    const unasked = now()
    ;[...bar.querySelectorAll('button')].find((button) => button.textContent === 'Change by itself')!.click()
    one.step(500, true)
    const calm = now()
    one.step(1, false)
    return { unasked, calm, asked: now(), touches }
  })
  expect(kept).toMatchObject({ unasked: 'blue blue', calm: 'blue blue', touches: 0 })
  expect(kept.asked).not.toContain('blue')
})

// Break: leave `pass?.to(1)` out of `close()` in chooser.js: the light stops half way.
test('a space closed while its colours change keeps the ones chosen', async ({ company, page }) => {
  await company.open()
  const { closed, chosen } = await page.evaluate(async () => {
    const files = ['chooser', 'tint', 'colours'].map((name) => import(`/space/look/${name}.js`))
    const [{ chooser }, { tint }, { SUNS }] = await Promise.all(files)
    const place = document.body.appendChild(document.createElement('div'))
    const one = chooser(place, () => {}, () => {})
    // The page's own space has such a button too.
    place.querySelector<HTMLElement>('[aria-label=Sun] button:nth-of-type(2)')!.click()
    one.step(0.4, false)
    one.close()
    const { sun } = JSON.parse(localStorage.getItem('space-colours')!)
    return { closed: tint.light.value.toArray() as number[], chosen: SUNS[sun].light as number[] }
  })
  chosen.forEach((part, i) => expect(closed[i]).toBeCloseTo(part))
})

// Break: give the bar's notes in space.css `flex: 0 1 auto`: with wider letters they take a row of their own.
test('the bar stays one row, with wider letters too', async ({ company, page }) => {
  await company.open()
  await enter(page)
  await expect(page.locator('#read')).toContainText('Read at')
  const stop = page.getByRole('button', { name: 'Stop all work' })
  for (const letters of ['0', '0.06em', '0.12em']) {
    await page.evaluate((letters) => {
      const wider = new CSSStyleSheet()
      wider.replaceSync(`body, button { letter-spacing: ${letters} !important }`)
      document.adoptedStyleSheets = [wider]
    }, letters)
    const bar = (await page.locator('#rest').boundingBox())!
    expect(bar.height).toBeLessThan((await stop.boundingBox())!.height * 1.5)
    expect(bar.x + bar.width).toBeLessThanOrEqual(900)
    // Every button is whole, an icon by its picture, since its name stands outside; only the words beside them give way.
    for (const button of await page.locator('#rest button:visible').all())
      expect(await button.evaluate((one) => {
        const icon = one.querySelector('svg')
        return icon ? icon.getBoundingClientRect().right - one.getBoundingClientRect().right : one.scrollWidth - one.clientWidth
      })).toBeLessThanOrEqual(0)
  }
})

// Breaks, each in turn, in space.css: give the bar `flex-wrap: nowrap`; or its parts `flex: none`, and what stands in one
// of them takes no second row; or cut the unread tasks as the time is.
for (const [state, stopped] of [['goes on', null], ['stands still', '2026-05-04T09:50:00Z']] as const)
  test(`while all work ${state}, every button of the bar can be pressed`, async ({ company, page }) => {
    company.answers.switches = { stopped, quiet: null }
    await page.addInitScript(() => localStorage.setItem('beside', JSON.stringify({ side: 'right', share: 0.7 })))
    plain(company)
    await company.open()
    await enter(page)
    await expect(page.locator('#say').getByRole('button', { name: stopped ? 'Let all work go on' : 'Stop all work' })).toBeVisible()
    const whole = async (width: number, room: number) => {
      for (const letters of ['0', '0.2em', '0.35em']) {
        await page.evaluate((letters) => {
          const wider = new CSSStyleSheet()
          wider.replaceSync(`body, button { letter-spacing: ${letters} !important }`)
          document.adoptedStyleSheets = [wider]
        }, letters)
        for (const button of await page.locator('#rest button:visible').all()) {
          const box = (await button.boundingBox())!
          expect(box.x + box.width, `${await button.textContent()} at ${width} px, ${letters}`).toBeLessThanOrEqual(room)
        }
        // What the page is missing stands there whole; beside a card there is no room for words.
        const note = page.locator('#unread')
        if (await note.isVisible()) {
          const cut = await note.evaluate((it) => [it.scrollWidth - it.clientWidth, it.scrollHeight - it.clientHeight, it.getBoundingClientRect().right])
          expect(Math.max(cut[0], cut[1]), `the note is cut at ${width} px, ${letters}`).toBeLessThanOrEqual(0)
          expect(cut[2], `the note at ${width} px, ${letters}`).toBeLessThanOrEqual(room)
        }
      }
    }
    for (const width of [1280, 1024, 900, 768, 620]) {
      await page.setViewportSize({ width, height: 600 })
      await whole(width, width)
    }
    // Beside a card at its widest, the bar has what the card leaves.
    await page.setViewportSize({ width: 960, height: 600 })
    await title(page, 'T-0002').click()
    await expect(page.locator('dialog.card')).toBeVisible()
    await whole(960, 288)
  })

// Break: give each of its buttons a row of its own in sight.css.
test('in a narrow window the window of the view leaves three fifths of the space to see', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await company.open()
  await page.getByRole('button', { name: 'View', exact: true }).click()
  for (const name of ['Whole space', 'Emerald', 'Jade', 'Change by itself']) await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  expect((await page.locator('#sight').boundingBox())!.height).toBeLessThan((700 * 2) / 5)
  await page.getByRole('button', { name: 'Emerald' }).click()
  await page.screenshot({ path: info.outputPath('phone.png') })
})

// Break: leave the ground of the number out, or let its sun shine through it.
test('the words are read over the brightest cloud, and the number that waits on each sun', async ({ company, page }) => {
  await company.open()
  await enter(page)
  await page.keyboard.press('d')
  const suns = Object.values(SUNS).map(({ tone }) => [1, 3, 5].map((at) => Number.parseInt(tone.slice(at, at + 2), 16)))
  const faint = await page.evaluate((suns) => {
    const cloud = [134, 217, 202]
    // The brightest of the company's own sun.
    suns.push([232, 244, 255])
    const parts = (colour: string) => (colour.match(/[\d.]+/g) ?? []).map(Number)
    const light = (colour: number[]) => {
      const [r, g, b] = colour.map((one) => (one / 255 <= 0.04045 ? one / 255 / 12.92 : ((one / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05
    }
    const all = [
      ...[...document.querySelectorAll('.space-title[data-task]')].map((one) => ({ one, behind: cloud })),
      ...suns.map((behind) => ({ one: document.querySelector('.space-sun b')!, behind })),
    ]
    return all.flatMap(({ one, behind }) => {
      const [r = 0, g = 0, b = 0, much = 1] = parts(getComputedStyle(one).backgroundColor)
      const ground = [r, g, b].map((one, i) => one * much + behind[i]! * (1 - much))
      const { color, fontSize } = getComputedStyle(one)
      const [dark, bright] = [light(parts(color)), light(ground)].sort((a, b) => a - b)
      const apart = bright! / dark!
      // Large signs are read at less.
      return apart < (parseFloat(fontSize) >= 24 ? 3 : 4.5) ? [`${one.textContent} ${apart.toFixed(2)}`] : []
    })
  }, suns)
  expect(faint).toEqual([])
})

/** Goes over the sky with the pointer until it means a member, far from `goal`: they move, so it stays meant only for a moment. */
const member = (page: Page, goal = 'T-0004') => page.locator('.space-sky').evaluate((sky, goal) => {
  const canvas = sky.querySelector('canvas')!
  const { left, top, right, bottom } = canvas.getBoundingClientRect()
  const to = document.querySelector(`.space-title[data-task="${goal}"]`)!.getBoundingClientRect()
  const found: { x: number, y: number }[] = []
  for (let y = top + 90; y < bottom - 90; y += 14) for (let x = left + 20; x < right - 80; x += 14) {
    // The drag begins with 20 px each way: a card there would get the member as the hand lets go.
    if ([0, 20].some((by) => document.elementFromPoint(x + by, y + by) !== canvas)) continue
    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: 'mouse' }))
    if (sky.classList.contains('space-take')) found.push({ x, y })
  }
  canvas.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, pointerId: 1, pointerType: 'mouse' }))
  // The longest way turns the view the most.
  return found.sort((a, b) => Math.hypot(b.x - to.x, b.y - to.y) - Math.hypot(a.x - to.x, a.y - to.y))[0] ?? null
}, goal)

/** Takes a member in the hand. */
async function take(page: Page, goal?: string) {
  const sky = page.locator('.space-sky')
  await expect(async () => {
    const at = (await member(page, goal))!
    await page.mouse.move(at.x, at.y)
    await soon(sky).toHaveClass(/space-take/, { timeout: 200 })
    await page.mouse.down()
    await page.mouse.move(at.x + 20, at.y + 20, { steps: 3 })
    const held = await page.locator('.space-carry').filter({ hasText: 'let go on a task' }).isVisible()
    if (!held) await page.mouse.up()
    await soon(page.locator('.space-carry')).toContainText('let go on a task', { timeout: 200 })
  }).toPass()
}

/** What a finger does: it comes down on a member, goes over to a planet, lifts. */
async function finger(page: Page, way: 'at once' | 'rests' | 'goes over' | 'lifts' | 'is lost' | 'gets a second') {
  const from = way === 'at once' || way === 'rests' ? await member(page) : { x: 450, y: 300 }
  if (!from) throw new Error('no member in sight')
  const to = await planet(page, 'T-0004')
  await page.evaluate(([way, from, to]) => {
    const sky = document.querySelector<HTMLElement>('.space-sky')!
    // No browser captures a finger that a script made.
    sky.setPointerCapture = () => {}
    const send = (type: string, { x, y }: { x: number, y: number }, pointerId = 7) =>
      sky.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, pointerType: 'touch', clientX: x, clientY: y }))
    if (way === 'lifts') return send('pointerup', from)
    if (way === 'is lost') return send('pointercancel', from)
    if (way === 'gets a second') {
      send('pointerdown', from, 8)
      send('pointerup', from, 8)
      return send('pointerup', to)
    }
    if (way !== 'goes over') send('pointerdown', from)
    if (way === 'rests') return
    for (const part of [0.25, 0.5, 0.75, 1]) send('pointermove', { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part })
    if (way === 'at once') send('pointerup', to)
  }, [way, from, to] as const)
}

/** Until a member lies in the finger: they move, so where one was a moment ago nobody may be, or a planet. */
const rests = (page: Page) =>
  expect(async () => {
    await finger(page, 'is lost')
    await finger(page, 'rests')
    await expect(page.locator('.space-carry')).toContainText('let go on a task', { timeout: 1000 })
  }).toPass()

// Breaks: take a member as the finger comes down; let a finger that rests take none; mean a planet before it is pulled; put the member there
// as the touch is cancelled, or as a second finger comes.
test('a finger takes a member once it rested there, and turns the view when it moves at once', async ({ company, page }) => {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'dev-2 for Oven', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'dev-2 for Oven', undoable: false } }
  }
  await company.open()
  await enter(page)
  await expect(page.locator('.space-sign:not(.space-unseen)').first()).toBeVisible()
  const carry = page.locator('.space-carry')
  const at = () => middle(page, '.space-title[data-task="T-0004"]')
  const before = await at()
  await finger(page, 'at once')
  await expect.poll(async () => Math.hypot((await at()).x - before.x, (await at()).y - before.y)).toBeGreaterThan(20)
  await expect(carry).toBeHidden()
  expect(company.sent).toEqual([])

  for (const end of ['is lost', 'gets a second', 'lifts'] as const) {
    await rests(page)
    await expect(carry).toContainText('let go on a task')
    await finger(page, 'goes over')
    await expect(carry).toHaveText(/^Put .* on /)
    expect(company.sent).toEqual([])
    await finger(page, end)
    await expect(carry).toBeHidden()
  }
  await expect(page.locator('dialog.say .goes')).toBeVisible()
  const words = company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))
  expect(words).toEqual([{ says: 'assign', member: expect.any(String), task: 'T-0004' }])
})

// Breaks: ask who is under the mouse only as it moves; go on asking while a button turns the view.
test('the name under the mouse goes once its member does, or the view turns', async ({ company, page }) => {
  await company.open()
  await enter(page)
  const [sky, carry] = [page.locator('.space-sky'), page.locator('.space-carry')]
  let at = { x: 0, y: 0 }
  const over = () =>
    expect(async () => {
      at = (await member(page))!
      await page.mouse.move(at.x, at.y)
      await soon(carry).toBeVisible({ timeout: 200 })
    }).toPass()
  await over()
  await page.keyboard.down('ArrowRight')
  await expect(carry).toBeHidden()
  await expect(sky).not.toHaveClass(/space-take/)
  await page.keyboard.up('ArrowRight')

  await over()
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(at.x + 25, at.y + 25, { steps: 3 })
  await expect(carry).toBeHidden()
  await page.mouse.up({ button: 'right' })
})

// Break: send no word as the hand lets go, or send it wherever it does.
test('a member pulled onto a task is put on it, and let go elsewhere it is not', async ({ company, page }, info) => {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'dev-2 for Oven', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'dev-2 for Oven', undoable: false } }
  }
  await company.open()
  await enter(page)
  const carry = page.locator('.space-carry')
  await take(page)
  // No planet is up there.
  await page.mouse.move(700, 90, { steps: 5 })
  await page.mouse.up()
  await expect(carry).toBeHidden()
  await take(page)
  await page.keyboard.press('Escape')
  await expect(carry).toBeHidden()
  await page.mouse.up()
  expect(company.sent).toEqual([])

  await take(page)
  const at = await middle(page, '.space-title[data-task="T-0004"]')
  await page.mouse.move(at.x, at.y, { steps: 5 })
  await expect(carry).toHaveText(/^Put .* on /)
  await page.screenshot({ path: info.outputPath('carried.png') })
  await page.mouse.up()
  await expect(page.locator('dialog.say .goes')).toBeVisible()
  const words = company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))
  expect(words).toEqual([{ says: 'assign', member: expect.any(String), task: 'T-0004' }])
})

// Breaks: send the planet's own id as the task; name a row where the piece has none to name; or name the second piece of a word as the first.
test('inside a task a member is put on the piece it is let go on, whatever kind that is', async ({ company, page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'dev-2 for a piece', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'dev-2 for a piece', undoable: false } }
  }
  const [first, ...others] = company.answers.tasks!.tasks
  const piece = (id: string | null, state: PlanRow['state'], more: Partial<PlanRow> = {}): PlanRow =>
    ({ id, label: id && `The ${id}`, text: '', owners: [], taken: null, state, after: [], elsewhere: [], words: [], ...more })
  const rows = [
    piece('Free', 'waiting'),
    piece('Taken', 'held', { owners: ['dev-1'], taken: 'dev-1' }),
    piece('Commas', 'waiting', { label: 'Small fixes, each for the next change, of any kind' }),
    piece('After', 'waiting', { after: ['Taken'] }),
    piece('Done', 'done'),
    piece(null, 'waiting'),
    piece('Free~2', 'waiting'),
  ]
  first!.filled = { done: 1, all: rows.length }
  first!.rows = first!.rows.slice(0, 1).map((one) => ({ ...one, id: 'Taken', owners: ['dev-1'] }))
  for (const task of others) task.filled = null
  // So many at rest that one stands clear of the cards: on a busy machine the space hardly moves, and a card keeps who is under it.
  const { members } = company.answers.members!
  members.push(...Array.from({ length: 9 }, (_, i) => ({ ...members[0]!, name: `rests-${i}`, state: 'idle' as const, stands: null, holds: null })))
  company.answers['page.rows'] = { rows }
  await company.open()
  await enter(page)
  await title(page, 'T-0001').focus()
  await page.keyboard.press('Enter')
  await expect(title(page, 'T-0001/Free')).toBeAttached()
  await names(page)

  for (const id of ['Free', 'Taken', 'Commas', 'After', 'Done', 'row 6', 'Free~2']) {
    const goal = `T-0001/${id}`
    await expect(seen(page, goal)).toBeVisible()
    await take(page, goal)
    const at = await middle(page, `.space-title[data-task="${goal}"]`)
    await page.mouse.move(at.x, at.y, { steps: 5 })
    await expect(page.locator('.space-carry')).toHaveText(/^Put .* on /)
    company.sent.length = 0
    await page.mouse.up()
    await expect(page.locator('dialog.say .goes')).toBeVisible()
    const words = company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))
    expect(words).toEqual([{ says: 'assign', member: expect.any(String), task: 'T-0001', ...(id === 'row 6' ? {} : { row: id }) }])
    await page.locator('dialog.say').getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('dialog.say')).toBeHidden()
  }
})

// Breaks: leave the menu open over the space it opened; or count an open menu in `edges` of space.js: the sun stands
// under the menu.
test('on a phone the space opens in the middle, and the whole space comes back there', async ({ company, page }) => {
  await page.setViewportSize({ width: 390, height: 760 })
  // Without motion the view is there at once, so what the test reads is where it ends.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await company.open()
  const words = page.locator('.space-sun:not(.space-unseen)')
  const high = async () => (await words.boundingBox())?.y ?? 0
  await expect.poll(high, { message: 'the words at the sun, from the top' }).toBeGreaterThan(250)
  expect(await high()).toBeLessThan(480)
  await look(page, 'Whole space')
  await expect(page.locator('#sight')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#sight')).toBeHidden()
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))))
  expect(await high()).toBeGreaterThan(250)
  expect(await high()).toBeLessThan(480)
})
