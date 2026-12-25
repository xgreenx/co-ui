import { VIEWS } from '../page/views.js'
import { bakery, city } from './companies.js'
import { expect, test } from './open.js'

/** What only the company that wrote the page would say. */
const FOREIGN = /\bmanager\b|team-lead|Telegram|\bMac\b/

/** What reaches past the window's right side: an element, or words that run out of one. */
const outside = () =>
  [...(document.querySelector('dialog[open]') ?? document.body).querySelectorAll<HTMLElement>('*')]
    .filter((one) => one.checkVisibility() && one.getBoundingClientRect().right > innerWidth + 1)
    .filter((one) => {
      // What lies in a list that is scrolled sideways can be brought in. The page itself scrolls, which counts for nothing here.
      for (let at = one.parentElement; at && at !== document.documentElement; at = at.parentElement) if (getComputedStyle(at).overflowX !== 'visible') return false
      return true
    })
    .map((one) => `${one.tagName} ${one.className} ${one.textContent?.slice(0, 60)}`)
    .concat(document.documentElement.scrollWidth > innerWidth ? [`the page is ${document.documentElement.scrollWidth} wide`] : [])

// Break: set the names of the orbits only when the view is made.
test('the orbits take the company’s names also when these come last', async ({ company, page }) => {
  company.answers = bakery()
  const look = Promise.withResolvers<void>()
  company.held['page.look'] = look.promise
  await company.open('/#priorities')
  const headings = page.locator('#priorities h2').filter({ visible: true })
  await expect(headings).toHaveText(['Now 1', 'Next 0', 'Later 0'])
  look.resolve()
  await expect(headings).toHaveText(['Today 1', 'This week 0', 'Some day 0'])
  await expect(page.locator('#priorities select').first().locator('option')).toHaveText(['Today', 'This week', 'Some day'])
})

// Breaks, each in turn: say "manager" or "Now" for what the company calls otherwise; let a long word keep its width.
for (const [name, make, orbits] of [
  ['a bakery with one task', bakery, ['Today', 'This week', 'Some day']],
  ['a city with 200 tasks in Cyrillic and Chinese', city, ['Сейчас, до конца этой недели', '下一步', 'Когда-нибудь']],
] as const) {
  test(`${name} reads every view in its own words, on a wide window and a narrow one`, async ({ company, page }) => {
    test.slow()
    company.answers = make()
    await page.clock.setFixedTime('2026-05-04T10:20:00Z')
    await company.open()
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 800 })
      for (const [view] of VIEWS) {
        await page.evaluate((hash) => { location.hash = hash }, view === 'shape' ? '' : view)
        const place = page.locator(`#${view}`)
        await expect(place, view).toBeVisible()
        await expect(place, `${view} says something where nothing stands`).toHaveText(/\p{L}{2}/u)
        expect.soft(await page.locator('body').innerText(), view).not.toMatch(FOREIGN)
        await expect.soft.poll(() => page.evaluate(outside), `${view} at ${width}`).toEqual([])
      }
      await page.evaluate(() => { location.hash = 'priorities' })
      await expect(page.locator('#priorities h2 span:first-child').filter({ visible: true })).toContainText(name.includes('200') ? [...orbits, 'Not placed yet'] : orbits)
      await page.evaluate(() => { location.hash = 'task/T-0001' })
      const card = page.locator('#card')
      await expect(card).toBeVisible()
      await expect(card).toContainText(make()['page.tasks'].tasks[0]!.title!)
      expect.soft(await card.innerText(), 'card').not.toMatch(FOREIGN)
      await expect.soft.poll(() => page.evaluate(outside), `card at ${width}`).toEqual([])
    }
  })
}
