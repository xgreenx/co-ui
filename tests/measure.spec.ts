// The measure of the space: with the cards shown, over a whole round, every red sign stands in the window, under no card
// and no bar, and the cards are missing seldom: none over another, a bar or the red number most of the time.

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
/** The most cards missing at one moment. With 60 tasks three neighbours find no place at once for a few moments: two of
 * them are left open here. */
const MISSING_AT_ONCE = 3
/** The most moments of a round that one card is missing. */
const MISSING_MOMENTS = 10

/**
 * `many` tasks: a fifth now, a quarter next, the rest later, each with a name of two words. As in the company, 11 of 40
 * are planets without subtasks and the others small systems of three to eight.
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
  test(`with ${many} tasks every red sign stands and cards are seldom missing, over a whole round`, async ({ company, page }) => {
    tasks(company, many)
    await page.clock.install()
    await company.open()
    await page.evaluate(drawNothing)
    await expect(page.locator(`.space-title[data-task]`)).toHaveCount(many)
    await page.clock.runFor(3000)
    await page.keyboard.down('v')
    const reds: string[] = []
    const crowded: string[] = []
    const missing = new Map<string, number>()
    let marks = 0
    for (let at = 0; at < LAP_S; at += STEP_S) {
      // A hand on the space keeps the full pace.
      await page.mouse.move(720 + (at % 2), 400)
      await page.clock.runFor(STEP_S * 1000)
      const now = await faults(page)
      marks = Math.max(marks, now.marks)
      reds.push(...now.reds.map((one) => `${one} at ${at} s`))
      const cards = new Map(now.cards.map(({ card, why }) => [card, why]))
      if (cards.size > MISSING_AT_ONCE) crowded.push(`${cards.size} at ${at} s: ${[...cards].map(([card, why]) => `${card} ${why}`).join(', ')}`)
      for (const card of cards.keys()) missing.set(card, (missing.get(card) ?? 0) + 1)
    }
    await page.keyboard.up('v')
    // What is still missing, card by card, for the mend that takes the bounds to zero.
    test.info().annotations.push(...[...missing].map(([card, times]) => ({ type: 'missing', description: `${card}: ${times} of ${LAP_S / STEP_S}` })))
    expect(marks, 'the blocked tasks have red signs').toBe(Math.ceil(many / 5))
    expect.soft(reds).toEqual([])
    expect.soft(crowded).toEqual([])
    const long = [...missing].filter(([, times]) => times > MISSING_MOMENTS)
    expect(long.map(([card, times]) => `${card} (${times} of ${LAP_S / STEP_S} moments)`)).toEqual([])
  })
