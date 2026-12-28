import type { Page } from '@playwright/test'
import type { Said } from '../page/answers.js'
import { expect, rest, test, type Company } from './open.js'

const edge = (page: Page) => page.locator('#needs')
const card = (page: Page) => page.locator('#card')
const bar = (page: Page) => page.getByRole('navigation', { name: 'What waits for you' })
const next = (page: Page) => bar(page).getByRole('button', { name: 'The next one' })

/** Takes what the list holds of these off it, as the company does once it is settled. */
function settle(company: Company, ...whats: string[]) {
  const waits = company.answers.waits!
  waits.items = waits.items.filter(({ what }) => !whats.includes(what))
  waits.blockers = waits.blockers.filter(({ what }) => !whats.includes(what))
  company.move('waits')
}

/** Break: count a question as one without a task while the tasks are still read. */
test('pressed before the tasks are read, the number leads to the first question on its task', async ({ company, page }) => {
  let come = () => {}
  company.held.tasks = new Promise<void>((done) => (come = done))
  await company.open()
  await edge(page).click()
  await expect(card(page)).toContainText('Reading the task…')
  expect(new URL(page.url()).hash).toBe('#task/T-0001')
  come()
  await expect(card(page).getByRole('heading', { name: 'Garden shop' })).toBeVisible()
  await expect(bar(page)).toContainText('1 of')
})

/** Every question belongs to a task that the page does not show. */
function hide(company: Company) {
  const waits = company.answers.waits!
  for (const { details } of waits.items) if (details) details.task = 'T-9999'
  for (const one of waits.blockers) one.blocker.task = 'T-9999'
  waits.items = waits.items.filter(({ details }) => details?.task)
  waits.hidden = 0
}

/** Break: close the card where the address names a task that is not shown. */
test('pressed before the tasks are read, a question of a task that is not shown is found all the same', async ({ company, page }) => {
  hide(company)
  let come = () => {}
  company.held.tasks = new Promise<void>((done) => (come = done))
  await company.open()
  await edge(page).click()
  await expect(card(page)).toContainText('Reading the task…')
  come()
  await expect(card(page).getByRole('heading', { name: 'Without a task' })).toBeVisible()
  await expect(card(page).locator('.ask').first()).toBeVisible()
  await expect(bar(page)).toContainText('Without a task')
})

/** Break: let the walk go on while the tasks are read. */
test('loaded anew, the card without a task stands however late the tasks come', async ({ company, page }) => {
  hide(company)
  await company.open()
  await edge(page).click()
  await expect(card(page).getByRole('heading', { name: 'Without a task' })).toBeVisible()
  let come = () => {}
  company.held.tasks = new Promise<void>((done) => (come = done))
  await page.clock.install()
  await page.reload()
  await expect(card(page).getByRole('heading', { name: 'Without a task' })).toBeVisible()
  await expect(edge(page)).toHaveText(/\d/)
  await page.clock.runFor(3_000)
  await expect(bar(page)).toBeHidden()
  await expect(card(page).getByRole('heading', { name: 'Without a task' })).toBeVisible()
  come()
  await expect(card(page).locator('.ask').first()).toBeVisible()
  await expect(bar(page)).toContainText('Without a task')
})

/** Breaks: turn the card by itself; say "nothing" while a thing without a task waits; or count what the list holds, whatever he answered here. */
test('an answered card stays, and the bar leads on until nothing waits', async ({ company, page, isMobile }, info) => {
  if (isMobile) await page.setViewportSize({ width: 390, height: 844 })
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'Item 1: yes', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'Item 1: yes', undoable: false } }
  }
  const waits = company.answers.waits!
  waits.hidden = 0
  waits.items = waits.items.filter(({ n }) => n !== 2)
  await company.open()
  await expect(edge(page)).toHaveText('3')
  await expect(page.locator('#count')).toContainText('3things wait for you')
  await page.screenshot({ path: info.outputPath('edge.png') })
  await edge(page).click()
  await expect(card(page).getByRole('heading', { name: 'Garden shop' })).toBeVisible()
  await expect(bar(page)).toContainText('1 of 3')
  await page.screenshot({ path: info.outputPath('card.png') })
  await card(page).locator('.needs .advise').click()
  await expect(card(page).locator('.needs')).toContainText('You answered: yes')
  await expect(bar(page)).toContainText('Done')
  await card(page).getByRole('button', { name: 'Next question' }).click()
  await expect(card(page).getByRole('heading', { name: 'Bus times' })).toBeVisible()
  await expect(bar(page)).toContainText('1 of 2')
  // The list has not heard of his answer yet.
  await expect(edge(page)).toHaveText('2')
  await expect(page.locator('#count')).toContainText('2things wait for you')
  settle(company, 'Offer delivery on Sundays?', 'Which town comes second?')
  await expect(card(page).locator('.needs')).toContainText('It no longer waits for you.')
  await next(page).click()
  await expect(card(page).getByRole('heading', { name: 'Without a task' })).toBeVisible()
  await expect(card(page).locator('.ask')).toHaveText([/Order new paper/])
  await expect(edge(page)).toHaveText('1')
  await page.waitForTimeout(600)
  await page.screenshot({ path: info.outputPath('rest.png') })
  settle(company, 'Order new paper')
  await expect(bar(page)).toContainText('Done')
  await expect(edge(page)).toBeHidden()
  await expect(page.locator('#count')).toBeEmpty()
})

/** Break: count the tasks in place of the questions, go to the first question of the task before, leave out the last stop, keep the bar for a card that was opened by its name, or let the arrow back have the focus first. */
test('the keys lead to the next and back, and close', async ({ company, page }) => {
  await company.open()
  await expect(edge(page)).toHaveText('5')
  await edge(page).focus()
  await page.keyboard.press('Enter')
  await expect(bar(page)).toContainText('1 of 5')
  await expect(card(page).getByRole('heading', { name: 'Garden shop' })).toBeFocused()
  await next(page).focus()
  await page.keyboard.press('Enter')
  // The second question of the same task: the card stays, and the button keeps the keyboard.
  await expect(bar(page)).toContainText('2 of 5')
  await expect(card(page).getByRole('heading', { name: 'Garden shop' })).toBeVisible()
  await expect(card(page).locator('.needs .say')).toHaveText('Merge the calendar')
  await expect(next(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(bar(page)).toContainText('3 of 5')
  await expect(card(page).getByRole('heading', { name: 'Bus times' })).toBeVisible()
  await expect(next(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(bar(page)).toContainText('Without a task, 4 to 5 of 5')
  await expect(card(page)).toContainText('1 more waits, hidden on this page.')
  await bar(page).getByRole('button', { name: 'The one before' }).click()
  await expect(bar(page)).toContainText('3 of 5')
  // Back to the last question of the task before, not to its first.
  await bar(page).getByRole('button', { name: 'The one before' }).click()
  await expect(bar(page)).toContainText('2 of 5')
  await expect(card(page).locator('.needs .say')).toHaveText('Merge the calendar')
  await page.keyboard.press('Escape')
  await expect(card(page)).toBeHidden()
  await page.goto('http://page.test/#task/T-0001')
  await expect(card(page).getByRole('heading', { name: 'Garden shop' })).toBeVisible()
  await expect(bar(page)).toBeHidden()
})

/** Break: wait for the browser to say that the card before has folded away. */
test('the next card comes in its time though the browser draws no picture', async ({ company, page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Animation.prototype, 'finished', { get: () => new Promise(() => {}) })
  })
  await company.open()
  await edge(page).click()
  await expect(bar(page)).toContainText('1 of 5')
  await next(page).click()
  await next(page).click()
  await expect(card(page).getByRole('heading', { name: 'Bus times' })).toBeVisible()
})

/** Break: go on after `leave()` in `turn` though another press came. */
test('of two presses on the bar while a page of the card closes, the last alone moves', async ({ company, page }) => {
  await company.open()
  await edge(page).click()
  await expect(bar(page)).toContainText('1 of 5')
  await next(page).click()
  await next(page).click()
  await expect(card(page).getByRole('heading', { name: 'Bus times' })).toBeVisible()
  await expect(card(page).locator('.stage')).not.toHaveAttribute('inert')
  await card(page).getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await expect(card(page).getByRole('button', { name: 'Back' })).toBeVisible()
  // The browser takes its time to go back, and he presses the other arrow meanwhile.
  const said = await page.evaluate(async () => {
    const back = history.back.bind(history)
    const [before, next] = document.querySelectorAll<HTMLButtonElement>('nav.walk button')
    const words = document.querySelector('nav.walk p')!
    const said: string[] = []
    new MutationObserver(() => said.push(words.textContent!)).observe(words, { childList: true })
    history.back = () => {
      before!.click()
      setTimeout(back, 50)
    }
    next!.click()
    while (!said.some((one) => one.startsWith('2 '))) await new Promise(requestAnimationFrame)
    return said
  })
  expect(said.filter((one) => one.startsWith('Without'))).toEqual([])
})

/** Break: let the first card take presses at once. */
test('the second tap of two on the button presses nothing on the card', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  await company.open()
  await expect(edge(page)).toHaveText('5')
  await page.clock.pauseAt('2026-05-04T12:01:00Z')
  await edge(page).click()
  await expect(card(page).locator('.needs .advise')).toBeVisible()
  await expect(card(page).locator('.stage')).toHaveAttribute('inert')
  await page.clock.runFor(500)
  await expect(card(page).locator('.stage')).not.toHaveAttribute('inert')
})

/** Break: go on while a page of the card is open, or take a list that has no answer for an empty one. */
test('the card stays while he reads a page of it, and while nobody knows what waits', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  await company.open()
  await edge(page).click()
  await expect(bar(page)).toContainText('1 of 5')
  const { waits } = company.answers
  delete company.answers.waits
  company.move('waits')
  await expect(page.locator('#lost')).toHaveText('What waits for you can’t be updated right now. You see the last state.')
  await page.clock.runFor(5_000)
  await expect(card(page).getByRole('heading', { name: 'Garden shop' })).toBeVisible()
  company.answers.waits = waits
  company.move('waits')
  await card(page).getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  settle(company, 'Offer delivery on Sundays?', 'Merge the calendar')
  await expect(bar(page)).toContainText('Done')
  await page.clock.runFor(5_000)
  await expect(card(page).getByRole('button', { name: 'Back' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Back' }).click()
  await page.clock.runFor(5_000)
  await expect(card(page).getByRole('heading', { name: 'Garden shop' })).toBeVisible()
  await next(page).click()
  await page.clock.runFor(1_000)
  await expect(card(page).getByRole('heading', { name: 'Bus times' })).toBeVisible()
})

/** Break: take the bar's room from the card, or let the button lie over the end of a view. */
test('the walk shows all answers of a question at once, and its button covers nothing', async ({ company, page, isMobile }, info) => {
  company.answers.waits!.items.splice(1, 1)
  for (const [width, height] of isMobile ? [[390, 664], [393, 659]] : [[1280, 800], [1440, 900], [1512, 860]]) {
    await page.setViewportSize({ width, height })
    await company.open()
    await edge(page).click()
    await expect(card(page).locator('.needs .says .button')).toHaveCount(3)
    const over = () => card(page).locator('.needs > .body').evaluate((one) => one.scrollHeight - one.clientHeight)
    await page.screenshot({ path: info.outputPath(`card-${width}-${height}.png`) })
    expect(await over()).toBeLessThanOrEqual(1)
    await page.keyboard.press('Escape')
    await expect(card(page)).toBeHidden()
    if (!isMobile) continue
    await page.screenshot({ path: info.outputPath(`lists-${width}-${height}.png`) })
    // Over a list it stands in the head.
    await expect(edge(page)).toHaveCSS('position', 'static')
  }
})

/** Two questions of one task that sound the same, with sentences between and after them. */
function alike(company: Company) {
  const waits = company.answers.waits!
  const [first] = waits.items
  const second = structuredClone(first!)
  Object.assign(second, { n: 9, mark: 'e9', what: 'Offer delivery on Mondays?', since: '2026-05-04T10:00:00Z' })
  waits.items = [first!, second]
  waits.blockers = []
  waits.hidden = 0
  const at = (n: number) => {
    const time = `${n > 40 ? '11' : n > 20 ? '09' : '08'}:${`${n % 60}`.padStart(2, '0')}:00`
    return { place: `2026-05-04T${time}/${n}`, day: '2026-05-04', at: `2026-05-04T${time}Z`, kind: 'answer', id: `A-${n}`, by: 'lead-1', text: `Sentence ${n}` } as unknown as Said
  }
  company.answers['page.talk'] = { entries: Array.from({ length: 60 }, (_, i) => at(60 - i)), next: null, hidden: 0 }
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'An answer', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'An answer', undoable: false } }
  }
}
const MONDAYS = 'Offer delivery on Mondays?'
const SUNDAYS = 'Offer delivery on Sundays?'
/** How far below the top of what scrolls round it one of the questions stands. */
const below = (page: Page, what: string) =>
  card(page).locator('.page .ask').filter({ has: page.getByRole('heading', { name: what }) }).evaluate((one) => {
    const round = one.closest('.log') ?? one.closest('.inside')!
    return Math.abs(one.getBoundingClientRect().top - round.getBoundingClientRect().top)
  })

/** Breaks: open the chat at a question; leave the chat where it is at "›"; or turn the card under the chat. */
test('the chat opens at its end, and a step on the bar leads it to the next question', async ({ company, page }, info) => {
  alike(company)
  await company.open()
  await edge(page).click()
  await expect(bar(page)).toContainText('1 of 2')
  await next(page).click()
  await expect(bar(page)).toContainText('2 of 2')
  await expect(card(page).locator('.needs .say')).toHaveText(MONDAYS)
  await card(page).getByRole('button', { name: /^Chat/ }).click()
  await expect(card(page).locator('.log').getByText('Sentence 60', { exact: true })).toBeInViewport()
  await expect(bar(page)).toContainText('2 of 2')
  await page.screenshot({ path: info.outputPath('second.png') })
  await next(page).click()
  await expect(bar(page)).toContainText('1 of 2')
  await expect.poll(() => below(page, SUNDAYS)).toBeLessThan(20)
  await next(page).click()
  await expect(bar(page)).toContainText('2 of 2')
  await expect.poll(() => below(page, MONDAYS)).toBeLessThan(20)
  await rest(page)
  await card(page).locator('.log .ask').filter({ hasText: MONDAYS }).getByRole('button', { name: /^yes/ }).click()
  await expect.poll(() => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))).toMatchObject([{ says: 'answer', item: 9, mark: 'e9', text: 'yes' }])
  await expect(bar(page)).toContainText('Done')
  expect(await below(page, MONDAYS)).toBeLessThan(20)
  await card(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(card(page).locator('.needs .say')).toHaveText(MONDAYS)
  await next(page).click()
  await expect(card(page).locator('.needs .say')).toHaveText(SUNDAYS)
  await expect(bar(page)).toContainText('1 of 1')
})

/** Break: open the page at its top. */
test('the page of all questions of a task opens at the one that stands on the card', async ({ company, page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  alike(company)
  await company.open()
  await edge(page).click()
  await next(page).click()
  await expect(card(page).locator('.needs .say')).toHaveText(MONDAYS)
  await rest(page)
  await card(page).locator('.needs').getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
  await expect(card(page).locator('.page .ask')).toHaveCount(2)
  await expect(card(page).locator('.page').getByRole('heading', { name: MONDAYS })).toBeInViewport({ ratio: 1 })
  await expect(card(page).locator('.page').getByRole('heading', { name: SUNDAYS })).not.toBeInViewport()
})

/** Two steps on the bar of an open chat lead round to the second question. */
async function stepsTo(page: Page, what: string) {
  await expect(card(page).locator('.log .ask')).toHaveCount(2)
  await next(page).click()
  await expect(bar(page)).toContainText('1 of 2')
  await next(page).click()
  await expect.poll(() => below(page, what)).toBeLessThan(20)
}

/** Break: leave out which question stood when the card was cleared. */
test('a chat that is read anew stands at the same question, on the bar too', async ({ company, page }) => {
  alike(company)
  await company.open()
  await edge(page).click()
  await next(page).click()
  await card(page).getByRole('button', { name: /^Chat/ }).click()
  await stepsTo(page, MONDAYS)
  const old = await page.$('#card .page')
  company.move('unnamed')
  await expect.poll(() => old!.evaluate((one) => one.isConnected)).toBe(false)
  await expect(card(page).locator('.log .ask')).toHaveCount(2)
  await expect(bar(page)).toContainText('2 of 2')
  await expect.poll(() => below(page, MONDAYS)).toBeLessThan(20)
})

/** Break: forget the question where the tasks are read before what waits. */
test('a chat stands at the same question where what waits is read last', async ({ company, page }) => {
  alike(company)
  Object.assign(company.answers.tasks!, { unread: 2, unread_in: ['T-0008', 'T-0009'] })
  await company.open()
  await edge(page).click()
  await next(page).click()
  await card(page).getByRole('button', { name: /^Chat/ }).click()
  await stepsTo(page, MONDAYS)
  const old = await page.$('#card .page')
  const late = Promise.withResolvers<void>()
  company.held.waits = late.promise
  company.move('unnamed')
  await expect.poll(() => old!.evaluate((one) => one.isConnected)).toBe(false)
  await expect(page.locator('#unread')).toHaveText('2 tasks can’t be read whole: T-0008, T-0009')
  late.resolve()
  await expect(card(page).locator('.log .ask')).toHaveCount(2)
  await expect(bar(page)).toContainText('2 of 2')
  await expect.poll(() => below(page, MONDAYS)).toBeLessThan(20)
})

/** Break: go on to the next one once the chat is closed. */
test('a card that was opened by its name stays at the answered one once the chat is closed', async ({ company, page }) => {
  alike(company)
  await company.open('/#task/T-0001')
  await card(page).getByRole('button', { name: /^Chat/ }).click()
  await expect(card(page).locator('.log .ask')).toHaveCount(2)
  await rest(page)
  await card(page).locator('.log .ask').filter({ hasText: SUNDAYS }).getByRole('button', { name: /^yes/ }).click()
  await expect(card(page).locator('.log .ask.landed')).toHaveCount(1)
  await card(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(card(page).locator('.needs .say')).toHaveText(SUNDAYS)
  await expect(card(page).locator('.needs')).toContainText('You answered: yes')
  await card(page).getByRole('button', { name: 'Next question' }).click()
  await expect(card(page).locator('.needs .say')).toHaveText(MONDAYS)
})
