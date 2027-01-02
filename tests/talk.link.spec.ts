import type { Page } from '@playwright/test'
import type { Said } from '../page/answers.js'
import { type Company, expect, test } from './open.js'

/** As many as co sends in one part. */
const MOST = 50

const number = (n: number) => `${n}`.padStart(3, '0')
/** The id of the nth message. */
const id = (n: number) => `0a1b2c3d-0000-4000-8000-000000000${number(n)}`

/**
 * A talk of 300 messages that comes in parts as co sends them, with the one of `hidden` counted alone. Every tenth is a
 * sentence from the page. Answers the asks as they came, and `ends`, which says what the newest one is from then on.
 */
function long(company: Company, hidden?: number) {
  Object.assign(company.answers.waits!, { items: [], blockers: [] })
  const all = Array.from({ length: 300 }, (_, i): Said => {
    const n = 300 - i
    const at = { place: `2026-05-01T${number(n)}`, day: '2026-05-01', at: null, text: `Sentence ${n}`, settled: [] }
    return n % 10 ? { ...at, kind: 'said', message: id(n) } : { ...at, kind: 'word', id: `W-0${number(n)}`, task: 'T-0001', readers: [] }
  })
  const asks: string[] = []
  let newest = 300
  company.part = (asked) => {
    asks.push(`${asked}`)
    const [before, said] = [asked.get('before'), asked.get('said')]
    const at = all.findIndex((one) => (one.kind === 'said' && one.message === said) || (one.kind === 'word' && one.id === said))
    if (said && at < 0) return null
    const first = 300 - newest
    const from = said ? Math.max(first, at - MOST / 2) : before ? all.findIndex(({ place }) => place < before) : first
    const part = all.slice(from, from + MOST)
    const entries = part.filter(({ place }) => place !== `2026-05-01T${number(hidden ?? 0)}`)
    return { entries, next: from + MOST < all.length ? part.at(-1)!.place : null, hidden: part.length - entries.length }
  }
  return Object.assign(asks, { ends: (n: number) => { newest = n } })
}

const log = (page: Page) => page.getByRole('region', { name: 'What was said' })
const line = (page: Page, n: number) => log(page).locator('li', { has: page.getByText(`Sentence ${n}`, { exact: true }) })
const top = (page: Page, n: number) => line(page, n).evaluate((one) => one.getBoundingClientRect().top)
const MISSING = 'The message of this link isn’t in this chat, or can’t be shown right now.'

/** The chat stands at the nth message, which alone is marked and has the keyboard. */
async function stands(page: Page, n: number) {
  await expect(line(page, n)).toBeFocused()
  await expect(line(page, n)).toBeInViewport({ ratio: 1 })
  await expect(log(page).locator('[aria-current]')).toHaveCount(1)
  await expect(line(page, n)).toHaveAttribute('aria-current', 'true')
  await expect(page.getByText(MISSING)).toHaveCount(0)
}

// Break: read each part before it, or begin the chat at its end.
test('a link leads to an old message with one read, and all after it can be read', async ({ company, page }, info) => {
  const asks = long(company)
  await company.open(`/#task/T-0001/said/${id(103)}`)
  await stands(page, 103)
  expect(asks.toSorted()).toEqual(['task=T-0001', `task=T-0001&said=${id(103)}`])
  // Its end was not seen.
  expect(company.seen).toEqual([])
  await page.screenshot({ path: info.outputPath('link.png') })
  await expect(line(page, 300)).toBeAttached()
  await expect(line(page, 200)).toHaveCount(0)
  await log(page).getByRole('button', { name: 'Show what was said in between' }).click()
  await expect(log(page).locator('li.yours')).toHaveCount(300 - 78)
  await expect(log(page).locator('li.yours > p')).toHaveText(Array.from({ length: 300 - 78 }, (_, i) => `Sentence ${79 + i}`))
  await expect(log(page).getByRole('button', { name: 'Show what was said in between' })).toHaveCount(0)
  // He pressed below the last one that stood there.
  await expect(line(page, 128)).toBeInViewport()
  await log(page).getByRole('button', { name: 'Earlier' }).click()
  await expect(line(page, 78)).toBeAttached()
  await expect(line(page, 103)).toHaveAttribute('aria-current', 'true')
})

for (const [what, n, name] of [['new message', 297, id(297)], ['new comment of the page', 290, 'W-0290'], ['old comment of the page', 50, 'W-0050'], ['message where two parts meet', 240, 'W-0240'], ['first message', 1, id(1)]] as const)
  test(`a link leads to a ${what}`, async ({ company, page }) => {
    long(company)
    await company.open(`/#task/T-0001/said/${name}`)
    await stands(page, n)
  })

for (const [what, name] of [['hidden', id(103)], ['not there', id(999)]] as const)
  test(`a message that is ${what} is said in one line at the end, and none is marked`, async ({ company, page }) => {
    long(company, 103)
    await company.open(`/#task/T-0001/said/${name}`)
    await expect(page.getByText(MISSING)).toBeInViewport()
    await expect(line(page, 300)).toBeInViewport()
    await expect(log(page).locator('[aria-current]')).toHaveCount(0)
    await expect(log(page).getByRole('button', { name: 'Show what was said in between' })).toHaveCount(0)
  })

test('a page loaded anew stands at the message again, and "back" leads to where he came from', async ({ company, page }) => {
  long(company)
  await company.open('/#notes')
  await page.evaluate((to) => { location.hash = to }, `#task/T-0001/said/${id(103)}`)
  await stands(page, 103)
  await log(page).evaluate((one) => { one.scrollTop = 0 })
  await page.reload()
  await stands(page, 103)
  await page.goBack()
  await expect(log(page)).toBeHidden()
  await expect(page.locator('#card')).toBeVisible()
  // By his own press the chat opens at its end.
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(line(page, 300)).toBeInViewport()
  await expect(log(page).locator('[aria-current]')).toHaveCount(0)
  await page.goBack()
  await page.goBack()
  await expect(page.locator('#card')).toBeHidden()
  await expect(page).toHaveURL(/#notes$/)
})

test('another link leads to its own message in the chat that stands open', async ({ company, page }) => {
  long(company)
  await company.open(`/#task/T-0001/said/${id(103)}`)
  await stands(page, 103)
  for (const n of [299, 33]) {
    await page.evaluate((to) => { location.hash = to }, `#task/T-0001/said/${id(n)}`)
    await stands(page, n)
  }
})

// Break: lead him to the message each time the card is drawn.
test('what comes, and a card that is read anew, leave him where he scrolled to', async ({ company, page }) => {
  const asks = long(company)
  await company.open(`/#task/T-0001/said/${id(103)}`)
  await stands(page, 103)
  await line(page, 90).evaluate((one) => one.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(600)
  const was = await top(page, 90)
  company.move('mail')
  await expect.poll(() => asks.length).toBe(3)
  expect(Math.abs((await top(page, 90)) - was)).toBeLessThan(1)
  // What may be shown has changed, so nothing read before stays.
  company.move('unnamed')
  await expect.poll(() => asks.length).toBe(5)
  await expect(line(page, 103)).toHaveAttribute('aria-current', 'true')
  expect(Math.abs((await top(page, 90)) - was)).toBeLessThan(1)
})

test('what he types while the message is read keeps the keyboard', async ({ company, page }) => {
  long(company)
  const { part } = company
  const comes = Promise.withResolvers<void>()
  company.part = async (asked) => {
    if (asked.has('said')) await comes.promise
    return part(asked) as never
  }
  await company.open(`/#task/T-0001/said/${id(103)}`)
  const text = page.locator('#card').getByRole('textbox', { name: 'Write here' })
  await text.fill('A line')
  comes.resolve()
  await expect(line(page, 103)).toBeInViewport({ ratio: 1 })
  await expect(text).toBeFocused()
})

// Break: say that it is not there wherever it is not held.
test('a card that is read anew says nothing of a message that he was led to', async ({ company, page }) => {
  const asks = long(company)
  await company.open('/#task/T-0001/said/W-0240')
  await stands(page, 240)
  await log(page).evaluate((one) => { one.scrollTop = one.scrollHeight })
  await page.waitForTimeout(600)
  asks.length = 0
  company.move('unnamed')
  await expect.poll(() => asks.length).toBe(1)
  await expect(line(page, 300)).toBeInViewport()
  await expect(page.getByText(MISSING)).toHaveCount(0)
})

for (const [what, n, held] of [['the newest', 299, 290], ['far from what it holds', 201, 120]] as const)
  test(`a link leads to a message newer than what the chat holds, ${what}`, async ({ company, page }) => {
    const asks = long(company)
    asks.ends(held)
    await company.open(`/#task/T-0001/said/${id(held - 1)}`)
    await stands(page, held - 1)
    asks.ends(300)
    await page.evaluate((to) => { location.hash = to }, `#task/T-0001/said/${id(n)}`)
    await stands(page, n)
    await expect(line(page, 300)).toBeAttached()
  })

// Break: let go of what is held and leave the read into the gap on its way: no button reads older ones from then on.
test('a link to a newer message ends the read of what was said in between', async ({ company, page }) => {
  const asks = long(company)
  asks.ends(120)
  await company.open(`/#task/T-0001/said/${id(31)}`)
  await stands(page, 31)
  const { part } = company
  const [between, newest] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  company.part = async (asked) => {
    const answer = part(asked)
    if (asked.has('before')) await between.promise
    else if (!asked.has('said')) await newest.promise
    return answer as never
  }
  const reads = (request: { url: () => string }) => request.url().includes('before=')
  const over = Promise.race([page.waitForEvent('requestfinished', reads), page.waitForEvent('requestfailed', reads)])
  await log(page).getByRole('button', { name: 'Show what was said in between' }).click()
  await expect.poll(() => asks.filter((one) => one.includes('before=')).length).toBe(1)
  asks.length = 0
  asks.ends(300)
  await page.evaluate((to) => { location.hash = to }, `#task/T-0001/said/${id(299)}`)
  await expect.poll(() => asks).toContain('task=T-0001')
  between.resolve()
  await over
  newest.resolve()
  await stands(page, 299)
  await log(page).getByRole('button', { name: 'Earlier' }).click()
  await expect(line(page, 250)).toBeAttached()
})

test('a message whose read got no answer is read again by a press', async ({ company, page }) => {
  long(company)
  const { part } = company
  company.part = (asked) => (asked.has('said') ? null : part(asked))
  await company.open(`/#task/T-0001/said/${id(103)}`)
  await expect(page.getByText(MISSING)).toBeInViewport()
  company.part = part
  await log(page).getByRole('button', { name: 'Read again' }).click()
  await stands(page, 103)
})
