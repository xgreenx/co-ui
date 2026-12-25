// The measure of the space: with the cards shown, every task's card stands in the window over a whole round, none over
// another, a bar or the red number.

import type { Page } from '@playwright/test'
import { type Company, drawNothing, expect, test, turn } from './open.js'

test.use({ viewport: { width: 1440, height: 790 } })
test.beforeEach(() => test.slow())

/** The page's seconds for one round of the whole pattern. */
const LAP_S = 600
/** The page's seconds between two looks: 120 moments of a round. */
const STEP_S = 5
const WORDS = ['Garden', 'Bridge', 'School', 'Market', 'Library', 'Harbour', 'Bakery', 'Orchard', 'Station', 'Museum']
const ENDS = ['plots', 'repair', 'kitchen', 'stalls', 'cards', 'lights', 'oven', 'fence', 'clock', 'roof', 'paths', 'signs']

/**
 * `many` tasks: a fifth now, a quarter next, the rest later, each with a name of two words. As in the company, 11 of 40
 * are planets without subtasks and the others small systems of three to eight.
 */
function tasks(company: Company, many: number) {
  const answer = company.answers['page.tasks']!
  const [one] = answer.tasks
  const [row] = one!.rows
  answer.tasks = Array.from({ length: many }, (_, i) => ({
    ...one!,
    id: `T-${String(100 + i).padStart(4, '0')}`,
    title: `${WORDS[i % WORDS.length]} ${ENDS[Math.floor(i / WORDS.length) % ENDS.length]}`,
    orbit: i < many / 5 ? ('now' as const) : i < many / 5 + many / 4 ? ('next' as const) : ('later' as const),
    rows: (i * 40) % many < (11 * many) / 40 ? [] : Array.from({ length: 3 + (i % 6) }, (_, k) => ({ ...row!, id: `R${k + 1}`, label: `Part ${k + 1}` })),
  }))
}

/** What stands over the space: what the head holds, the bar at the bottom and the red number of what waits. */
const OVER = 'header > *, .rest, .needs-me'

/**
 * What is wrong with the cards now: each task whose card is not shown, and each card that leaves the window, meets
 * another card or meets what stands over the space.
 */
const faults = (page: Page) =>
  page.evaluate((over) => {
    const box = (one: Element) => one.getBoundingClientRect()
    const meet = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    const all = [...document.querySelectorAll('.space-title[data-task]')]
    const shown = all.filter((one) => !one.classList.contains('space-unseen'))
    const bars = [...document.querySelectorAll(over)].filter((one) => box(one).width && box(one).height)
    const name = (one: Element) => one.textContent ?? ''
    return [
      ...all.filter((one) => !shown.includes(one)).map((one) => `${name(one)}: not shown`),
      ...shown.flatMap((one, i) => {
        const at = box(one)
        return [
          ...(at.left < 0 || at.top < 0 || at.right > innerWidth || at.bottom > innerHeight ? [`${name(one)}: outside`] : []),
          ...shown.slice(i + 1).filter((other) => meet(at, box(other))).map((other) => `${name(one)}: over ${name(other)}`),
          ...bars.filter((bar) => meet(at, box(bar))).map((bar) => `${name(one)}: under ${bar.className || bar.tagName}`),
        ]
      }),
    ]
  }, OVER)

for (const many of [39, 60])
  /** Breaks: give the outer ring no room for the bar or the red number; or let two neighbours stand closer than the least distance. */
  test(`with ${many} tasks every card stands, none over another, a bar or the number, over a whole round`, async ({ company, page }) => {
    tasks(company, many)
    await page.clock.install()
    await company.open()
    await page.evaluate(drawNothing)
    await turn(page, '3D')
    await expect(page.locator(`.space-title[data-task]`)).toHaveCount(many)
    await page.clock.runFor(3000)
    // The keys are the space's once the button that turned it on lets go of them.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.down('v')
    const wrong = new Map<string, number>()
    for (let at = 0; at < LAP_S; at += STEP_S) {
      // A hand on the space keeps the full pace.
      await page.mouse.move(720 + (at % 2), 400)
      await page.clock.runFor(STEP_S * 1000)
      const now = await faults(page)
      for (const one of now) wrong.set(one, (wrong.get(one) ?? 0) + 1)
    }
    await page.keyboard.up('v')
    expect([...wrong].map(([one, times]) => `${one} (${times} of ${LAP_S / STEP_S} moments)`)).toEqual([])
  })
