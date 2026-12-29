// Nothing but his own hand moves what he reads, nor takes the keyboard from it.

import type { Locator, Page } from '@playwright/test'
import { type Company, expect as soon, rest, test } from './open.js'

const expect = soon.configure({ timeout: 10_000 })
const WORDS = 'The calendar of the shop shows each day that an order may be driven, and a day that is closed stands grey in it until somebody opens it for a season. '

const words = (n: number) => `${n}: ${WORDS.slice(0, 60 + (n * 37) % 90)}`

test.beforeEach(({ company }) => {
  test.slow()
  const waits = company.answers.waits!
  const [one] = waits.items
  waits.items = Array.from({ length: 40 }, (_, i) => ({
    ...structuredClone(one!), n: i + 1, mark: `m${i}`, what: `Question ${words(i + 1)}`,
    details: { ...structuredClone(one!.details!), why: WORDS.repeat(1 + (i % 4)) },
  }))
  const [task] = company.answers.tasks!.tasks
  task!.rows = Array.from({ length: 40 }, (_, i) => ({ ...structuredClone(task!.rows[0]!), id: `P${i + 1}`, label: `Piece ${words(i + 1)}` }))
})

/** Scrolls to one, with the pointer on it or away, and says how far it has moved since. */
async function reads(page: Page, item: Locator, rests = false) {
  await expect(item).toBeAttached()
  await rest(page)
  await item.evaluate((it) => it.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(500)
  // A browser under load opens the card late, and it moves its lines while it grows.
  await page.evaluate(() => Promise.all([...document.querySelectorAll('#card .page')].flatMap((one) => one.getAnimations()).map(({ finished }) => finished)))
  const { x, y, width, height } = (await item.boundingBox())!
  await page.mouse.move(...(rests ? [x + width / 2, y + height / 2] as const : [1, 1] as const))
  const top = () => item.evaluate((it) => it.getBoundingClientRect().top)
  const was = await top()
  return async () => {
    await expect.poll(async () => Math.abs((await top()) - was)).toBeLessThan(2)
    await page.waitForTimeout(800)
    expect(Math.abs((await top()) - was)).toBeLessThan(2)
  }
}
const opens = (page: Page, name: string) => page.locator('#card .home').getByRole('button', { name }).click({ position: { x: 20, y: 12 } })

/** Where he reads: the address, and each thing there. */
const PLACES = {
  'the list': { path: '/#waits', item: '#waits .waits-line' },
  'the lists without 3D': { path: '/', item: '#waits .waits-line' },
  'the list, one open': { path: '/#waits/1', item: '#waits .waits-line' },
  "the card's page": { path: '/#task/T-0001', item: '#card .page .asks > .ask' },
}

/** What happens while he reads. */
const HAPPENS: Record<string, (company: Company, page: Page) => unknown> = {
  'the last one changes': (company) => {
    company.answers.waits!.items.at(-1)!.what += WORDS
    company.move('waits')
  },
  'the first leaves': (company) => {
    company.answers.waits!.items.shift()
    company.move('waits')
  },
  'many above the edge leave': (company) => {
    company.answers.waits!.items.splice(5, 9)
    company.move('waits')
  },
  'the first grows': (company) => {
    const [first] = company.answers.waits!.items
    first!.what += WORDS.repeat(5)
    first!.details!.why += WORDS.repeat(9)
    company.move('waits')
  },
  'what may be shown changes': (company) => company.move('unnamed'),
  'the server starts anew': (company) => company.starts(),
  'one read gets no answer': (company) => {
    delete company.answers.waits
    company.move('waits')
  },
}

/** What happens between the edge and the line that his pointer rests on. */
const NEARER: typeof HAPPENS = {
  'the one above it grows': (company) => {
    company.answers.waits!.items[20]!.what += WORDS.repeat(3)
    company.move('waits')
  },
}

// Breaks: make the change in `steady` alone; leave `under` out of `steady`;
// scroll in `update` of waits.js or in `stay` of card.js; leave `minHeight` out of `steadies`.
for (const rests of [false, true])
  for (const [where, { path, item }] of Object.entries(PLACES))
    for (const [what, happens] of Object.entries(rests ? { ...HAPPENS, ...NEARER } : HAPPENS))
      test(`${where} stands still as ${what}${rests ? ', under his pointer' : ''}`, async ({ company, page }) => {
        await company.open(path)
        if (where === "the card's page") await opens(page, 'Open Waits for you')
        const stands = await reads(page, page.locator(item).filter({ hasText: 'Question 22:' }), rests)
        company.reads()
        await happens(company, page)
        await expect.poll(() => company.reads()).toContain('waits')
        await stands()
      })

// Breaks: go in `below` of page/steady.js by the pixels of the window.
test('what he reads stands still on a page that is still opening', async ({ company, page }) => {
  company.styled = (css) => css.replace('animation: rise 0.22s', 'animation: rise 60s')
  await company.open('/#task/T-0001')
  await opens(page, 'Open Waits for you')
  const items = page.locator(PLACES["the card's page"].item)
  const item = items.filter({ hasText: 'Question 22:' })
  await item.evaluate((it) => it.scrollIntoView({ block: 'center' }))
  // Neither tells of the size that the page is drawn in.
  const top = () => item.evaluate((it: HTMLElement) => it.offsetTop - it.closest('.inside')!.scrollTop)
  const was = await top()
  await HAPPENS['the first grows']!(company, page)
  await expect(items.first()).toContainText(WORDS.repeat(5))
  expect(Math.abs((await top()) - was)).toBeLessThan(2)
  expect(await page.locator('#card .page').evaluate((opening) => opening.getAnimations().length)).toBe(1)
})

// Breaks: leave out of `hold` that one that sticks to an edge says nothing; let `lines` look into the first of `seen` alone.
for (const rests of [false, true])
  test(`what he reads of a role stands still as a part above it leaves${rests ? ', his pointer on the list that sticks beside it' : ''}`, async ({ company, page }, { project }) => {
    const sticks = project.name !== 'android'
    test.skip(rests && !sticks, 'On a phone the list stands above the text.')
    const [role] = company.answers.roles!.roles
    role!.prompt = Array.from({ length: 40 }, (_, i) => ({ depth: 1, title: `Part ${i + 1}`, text: `Text ${words(i + 1)}` }))
    await company.open('/#roles')
    const text = (n: number) => page.locator('#roles .text').filter({ hasText: `Text ${n}:` })
    const stands = await reads(page, text(22))
    const list = page.locator('#roles nav')
    const top = () => list.evaluate((it) => it.getBoundingClientRect().top)
    const stuck = await top()
    if (sticks) expect(stuck).toBeGreaterThanOrEqual(0)
    if (rests) await list.getByRole('link').first().hover()
    role!.prompt.splice(4, 3)
    company.move('staff')
    await expect(text(5)).toHaveCount(0)
    if (sticks) expect(await top()).toBe(stuck)
    await stands()
  })

/** Which pieces of a card end while he reads. */
const ENDS = { 'the first one ends': [0, 1], 'all that he sees above it end': [6, 14] } as const

// Breaks: leave the words out of `hold`; let `lines` take the first two of `seen`.
for (const rests of [false, true])
  for (const [what, [from, many]] of Object.entries(ENDS))
    test(`the pieces of a card stand still as ${what}${rests ? ', under his pointer' : ''}`, async ({ company, page }) => {
      await company.open('/#task/T-0001')
      await opens(page, 'Open Pieces')
      const stands = await reads(page, page.locator('#card .page .pieces > li').filter({ hasText: 'Piece 22:' }), rests)
      company.answers.tasks!.tasks[0]!.rows.splice(from, many)
      company.streamed.length = 0
      company.move('store')
      await expect.poll(() => company.streamed.length).toBeGreaterThan(0)
      await stands()
    })

// Break: leave `rested` out of source.js.
test('news that comes while he scrolls waits until he rests', async ({ company, page }) => {
  await company.open('/#waits')
  const item = page.locator('#waits .waits-line').filter({ hasText: 'Question 22:' })
  await reads(page, item)
  // He scrolls to and fro, so that no end of the list stops him.
  const hand = await page.evaluateHandle(async () => {
    const hand = { scrolls: true }
    let step = 1
    const go = () => {
      if (!hand.scrolls) return
      scrollBy({ top: (step = -step), behavior: 'instant' })
      requestAnimationFrame(go)
    }
    const begun = new Promise((done) => addEventListener('scroll', done, { once: true }))
    go()
    await begun
    return hand
  })
  company.answers.waits!.items.splice(5, 5)
  const heard = page.waitForResponse((answer) => answer.url().includes('page.follow'))
  company.move('waits')
  await heard
  await rest(page)
  const sixth = page.locator('#waits .waits-line').filter({ hasText: 'Question 6:' })
  const ended = 'It no longer waits for you.'
  await expect(sixth).not.toContainText(ended)
  await hand.evaluate((hand) => { hand.scrolls = false })
  await expect(sixth).toContainText(ended)
})

// Break: let the browser open it by itself.
test('a question that he opens stays under his hand as the one above it folds', async ({ company, page }) => {
  await company.open('/#waits/3')
  const line = (n: number) => page.locator('#waits .waits-line').filter({ hasText: `Question ${n}:` })
  await expect(line(3).locator('details').first()).toHaveAttribute('open')
  const title = line(5).locator('summary').first()
  await title.evaluate((it) => it.scrollIntoView({ block: 'center' }))
  await rest(page)
  const was = (await title.boundingBox())!.y
  await title.click()
  await expect(line(5).locator('details').first()).toHaveAttribute('open')
  await expect(line(3).locator('details').first()).not.toHaveAttribute('open')
  expect(Math.abs((await title.boundingBox())!.y - was)).toBeLessThan(2)
  await title.press('Enter')
  await expect(line(5).locator('details').first()).not.toHaveAttribute('open')
})

// Break: leave out what takes the height away in `steadies`.
test('the page keeps no height once all is read, also where he goes to another view meanwhile', async ({ company, page }) => {
  await company.open('/#waits')
  await expect(page.locator('#waits .waits-line').nth(38)).toBeAttached()
  await rest(page)
  await page.evaluate(() => {
    const main = document.querySelector('main')!
    const sees = new MutationObserver(() => {
      if (!main.style.minHeight) return
      sees.disconnect()
      location.hash = '#missed'
    })
    sees.observe(main, { attributes: true, attributeFilter: ['style'] })
  })
  company.move('unnamed')
  await expect(page).toHaveURL(/#missed$/)
  await expect(page.locator('#waits .waits-line').nth(38)).toBeAttached()
  await expect(page.locator('main')).toHaveCSS('min-height', /^(0px|auto)$/)
})

// Break: focus the way back in `open` of card.js each time.
test('a card that is built anew takes the keyboard only where it had it', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  await page.locator('#card .needs').getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
  const has = () => page.evaluate(() => document.activeElement?.closest('#card .page') !== null)
  const anew = async () => {
    const old = await page.locator('#card .page').elementHandle()
    company.move('unnamed')
    await expect.poll(() => old!.evaluate((it) => it.isConnected)).toBe(false)
    await expect(page.locator('#card .page .asks > .ask').nth(38)).toBeAttached()
    await rest(page)
  }
  await expect.poll(has).toBe(true)
  await anew()
  expect(await has()).toBe(true)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await anew()
  expect(await has()).toBe(false)
})
