// The measure of the space: with the cards shown, over a whole round, every red sign and every card stands in the window,
// under no other card and no bar.

import type { Page } from '@playwright/test'
import { type Company, drawNothing, expect, test } from './open.js'

test.use({ deep: true, viewport: { width: 1440, height: 790 } })
test.beforeEach(() => test.setTimeout(300_000))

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

for (const many of [39, 60])
  /** Breaks: give the outer ring no room for the bar or the red number; or let two neighbours stand closer than the least distance. */
  test(`with ${many} tasks every red sign and every card stands, over a whole round`, async ({ company, page }) => {
    tasks(company, many)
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
    await page.keyboard.down('v')
    const reds: string[] = []
    const cards: string[] = []
    let marks = 0
    for (let at = 0; at < LAP_S; at += STEP_S) {
      // A hand on the space keeps the full pace. No planet comes to this corner: one under the pointer opens its card over others.
      await page.mouse.move(40 + (at % 2), 100)
      // The server ends each wait for news in time, else the page says that it has no connection.
      company.move()
      await page.clock.runFor(STEP_S * 1000)
      await expect(page.locator('.space-all')).toHaveCount(0)
      const now = await faults(page)
      marks = Math.max(marks, now.marks)
      reds.push(...now.reds.map((one) => `${one} at ${at} s`))
      cards.push(...now.cards.map(({ card, why }) => `${card} ${why} at ${at} s`))
    }
    await page.keyboard.up('v')
    expect(marks, 'the blocked tasks have red signs').toBe(Math.ceil(many / 5))
    expect.soft(reds).toEqual([])
    expect(cards).toEqual([])
  })
