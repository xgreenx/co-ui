// A press counts for what stood under the pointer when the hand decided on it.

import type { Locator, Page } from '@playwright/test'
import type { Ready } from '../page/answers.js'
import { expect, rest, test, type Company } from './open.js'
import { answering, opened } from './talk.js'

const WHY = 'Nothing was sent: another button came here by itself.'

/** Puts another question in the place of the first one, alike but for its words; or asks the same one anew with others. */
function another(company: Company, n?: number) {
  const waits = company.answers['page.waits']!
  const [asked, ...others] = waits.items
  waits.items = [{ ...asked!, n: n ?? asked!.n!, what: 'Close the shop for good?', mark: 'other' }, ...others]
  company.move('waits')
}

/** Where a question is answered, and its "yes" there. */
const PLACES: Record<string, (company: Company, page: Page) => Promise<Locator>> = {
  'the card': async (company, page) => {
    await company.open('/#task/T-0001')
    return page.locator('#card .needs .acts .button').first()
  },
  'the chat': async (company, page) => (await opened(company, page)).locator('.asked .says .button').first(),
  'the list': async (company, page) => {
    await company.open('/#waits')
    return page.locator('#waits .quick .button').first()
  },
}

/** What a press on the page may send. */
const sent = (company: Company) => company.sent.filter((one) => one.send !== 'seen')
const middle = async (one: Locator) => {
  await one.scrollIntoViewIfNeeded()
  await rest(one.page())
  const { x, y, width, height } = (await one.boundingBox())!
  return { x: x + width / 2, y: y + height / 2 }
}
const markUnder = (page: Page, at: { x: number, y: number }) =>
  page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.button')?.closest<HTMLElement>('[data-mark]')?.dataset.mark, at)

for (const [place, yes] of Object.entries(PLACES))
  for (const rests of [500, 2_000, 5_000]) {
    /** Breaks: leave `meant()` out of main.js; take what stands there at the press for his; leave the mark out of the meaning. */
    // The card keeps its question and the chat gives each its own place: there the same one is asked anew.
    const n = place === 'the list' ? 91 : undefined
    test(`in ${place} a click ${rests} ms after another question came under the pointer sends nothing`, async ({ company, page, isMobile }) => {
      test.skip(isMobile, 'A finger rests nowhere before it presses.')
      answering(company)
      const one = await yes(company, page)
      await expect(one).toBeVisible()
      // A card and its chat fly in for a moment.
      await rest(page)
      const at = await middle(one)
      await page.mouse.move(at.x, at.y)
      const item = n ?? company.answers['page.waits']!.items[0]!.n
      another(company, n)
      await expect.poll(() => markUnder(page, at)).toBe('other')
      await page.waitForTimeout(rests)
      await page.mouse.click(at.x, at.y)
      await expect(page.getByText(WHY)).toBeVisible()
      // A trembling hand has not moved it.
      await page.mouse.move(at.x + 2, at.y + 1)
      await page.mouse.click(at.x + 2, at.y + 1)
      expect(sent(company)).toEqual([])
      await page.mouse.move(at.x - 200, at.y - 90, { steps: 4 })
      await page.mouse.move(at.x, at.y, { steps: 4 })
      await rest(page)
      await page.mouse.click(at.x, at.y)
      await expect.poll(() => sent(company).map(({ send }) => send)).toEqual(['ask', 'word'])
      expect(sent(company)[0]).toMatchObject({ word: { item, mark: 'other' } })
      await expect(page.getByText(WHY)).toBeHidden()
    })
  }

/** Break: leave the button's words out of what it means. */
test('another answer of the same question that comes under the pointer takes no press', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  answering(company)
  const [asked] = company.answers['page.waits']!.items
  asked!.recommend = 'yes'
  const talk = await opened(company, page)
  const answers = talk.locator('.asked').first().locator('.says .button')
  await expect(answers.nth(1)).toBeVisible()
  await rest(page)
  const at = await middle(answers.nth(1))
  await page.mouse.move(at.x, at.y)
  const under = () => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.button')?.textContent, at)
  const stood = await under()
  // The advice comes, and more of what is asked, until another answer stands there.
  asked!.recommend = 'Wait until May'
  await expect(async () => {
    asked!.what += ' It has the days without delivery.'
    company.move('waits')
    await expect(talk.locator('.asked .what').first()).toHaveText(asked!.what)
    const now = await under()
    expect(now && now !== stood).toBe(true)
  }).toPass({ intervals: [50] })
  await page.waitForTimeout(2_000)
  await page.mouse.click(at.x, at.y)
  await expect(page.getByText(WHY)).toBeVisible()
  expect(sent(company)).toEqual([])
})

/** Break: let the page take each button that comes just after a press for his. */
test('the next question in the place of the one he answered takes no second click', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  answering(company)
  const one = await PLACES['the list']!(company, page)
  await expect(one).toBeVisible()
  const at = await middle(one)
  await page.mouse.move(at.x, at.y)
  await rest(page)
  await page.mouse.click(at.x, at.y)
  await expect.poll(() => sent(company).length).toBe(2)
  another(company, 91)
  await expect.poll(() => markUnder(page, at)).toBe('other')
  await page.waitForTimeout(1_000)
  await page.mouse.click(at.x, at.y)
  await expect(page.getByText(WHY)).toBeVisible()
  expect(sent(company)).toHaveLength(2)
})

/** Break: leave `meant()` out of main.js. */
test("on a card's page the question that moves up into the place of the answered one takes no second click", async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  answering(company)
  const waits = company.answers['page.waits']!
  const [first] = waits.items
  const second = { ...structuredClone(first!), n: 8, mark: 'm8' }
  waits.items = [first!, second]
  await company.open('/#task/T-0001/needs')
  const asked = page.locator('#card .page .ask')
  await expect(asked).toHaveCount(2)
  const at = await middle(asked.first().locator('.says .button').first())
  await page.mouse.move(at.x, at.y)
  await rest(page)
  await page.mouse.click(at.x, at.y)
  await expect.poll(() => sent(company).length).toBe(2)
  waits.items = [second]
  company.move('waits')
  await expect(asked).toHaveCount(1)
  await page.waitForTimeout(2_500)
  await page.mouse.click(at.x, at.y)
  await rest(page)
  expect(sent(company)).toHaveLength(2)
})

/** Break: take any question that a press brings under the pointer for his. */
test('the second click of two answers no question that the first one brought there', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  answering(company)
  const one = await PLACES['the list']!(company, page)
  await expect(one).toBeVisible()
  const at = await middle(one)
  // A button that opens something, and goes as it is pressed.
  await page.evaluate(({ x, y }) => {
    const opener = document.createElement('button')
    opener.className = 'button'
    opener.dataset.opens = ''
    opener.textContent = 'Open'
    opener.style.cssText = `position: fixed; z-index: 99; left: ${x - 30}px; top: ${y - 20}px; width: 60px; height: 40px`
    opener.onclick = () => opener.remove()
    document.body.append(opener)
  }, at)
  await page.mouse.move(at.x, at.y)
  await page.mouse.click(at.x, at.y)
  await page.waitForTimeout(300)
  await page.mouse.click(at.x, at.y)
  await expect(page.getByText(WHY)).toBeVisible()
  expect(sent(company)).toEqual([])
})

/** Break: leave `meant()` out of main.js. */
test('a merge that came in the place of another takes no press before the pointer moves', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  company.press = () => ({ is: 'pressed', at: '2026-05-04T11:00:00Z', link: null })
  await company.open('/#waits')
  const merge = page.locator('#waits .quick .press').first()
  await expect(merge).toBeVisible()
  const at = await middle(merge)
  await page.mouse.move(at.x, at.y)
  const { items } = company.answers['page.waits']!
  const [first, asked, ...others] = items
  const stand = { ...(asked!.stand as Ready), is: 'ready' as const, mark: 'other' }
  company.answers['page.waits']!.items = [first!, { ...asked!, n: 92, what: 'Merge the prices', link: 'https://github.com/acme/site/pull/13', mark: 'm92', stand }, ...others]
  company.move('waits')
  await expect.poll(() => markUnder(page, at)).toBe('other')
  await page.waitForTimeout(1_000)
  await page.mouse.click(at.x, at.y)
  await expect(page.getByText(WHY)).toBeVisible()
  // The line lies over nothing that takes a press.
  await page.screenshot({ path: test.info().outputPath('unsent.png') })
  expect(sent(company)).toEqual([])
  await page.mouse.move(at.x, at.y - 200, { steps: 4 })
  await page.mouse.move(at.x, at.y, { steps: 4 })
  await rest(page)
  await page.mouse.click(at.x, at.y)
  await expect.poll(() => sent(company)).toEqual([{ send: 'press', item: 92, mark: 'other' }])
})

/** Break: compare nothing at the click. */
test('a press that began on one question and ends on another sends nothing', async ({ company, page }) => {
  answering(company)
  const one = await PLACES['the card']!(company, page)
  await expect(one).toBeVisible()
  const at = await middle(one)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  // Whatever draws it anew: the page itself waits for the finger.
  await page.evaluate(() => {
    for (const each of document.querySelectorAll<HTMLElement>('#card .needs [data-mark]')) each.dataset.mark = 'other'
  })
  await page.mouse.up()
  await expect(page.getByText(WHY)).toBeVisible()
  expect(sent(company)).toEqual([])
})

/** Thirty questions, with the pointer on a "yes" that he scrolled there. */
async function scrolled(company: Company, page: Page) {
  answering(company)
  await company.open('/#waits')
  const waits = company.answers['page.waits']!
  const [asked] = waits.items
  const alike = (n: number) => ({ ...asked!, n, mark: `m${n}`, what: `Question ${n}?` })
  waits.items = Array.from({ length: 30 }, (_, i) => alike(100 + i))
  company.move('waits')
  const yes = page.locator('#waits .quick .button')
  await expect(yes).toHaveCount(60)
  const at = await middle(yes.first())
  await page.mouse.move(at.x, at.y)
  const to = (await yes.nth(10).boundingBox())!
  await page.mouse.wheel(0, to.y + to.height / 2 - at.y)
  await expect.poll(() => markUnder(page, at)).toBe('m105')
  return { at, waits, alike }
}

/** Break: leave the wheel out. */
test('a question that he scrolled under the pointer takes his press', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A phone has no wheel.')
  const { at } = await scrolled(company, page)
  await rest(page)
  await page.mouse.click(at.x, at.y)
  await expect.poll(() => sent(company).map(({ send }) => send)).toEqual(['ask', 'word'])
})

/** Break: take what stands under the pointer a moment after the wheel for his. */
test('a question that the page puts under the pointer just after he scrolled takes no press', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A phone has no wheel.')
  const { at, waits, alike } = await scrolled(company, page)
  await page.waitForTimeout(150)
  waits.items = waits.items.map((item) => (item.n === 105 ? { ...alike(105), mark: 'other' } : item))
  company.move('waits')
  await expect.poll(() => markUnder(page, at), { intervals: [10] }).toBe('other')
  await page.waitForTimeout(600)
  await page.mouse.click(at.x, at.y)
  await expect(page.getByText(WHY)).toBeVisible()
  expect(sent(company)).toEqual([])
})

/** Break: leave out `marginTop`. */
test('in the chat no other question comes under the pointer as one is answered or goes', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  const waits = company.answers['page.waits']!
  const [asked] = waits.items
  const alike = (n: number) => ({ ...asked!, n, mark: `m${n}`, what: `Question ${n}?`, since: `2026-05-01T08:0${n - 90}:00Z` })
  waits.items = [91, 92, 93, 94].map(alike)
  const talk = await opened(company, page)
  const second = talk.locator('.asked', { hasText: 'Question 92?' })
  await second.locator('.says .button').first().scrollIntoViewIfNeeded()
  await rest(page)
  const at = await middle(second.locator('.says .button').first())
  await page.mouse.move(at.x, at.y)
  const third = () => talk.locator('.asked', { hasText: 'Question 93?' }).evaluate((one) => one.getBoundingClientRect().top)
  const stood = await third()
  // It is answered elsewhere, and is a line then.
  waits.items = [91, 92, 93, 94].map((n) => (n === 92 ? { ...alike(n), question: true, answered: { at: '2026-05-01T09:00:00Z', words: 'yes' } } : alike(n)))
  company.move('waits')
  await expect(second.locator('.says')).toHaveCount(0)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  expect(Math.abs((await third()) - stood)).toBeLessThan(2)
  // The first and the second one go.
  waits.items = [93, 94].map(alike)
  company.move('waits')
  await expect(second).toHaveCount(0)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  expect(await markUnder(page, at)).toBeUndefined()
  // Once he moves away nothing holds a gap open.
  await page.mouse.move(1, 1)
  await expect.poll(() => talk.locator('.log').evaluate((one) => [one.style.paddingBottom, ...[...one.querySelectorAll('li')].map(({ style }) => style.marginTop)].join(''))).toBe('')
})
