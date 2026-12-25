// The measure of the space: with the cards shown, over a whole round, every red sign and every card stands in the window,
// under no other card and no bar.

import type { Page } from '@playwright/test'
import { type Company, drawNothing, expect as soon, names, rest, test } from './open.js'

test.use({ deep: true, viewport: { width: 1440, height: 790 } })
test.beforeEach(() => test.setTimeout(300_000))
const expect = soon.configure({ timeout: 30_000 })

/** The page's seconds for one round of the whole pattern. */
const LAP_S = 600
/** The page's seconds between two looks: 120 moments of a round. */
const STEP_S = 5
const WORDS = ['Garden', 'Bridge', 'School', 'Market', 'Library', 'Harbour', 'Bakery', 'Orchard', 'Station', 'Museum']
const ENDS = ['plots', 'repair', 'kitchen', 'stalls', 'cards', 'lights', 'oven', 'fence', 'clock', 'roof', 'paths', 'signs']
/**
 * `many` tasks: a fifth now, a quarter next, the rest later, each with a name of two words. A quarter are planets without
 * subtasks and the others small systems of three to eight.
 */
function tasks(company: Company, many: number) {
  const answer = company.answers['page.tasks']!
  const [one] = answer.tasks
  const [row] = one!.rows
  const blockers = answer.tasks.find((task) => task.blockers.length)!.blockers
  answer.tasks = Array.from({ length: many }, (_, i) => ({
    ...one!,
    id: `T-${String(100 + i).padStart(4, '0')}`,
    title: `${WORDS[i % WORDS.length]} ${ENDS[Math.floor(i / WORDS.length) % ENDS.length]}`,
    orbit: i < many / 5 ? ('now' as const) : i < many / 5 + many / 4 ? ('next' as const) : ('later' as const),
    blockers: i % 5 ? [] : blockers,
    rows: (i * 40) % many < (11 * many) / 40 ? [] : Array.from({ length: 3 + (i % 6) }, (_, k) => ({ ...row!, id: `R${k + 1}`, label: `Part ${k + 1}` })),
  }))
}

/** The page's time from one picture to the next, ms: the longest step that the space takes at once, so it comes to the same places as with sixty a second. */
const PICTURE_MS = 100

/** What stands over the space: what the head holds, the bar at the bottom and the red number of what waits. */
const OVER = 'header > *, .rest, .needs-me'

/**
 * What is wrong now: each task whose card is not shown, each card that leaves the window, meets another card or meets
 * what stands over the space; and each red sign that is not shown, leaves the window or meets a card or a bar.
 */
const faults = (page: Page) =>
  page.evaluate((over) => {
    const box = (one: Element) => one.getBoundingClientRect()
    const meet = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    const all = [...document.querySelectorAll('.space-title[data-task]')]
    const shown = all.filter((one) => !one.classList.contains('space-unseen'))
    const bars = [...document.querySelectorAll(over)].filter((one) => box(one).width && box(one).height)
    const name = (one: Element) => one.textContent ?? ''
    const outside = (at: DOMRect) => at.left < 0 || at.top < 0 || at.right > innerWidth || at.bottom > innerHeight
    const cards = [
      ...all.filter((one) => !shown.includes(one)).map((one) => ({ card: name(one), why: 'not shown' })),
      ...shown.flatMap((one, i) => {
        const at = box(one)
        return [
          ...(outside(at) ? [{ card: name(one), why: 'outside' }] : []),
          ...shown.slice(i + 1).filter((other) => meet(at, box(other))).map((other) => ({ card: name(one), why: `over ${name(other)}` })),
          ...bars.filter((bar) => meet(at, box(bar))).map((bar) => ({ card: name(one), why: `under ${bar.className || bar.tagName}` })),
        ]
      }),
    ]
    const marks = [...document.querySelectorAll('.space-mark')].filter((one) => !(one as HTMLElement).hidden)
    const reds = marks.flatMap((one, i) => {
      const at = box(one)
      if (one.classList.contains('space-unseen')) return [`red sign ${i}: not shown`]
      return [
        ...(outside(at) ? [`red sign ${i}: outside`] : []),
        ...shown.filter((card) => meet(at, box(card))).map((card) => `red sign ${i}: under ${name(card)}`),
        ...bars.filter((bar) => meet(at, box(bar))).map((bar) => `red sign ${i}: under ${bar.className || bar.tagName}`),
      ]
    })
    return { cards, reds, marks: marks.length }
  }, OVER)

/** Opens the space with `many` planets, none of them drawn, whose pictures go by the page's clock. */
async function enter(page: Page, company: Company, many: number) {
  await page.clock.install()
  await company.open()
  await page.evaluate(drawNothing)
  await page.evaluate((ms) => {
    window.requestAnimationFrame = (draw) => window.setTimeout(() => draw(performance.now()), ms)
    window.cancelAnimationFrame = (frame) => clearTimeout(frame)
  }, PICTURE_MS)
  await expect(page.locator(`.space-title[data-task]`)).toHaveCount(many)
  // Names and signs come with the space's first picture, which may take longer than the clock that runs on below.
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveCount(1)
  await page.clock.runFor(3000)
}

/** Lets the whole pattern go round once, or for so many of the page's `seconds`, with a look at each step. */
async function round(page: Page, company: Company, look?: (at: number) => Promise<void>, seconds = LAP_S) {
  for (let at = 0; at < seconds; at += STEP_S) {
    // A hand on the space keeps the full pace. No planet comes to this corner: one under the pointer opens its card over others.
    await page.mouse.move(40 + (at % 2), 100)
    // The server ends each wait for news in time, else the page says that it has no connection.
    company.move()
    await page.clock.runFor(STEP_S * 1000)
    await look?.(at)
  }
}

for (const many of [39, 60])
  /** Breaks: give the outer ring no room for the bar or the red number; or let two neighbours stand closer than the least distance. */
  test(`with ${many} tasks every red sign and every card stands, over a whole round`, async ({ company, page }) => {
    tasks(company, many)
    await enter(page, company, many)
    await page.keyboard.down('v')
    const reds: string[] = []
    const cards: string[] = []
    let marks = 0
    await round(page, company, async (at) => {
      await expect(page.locator('.space-all')).toHaveCount(0)
      const now = await faults(page)
      marks = Math.max(marks, now.marks)
      reds.push(...now.reds.map((one) => `${one} at ${at} s`))
      cards.push(...now.cards.map(({ card, why }) => `${card} ${why} at ${at} s`))
    })
    await page.keyboard.up('v')
    expect(marks, 'the blocked tasks have red signs').toBe(Math.ceil(many / 5))
    expect.soft(reds).toEqual([])
    expect(cards).toEqual([])
  })

/** The signs that stand beside the planets, and the number at the sun. */
const SIGNS = '.space-mark, .space-mail, .space-sun'

/** Opens one card after the other, a picture each, and notes each sign that lies under an open one. */
const turn = (page: Page) =>
  page.evaluate((signs) => {
    const box = (one: Element) => one.getBoundingClientRect()
    const meet = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    const cards = [...document.querySelectorAll<HTMLElement>('.space-title[data-task]')]
    const seen = { cards: 0, signs: 0, under: [] as string[] }
    Object.assign(window, { seen })
    const next = window.requestAnimationFrame
    window.requestAnimationFrame = (draw) => next((now) => {
      draw(now)
      const open = document.querySelector('.space-all:not(.space-unseen)')
      if (open) {
        const there = [...document.querySelectorAll(signs)].filter((one) => !one.classList.contains('space-unseen') && box(one).width)
        seen.signs = Math.max(seen.signs, there.length)
        seen.under.push(...there.filter((one) => meet(box(open), box(one))).map((one) => `${one.className} under ${open.firstChild?.textContent}, card ${seen.cards}`))
      }
      cards[seen.cards++ % cards.length]!.focus()
    })
  }, SIGNS)

for (const [many, names] of [[40, false], [60, true]] as const)
  /**
   * Breaks: place the sun's number after the open card in `write` of cards.js; or measure a card with `offsetWidth` in
   * titles.js, which cuts its last part of a pixel.
   */
  test(`with ${many} tasks ${names ? 'and their names ' : ''}an open card hides no sign, over a whole round`, async ({ company, page }) => {
    tasks(company, many)
    const { tasks: all } = company.answers['page.tasks']!
    company.answers['page.mail']!.tasks = all.filter((_, i) => i % 5 === 2).map(({ id }) => ({ task: id, unread: 2 }))
    await enter(page, company, many)
    if (names) await page.keyboard.down('v')
    await turn(page)
    await round(page, company)
    const seen = await page.evaluate(() => (window as unknown as { seen: { cards: number; signs: number; under: string[] } }).seen)
    expect(seen.cards).toBeGreaterThan((0.9 * LAP_S * 1000) / PICTURE_MS)
    expect(seen.signs, 'blocked tasks, letters and the sun').toBe((2 * many) / 5 + 1)
    expect(seen.under).toEqual([])
  })

/** Breaks: leave `least` out of the width in `give` of cards.js: names stand as "T…"; or put no open piece before a finished one in `write`. */
/** The first task gets 259 pieces, 65 of them open, each with a name of six words. */
function pieces(company: Company) {
  const words = 'each member reads why a run waits and what comes after it when the server answers no more'.split(' ')
  const label = (i: number) => Array.from({ length: 6 }, (_, k) => words[(i * 7 + k * 5) % words.length]).join(' ')
  const [task] = company.answers['page.tasks']!.tasks
  task!.filled = { done: 194, all: 259 }
  company.answers['page.rows'] = {
    rows: Array.from({ length: 259 }, (_, i) => ({ id: `P${i}`, label: label(i), text: label(i), owners: [], taken: null, state: i < 194 ? 'done' : 'held', after: [], elsewhere: [], words: [] })),
  }
  return task!.id
}

test('inside a task of 259 pieces a name stands with its first two words or not at all, open pieces first', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  pieces(company)
  await company.open()
  await page.evaluate(drawNothing)
  const big = page.locator('.space-title[data-task="T-0001"]')
  await expect(page.locator('.space-sun:not(.space-unseen)')).toHaveCount(1)
  await big.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.space-title[data-task^="T-0001/"]')).toHaveCount(259)
  await rest(page)
  await names(page)
  const seen = () => page.evaluate(() => {
    const shown = [...document.querySelectorAll<HTMLElement>('.space-title[data-task]:not(.space-unseen)')]
    const cut = shown.map(({ children: [name] }) => {
      const two = document.createRange()
      two.setStart(name!.firstChild!, 0)
      two.setEnd(name!.firstChild!, /^\S+ \S+/.exec(name!.textContent!)![0].length)
      return two.getBoundingClientRect().right > name!.getBoundingClientRect().right
    })
    return { shown: shown.length, open: shown.filter((one) => !one.classList.contains('space-done')).length, cut: cut.filter(Boolean).length }
  })
  await expect.poll(async () => (await seen()).shown).toBeGreaterThan(130)
  const { shown, open, cut } = await seen()
  expect(cut).toBe(0)
  expect(open).toBeGreaterThan(31)
  expect(shown).toBeLessThan(259)
})

/** Break: give the places anew by depth alone, and twice as many names go and come. */
test('inside a task of 259 pieces a name that stands keeps its place while the planets move', async ({ company, page }) => {
  tasks(company, 39)
  const id = pieces(company)
  await enter(page, company, 39)
  await page.locator(`.space-title[data-task="${id}"]`).focus()
  await page.keyboard.press('Enter')
  const inner = page.locator(`.space-title[data-task^="${id}/"]`)
  await expect(async () => {
    company.move()
    await page.clock.runFor(1000)
    expect(await inner.count()).toBe(259)
  }).toPass()
  await page.keyboard.down('v')
  await page.clock.runFor(2000)
  const stand = async () => new Set(await inner.evaluateAll((all) => all.flatMap((one) => (one.classList.contains('space-unseen') ? [] : [(one as HTMLElement).dataset.task]))))
  let before = await stand()
  expect(before.size).toBeGreaterThan(100)
  let came = 0
  await round(page, company, async () => {
    const now = await stand()
    came += [...now].filter((one) => !before.has(one)).length
    before = now
  }, 120)
  expect(came).toBeLessThan(300)
})
