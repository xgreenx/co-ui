// The card beside the space, and over the whole of a phone.

import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { type Company, drawNothing, expect as soon, names, plain, test } from './open.js'

test.beforeEach(async ({ page }) => {
  test.slow()
  await page.addInitScript(drawNothing)
})
const expect = soon.configure({ timeout: 30_000 })

test.use({ deep: true })
const card = (page: Page) => page.getByRole('dialog', { name: 'Garden shop' })
const title = (page: Page) => page.locator('.space-title[data-task="T-0001"]:not(.space-unseen)')
const edge = (page: Page) => page.getByRole('separator', { name: 'Width of the card' })
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!

/** Rests the pointer on the planet, at the left of its card, and answers where. */
async function planet(page: Page) {
  // Without motion it stands still between the look and the press, however slow the browser draws.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await names(page)
  let at = { x: 0, y: 0 }
  await expect(async () => {
    const { x, y, height } = (await title(page).boundingBox({ timeout: 5_000 }))!
    at = { x: x - 10, y: y + height / 2 }
    await page.mouse.move(at.x, at.y)
    await soon(page.locator('.space-sky.space-over')).toHaveCount(1, { timeout: 500 })
  }).toPass({ timeout: 20_000 })
  return at
}

test.describe('on a laptop', () => {
  test.use({ viewport: { width: 1200, height: 700 } })
  test.beforeEach(({}, info) => test.skip(info.project.name === 'android', 'its browser draws no 3D here'))

  /** Break: leave the lens in the middle of the window, and the planet goes under the card. */
  test('one click opens the card beside the planet, which stays in view', async ({ company, page }, info) => {
    plain(company)
    await company.open()
    const at = await planet(page)
    await page.mouse.click(at.x, at.y)
    await expect(card(page)).toBeVisible()
    // The flight ends with the planet in the middle of what the card leaves.
    await names(page)
    await expect.poll(async () => { const b = await title(page).boundingBox(); return b && b.x > 300 && b.x + b.width <= 600 }).toBe(true)
    await page.keyboard.up('v')
    const { x, y } = await box(page, '#card')
    expect(x).toBeGreaterThan(600)
    expect(y).toBeGreaterThan((await box(page, 'header .switch')).height)
    await page.screenshot({ path: info.outputPath('beside.png') })
  })

  /**
   * Safari 26.3 hands a script that waits while it loads to a second asker before it has run. The browser here does not,
   * so the asks are counted. Break: ask for the card's script anew at each drawing.
   */
  test('a card that the page opens with stands beside the space, however late its style comes', async ({ company, page }) => {
    plain(company)
    await company.open()
    const [style, tasks] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
    await page.route('**/card.css', async (route) => {
      await style.promise
      await route.fallback()
    })
    const script = await readFile(new URL('../page/stage.js', import.meta.url), 'utf8')
    await page.route('**/stage.js', (route) => route.fulfill({ contentType: 'text/javascript', body: script.replaceAll("import('./card.js')", "(globalThis.asks = (globalThis.asks ?? 0) + 1, $&)") }))
    company.held.tasks = tasks.promise
    await page.evaluate(() => { location.hash = '#task/T-0001' })
    const asked = page.waitForRequest('**/card.css')
    await page.reload({ waitUntil: 'commit' })
    await asked
    await expect(page.locator('#card')).toContainText('Reading the task…')
    tasks.resolve()
    // With the tasks the card is drawn anew, while its script still waits.
    await expect(page.locator('.space-title[data-task="T-0001"]')).toBeAttached()
    style.resolve()
    await expect(card(page)).toBeVisible()
    await expect(edge(page)).toBeVisible()
    expect((await box(page, '#card')).x).toBeGreaterThan(500)
    expect(await page.evaluate(() => (globalThis as { asks?: number }).asks)).toBe(1)
  })

  /** Break: open the card at the press instead of where the hand lets go without a way. */
  test('a drag that begins on a planet opens nothing', async ({ company, page }) => {
    plain(company)
    await company.open()
    const at = await planet(page)
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.move(at.x + 90, at.y + 40, { steps: 6 })
    await page.mouse.up()
    await page.waitForTimeout(500)
    await expect(page.locator('#card')).toBeHidden()
    expect(new URL(page.url()).hash).toBe('')
  })

  /** Breaks: keep nothing in the browser; take the side for the width's sign; leave the space's middle under the card. */
  test('its width and its side stay after a reload', async ({ company, page }) => {
    plain(company)
    await company.open('/#task/T-0001')
    await expect(edge(page)).toHaveAttribute('aria-valuenow', '50')
    const { x, y, height } = (await edge(page).boundingBox())!
    await page.mouse.move(x + 12, y + height / 3)
    await page.mouse.down()
    await page.mouse.move(720, 300, { steps: 6 })
    await page.mouse.up()
    await expect(edge(page)).toHaveAttribute('aria-valuenow', '40')
    await page.getByRole('button', { name: 'To the other side' }).click()
    await page.reload()
    await expect(edge(page)).toHaveAttribute('aria-valuenow', '40')
    const left = await box(page, '#card')
    expect(left.x).toBeLessThan(20)
    expect(left.x + left.width).toBeLessThan(480)
    // The number of what waits stands in the middle of what the card leaves, not of the window. It comes with the first
    // picture, and close to the planet the sun lies outside: with the whole in sight it stands.
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName('space: sky').length)).toBe(1)
    await page.locator('.space-sky').press('z')
    const number = () => page.evaluate(() => document.querySelector('.space-sun:not(.space-unseen)')?.getBoundingClientRect().x ?? 0)
    await expect.poll(number).toBeGreaterThan(600)
    await page.waitForTimeout(1_500)
    expect(await number()).toBeGreaterThan(600)
    // At the left, the arrow that points away from the card widens it.
    await edge(page).focus()
    await page.keyboard.press('ArrowRight')
    await expect(edge(page)).toHaveAttribute('aria-valuenow', '42')
  })

  /** Break: keep the side with a bare `localStorage.setItem`. */
  test('a browser that keeps nothing still moves the card to the other side, and nothing breaks', async ({ company, page }) => {
    plain(company)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await company.open('/#task/T-0001')
    await soon(edge(page)).toHaveAttribute('aria-valuenow', '50')
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('The store is full', 'QuotaExceededError')
      }
    })
    await page.getByRole('button', { name: 'To the other side' }).click()
    await soon.poll(async () => (await box(page, '#card')).x).toBeLessThan(20)
    soon(errors).toEqual([])
  })

  /** Break: leave `leave()` out of `open` in stage.js. */
  test('a card opened from a page of another takes its place, and one back leaves both', async ({ company, page }) => {
    plain(company)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await company.open()
    await names(page)
    await title(page).click()
    await card(page).getByRole('button', { name: 'Open Status' }).click()
    await expect(page.locator('#card .page')).toBeVisible()
    // Wherever its words are by now: he is close to the first one.
    await page.locator('.space-title[data-task="T-0002"]').dispatchEvent('click')
    await expect(page).toHaveURL(/#task\/T-0002$/)
    await expect(page.locator('#card .page')).toBeHidden()
    await page.goBack()
    await expect(page.locator('#card')).toBeHidden()
  })

  /** Break: hear the key on the card alone, and he flies home under an open card. */
  test('Escape closes it while the space has the keyboard, a page of it first', async ({ company, page }) => {
    plain(company)
    await company.open()
    await page.evaluate(() => { location.hash = '#task/T-0001/needs' })
    await expect(card(page).getByRole('heading', { name: 'Waits for you' })).toBeVisible()
    const sky = await box(page, '.space-sky')
    await page.mouse.click(sky.x + 40, sky.y + sky.height / 2)
    await page.keyboard.press('Escape')
    await expect(card(page).getByRole('heading', { name: 'Waits for you' })).toBeHidden()
    await expect(card(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#card')).toBeHidden()
    await expect(edge(page)).toBeHidden()
  })

  /** Breaks: hear the keys in a field too; or take each repeat of a held key for a press. */
  test('in the walk the arrow keys lead to the next card and back', async ({ company, page }) => {
    await company.open()
    await page.locator('#needs').click()
    const stands = async (name: string) => {
      await expect(page.locator('#card').getByRole('heading', { name })).toBeVisible()
      await expect(page.locator('#card .stage')).not.toHaveAttribute('inert')
    }
    await stands('Garden shop')
    await page.keyboard.press('ArrowLeft')
    await stands('Garden shop')
    await page.keyboard.down('ArrowRight')
    await stands('Bus times')
    // Held on, it goes no further.
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(700)
    await stands('Bus times')
    await page.keyboard.up('ArrowRight')
    await page.keyboard.press('ArrowLeft')
    await stands('Garden shop')
    await page.locator('#card .bubble').click()
    await page.locator('#card textarea').fill('Two')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(700)
    await stands('Chat')
  })

  /** Break: leave the card as a pane where no space stands behind it. */
    test.describe('without 3D', () => {
      test.use({ deep: false })
      test('where no space stands it is a window of its own', async ({ company, page }) => {
      await company.open('/#task/T-0001')
      await expect(card(page)).toBeVisible()
      await expect(edge(page)).toBeHidden()
      await expect.poll(() => page.evaluate(() => document.querySelector('#card')!.matches(':modal'))).toBe(true)
    })
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  /** Breaks: close at any way of the finger; hear a way down as a swipe. */
  test('a swipe to the right closes it, a short one and one down do not', async ({ company, page }) => {
    await company.open('/#task/T-0001')
    await expect(card(page)).toBeVisible()
    expect(await box(page, '#card')).toMatchObject({ x: 0, y: 0, width: 390, height: 844 })
    const swipe = (right: number, down: number) =>
      page.evaluate(([right, down]) => {
        const card = document.querySelector('#card')!
        const finger = (type: string, part: number) =>
          card.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 80 + right * part, clientY: 300 + down * part }))
        finger('pointerdown', 0)
        for (const part of [0.2, 0.4, 0.6, 0.8, 1]) finger('pointermove', part)
        finger('pointerup', 1)
      }, [right, down])
    await swipe(60, 0)
    await swipe(100, 300)
    await page.waitForTimeout(300)
    await expect(card(page)).toBeVisible()
    // It glides back.
    await expect.poll(async () => (await box(page, '#card')).x).toBe(0)
    await swipe(200, 20)
    await expect(page.locator('#card')).toBeHidden()
  })

  /** Breaks: let `nextCard` end at the next question of the same card; move the whole window in place of the stage; let the glide back end by itself under the next finger; lead on only from a card that the number opened. */
  test('a swipe on a card that waits leads to the next one and back, and on the first one to the right it closes', async ({ company, page }) => {
    const waits = company.answers.waits!
    const [first] = waits.items
    const third = { ...structuredClone(first!), n: 10, mark: 'e10' }
    third.details!.task = 'T-0002'
    waits.items = [first!, { ...structuredClone(first!), n: 9, mark: 'e9', what: 'Offer delivery on Mondays?' }, third]
    waits.blockers = []
    waits.hidden = 0
    await company.open('/#task/T-0001')
    const bar = page.getByRole('navigation', { name: 'What waits for you' })
    const stands = async (name: string) => {
      await expect(page.locator('#card').getByRole('heading', { name })).toBeVisible()
      await expect(page.locator('#card .stage')).not.toHaveAttribute('inert')
      await expect.poll(() => page.evaluate(() => document.querySelector('#card .stage')!.getAnimations().length)).toBe(0)
    }
    /** Where the card and the bar stand while the finger is down, px from their place. */
    const swipe = (right: number, lifts = true) =>
      page.evaluate(([right, lifts]) => {
        const card = document.querySelector('#card')!
        const finger = (type: string, x: number) =>
          card.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: 300 }))
        finger('pointerdown', 200)
        for (const part of [0.25, 0.5, 1]) finger('pointermove', 200 + right * part)
        const at = ['#card .stage', '#card .walk'].map((one) => Math.round(document.querySelector(one)!.getBoundingClientRect().x))
        finger(lifts ? 'pointerup' : 'pointercancel', 200 + right)
        return at
      }, [right, lifts] as const)
    await stands('Garden shop')
    expect(await swipe(-60)).toEqual([-60, 0])
    // The next finger has it at once, though it still glides back.
    expect(await swipe(-150, false)).toEqual([-150, 0])
    await stands('Garden shop')
    await swipe(-150)
    await stands('Bus times')
    await expect(bar).toContainText('3 of 3')
    // Nothing comes after the last one.
    expect(await swipe(-150)).toEqual([0, 0])
    await stands('Bus times')
    expect(await swipe(150)).toEqual([150, 0])
    await stands('Garden shop')
    await expect(bar).toContainText('1 of 3')
    expect(await swipe(150)).toEqual([150, 150])
    await expect(page.locator('#card')).toBeHidden()
  })

  /** Breaks: ask for the next card anew alone, not for the one it led to; or close where that one is gone. */
  for (const [ends, name] of [['T-0002', 'Bus times'], ['T-0001', 'Garden shop']] as const)
    test(`a swipe during which nothing waits on ${name} any more does not close the card`, async ({ company, page }) => {
      const waits = company.answers.waits!
      const [first] = waits.items
      const other = { ...structuredClone(first!), n: 10, mark: 'e10' }
      other.details!.task = 'T-0002'
      waits.items = [first!, other]
      waits.blockers = []
      waits.hidden = 0
      // To the right, from the second card to the first.
      await company.open('/#task/T-0002')
      await expect(page.locator('#card').getByRole('heading', { name: 'Bus times' })).toBeVisible()
      await expect(page.locator('#needs')).toHaveText('2')
      const finger = (type: string, x: number) =>
        page.evaluate(([type, x]) => {
          document.querySelector('#card')!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: 300 }))
        }, [type, x] as const)
      await finger('pointerdown', 100)
      for (const x of [140, 180]) await finger('pointermove', x)
      waits.items = waits.items.filter((one) => one.details!.task !== ends)
      company.move('waits')
      await finger('pointermove', 260)
      await finger('pointerup', 260)
      // Nothing is drawn anew under a finger: the list comes once it is up.
      await expect(page.locator('#needs')).toHaveText('1')
      // The first still waits: it comes. Gone, the second stays.
      await expect(page.locator('#card').getByRole('heading', { name: ends === 'T-0002' ? 'Garden shop' : 'Bus times' })).toBeVisible()
      await expect.poll(async () => (await box(page, '#card .stage')).x).toBe(0)
      await expect(page.locator('#card')).toBeVisible()
    })

  /** Break: leave `.inside` out of `touch-action` in frame.css: the browser takes the finger for its own scrolling. */
  test('a swipe over words that scroll leads to the other card', async ({ browserName, company, page }) => {
    test.skip(browserName !== 'chromium', 'only Chromium lets a test put a real finger down')
    const long = Array.from({ length: 60 }, (_, i) => `Line ${i} of a long question.`).join('\n\n')
    const waits = company.answers.waits!
    const [first] = waits.items
    const item = (n: number, task: string | undefined, what: string) => ({ ...structuredClone(first!), n, mark: `e${n}`, what, task, details: { ...structuredClone(first!.details!), task, why: long } })
    waits.items = [item(9, 'T-0002', 'Offer delivery on Mondays?'), item(10, undefined, 'Paint the door blue?')]
    waits.blockers = []
    waits.hidden = 0
    const heading = (name: string) => expect(page.locator('#card').getByRole('heading', { name })).toBeVisible()
    const cdp = await page.context().newCDPSession(page)
    /** One finger's way over the words, once their card stands still. */
    const swipe = async (right: number) => {
      await expect(page.locator('#card .stage')).not.toHaveAttribute('inert')
      const { x, y, width, height } = await box(page, '#card .inside')
      expect(await page.locator('#card .inside').evaluate((one) => one.scrollHeight > one.clientHeight)).toBe(true)
      const at = (part: number) => [{ x: x + width / 2 + right * (part - 0.5), y: y + height / 2 }]
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
      for (const part of [0.1, 0.3, 0.6, 1]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(part) })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await company.open('/#task/T-0002/needs')
    await expect(page.locator('#card')).toContainText('Offer delivery on Mondays?')
    await swipe(-240)
    await heading('Without a task')
    await swipe(240)
    await heading('Bus times')
  })

  /** Break: let the card hear a finger that comes down on an input. */
  test('a finger that moves the slider of the glass does not move the card', async ({ company, page }) => {
    await company.open('/#task/T-0001')
    await page.getByRole('button', { name: 'Glass' }).click()
    const slider = page.getByRole('slider', { name: 'How solid the glass is' })
    const moved = await slider.evaluate((input) => {
      const finger = (type: string, x: number) =>
        input.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: 100 }))
      finger('pointerdown', 120)
      for (const x of [150, 200, 270]) finger('pointermove', x)
      const { translate } = document.querySelector<HTMLElement>('#card')!.style
      finger('pointerup', 270)
      return translate
    })
    expect(moved).toBe('')
    await expect(slider).toBeVisible()
  })
})
