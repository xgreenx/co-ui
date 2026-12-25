// Where he stands in the chat: what he sees stays where it is, whatever comes, grows or goes.

import type { Locator, Page } from '@playwright/test'
import type { Said, Talk } from '../page/answers.js'
import { type Company, expect, rest, test } from './open.js'
import { opened, page, said, writing } from './talk.js'

// Breaks: tell of the newest entry that is drawn, and one that the page does not know stays new for good; tell without a look at how far he scrolled; or tell of each look.
test('the talk is read once its end was seen, down to its newest entry, and once', async ({ company, page: tab }) => {
  const { place, log, says } = await read(company, tab, 40)
  const end = () => log.evaluate((log) => log.scrollTo(0, log.scrollHeight))
  await expect.poll(() => company.seen).toEqual([{ send: 'seen', task: 'T-0001', place: 'p40' }])
  await log.hover()
  await tab.mouse.wheel(0, -600)
  await expect.poll(() => log.evaluate((log) => log.scrollHeight - log.scrollTop - log.clientHeight)).toBeGreaterThan(50)
  const unknown = { ...later(51), place: 'p52', kind: 'later' } as unknown as Said
  says(unknown, { ...later(50), place: 'p51' })
  await expect(log.getByText('Sentence 50')).toBeAttached()
  await tab.waitForTimeout(300)
  expect(company.seen).toHaveLength(1)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  await end()
  await expect.poll(() => company.seen.map(({ place }) => place)).toEqual([expect.any(String), 'p52'])
})

/** Breaks: leave the questions out of the chat; put them at its end; open at a question; leave out a sign. */
test('the chat opens at its end, each time, and a sign leads to the question that waits longest', async ({ company, page }, info) => {
  await page.clock.setFixedTime('2026-05-04T12:00:00Z')
  const at = (n: number, hour: string): Said => ({ ...said(n), day: '2026-05-04', at: `2026-05-04T${hour}:00Z` })
  const [older, newer] = [Array.from({ length: 30 }, (_, i) => at(30 - i, '08:00')), Array.from({ length: 30 }, (_, i) => at(60 - i, '11:00'))]
  company.answers['page.talk'] = { entries: [...newer, ...older], next: null, hidden: 0 }
  const talk = await opened(company, page)
  const [first, second] = [talk.locator('.asked').nth(0), talk.locator('.asked').nth(1)]
  await expect(first).toContainText('Offer delivery on Sundays?')
  await expect(second).toContainText('Merge the calendar')
  const end = talk.getByText('Sentence 60', { exact: true })
  await expect(end).toBeInViewport()
  await expect(first).not.toBeInViewport()
  const sign = talk.getByRole('button', { name: '2 questions above', exact: true })
  await sign.click()
  await expect(first.locator('.what')).toBeInViewport({ ratio: 1 })
  await expect(first.getByRole('button', { name: /^yes advised/ })).toBeInViewport()
  await expect(sign).toBeHidden()
  const top = (one: Locator) => one.evaluate((element) => element.getBoundingClientRect().top)
  await expect.poll(async () => Math.abs((await top(first)) - (await top(talk.locator('.log'))))).toBeLessThan(16)
  await page.screenshot({ path: info.outputPath('asked.png') })
  await expect(end).not.toBeInViewport()
  const lines = await talk.locator('.log > ul > li > :first-child').allTextContents()
  expect(lines.slice(29, 33)).toEqual([
    'Sentence 30',
    expect.stringContaining('Offer delivery on Sundays?'),
    expect.stringContaining('Merge the calendar'),
    'Sentence 31',
  ])
  await page.locator('#card').getByRole('button', { name: 'Back' }).click()
  await expect(talk).toBeHidden()
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(end).toBeInViewport()
  await expect(sign).toBeVisible()
})

/** Breaks: `settle()` for `settle.anew()` in `goes`; begin the rest as the log starts to roll alone, and the yes that rolls in late takes the tap. */
for (const [how, reducedMotion] of [['at once', 'reduce'], ['rolling', 'no-preference']] as const)
  test(`a yes that a jump to what is new brings under the finger ${how} takes no tap in that moment`, async ({ company, page }) => {
    const at = (n: number, hour: string): Said => ({ ...said(n), day: '2026-05-04', at: `2026-05-04T${hour}:00Z` })
    company.answers['page.talk'] = { entries: Array.from({ length: 60 }, (_, i) => at(60 - i, i < 30 ? '11:00' : '08:00')), next: null, hidden: 0 }
    await page.emulateMedia({ reducedMotion })
    await page.clock.setFixedTime('2026-05-04T12:00:00Z')
    const { talk } = await writing(company, page)
    await expect(talk.getByText('Sentence 60', { exact: true })).toBeInViewport()
    // Above the end, where what comes stands out of sight.
    await talk.locator('.asked').first().evaluate((one) => one.scrollIntoView({ block: 'start' }))
    const waits = company.answers['page.waits']!
    const late = { ...structuredClone(waits.items[0]!), n: 77, what: 'Open on Mondays too?', since: '2026-05-04T11:30:00+00:00' }
    company.answers['page.waits'] = { ...waits, items: [...waits.items, late] }
    company.move('waits')
    const more = talk.getByRole('button', { name: '1 new below' })
    await expect(more).toBeVisible()
    const yes = talk.locator('.asked', { hasText: 'Open on Mondays too?' }).getByRole('button', { name: /^yes/ })
    const went = () => company.sent.map(({ send }) => send).filter((send) => send === 'ask' || send === 'word')
    // Long after it came he goes down to it, and his finger is on it as it comes into sight.
    await page.waitForTimeout(700)
    await more.click()
    await yes.evaluate((one) => new Promise<void>((done) => {
      const log = one.closest('.log')!
      const tap = () => {
        if (one.getBoundingClientRect().bottom > log.getBoundingClientRect().bottom) return void requestAnimationFrame(tap)
        one.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
        done()
      }
      tap()
    }))
    await page.waitForTimeout(100)
    await expect(page.locator('dialog.say')).toBeHidden()
    expect(went()).toEqual([])
    await page.waitForTimeout(1_500)
    await yes.click()
    await expect.poll(went).toEqual(['ask', 'word'])
  })

/** A chat of many sentences with a question in the middle, and how far each stands from the top of the log. */
async function long(company: Company, tab: Page) {
  await tab.clock.setFixedTime('2026-05-04T12:00:00Z')
  const at = (n: number, hour: string): Said => ({ ...said(n), day: '2026-05-04', at: `2026-05-04T${hour}:00Z` })
  const talk: Talk = { entries: Array.from({ length: 60 }, (_, i) => at(60 - i, i < 30 ? '11:00' : '08:00')), next: null, hidden: 0 }
  company.answers['page.talk'] = talk
  const place = await opened(company, tab)
  const log = place.locator('.log')
  await expect(log.getByText('Sentence 60', { exact: true })).toBeInViewport()
  // The page grows into its place for a moment.
  await tab.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map(({ finished }) => finished)))
  const top = (words: string) => log.getByText(words, { exact: true }).evaluate((one) => Math.round(one.getBoundingClientRect().top))
  /** Another way to say the first question, of many lines. */
  const grows = (words: string) => {
    company.answers['page.waits']!.items[0].details!.because = words
    company.answers['page.waits']!.items[0].what = words
    company.move('waits')
  }
  return { place, log, top, grows, says: (n: number) => (talk.entries.unshift(at(n, '11:30')), company.move('mail')) }
}

/** Breaks: put the words of a sign in anew at each scroll (WebKit); centre both signs in one row. */
test('a sign takes a press while the chat still rolls, and stands where it stood once the other comes', async ({ company, page: tab }) => {
  const { place, log, says } = await long(company, tab)
  const sign = place.getByRole('button', { name: /questions above$/ })
  await expect(sign).toBeVisible()
  /** Its middle: a button that is pressed is drawn a little smaller. */
  const middle = () => sign.boundingBox().then((box) => ({ x: Math.round(box!.x + box!.width / 2), y: Math.round(box!.y + box!.height / 2) }))
  const { x, y } = await middle()
  says(61)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  expect(await middle()).toEqual({ x, y })
  await tab.mouse.move(x, y)
  await tab.mouse.down()
  for (let i = 0; i < 5; i++) {
    await log.evaluate((one) => new Promise((done) => {
      one.addEventListener('scroll', () => requestAnimationFrame(done), { once: true })
      one.scrollTop -= 5
    }))
  }
  await tab.mouse.up()
  await expect(place.locator('.asked').first().locator('.what')).toBeInViewport({ ratio: 1 })
})

/** Break: measure in `top` without the size that the page is drawn at. */
test('what comes while the chat still opens is new below, and moves nothing', async ({ company, page: tab }) => {
  // As slow as it takes to see it.
  await tab.addInitScript(() => addEventListener('animationstart', ({ target }) => {
    if (target instanceof Element && target.matches('.page')) for (const one of target.getAnimations()) one.playbackRate = 0.1
  }, true))
  Object.assign(company.answers['page.waits']!, { items: [], blockers: [] })
  company.answers['page.talk'] = page(60, 1)
  const place = await opened(company, tab)
  const log = place.locator('.log')
  await expect(log.getByText('Sentence 60', { exact: true })).toBeAttached()
  const stood = await log.evaluate((one) => one.scrollTop)
  company.answers['page.talk'] = page(61, 1)
  company.move('mail')
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  expect(await tab.locator('#card .page').evaluate((one) => one.getAnimations().length)).toBeGreaterThan(0)
  expect(await log.evaluate((one) => one.scrollTop)).toBe(stood)
})

/** Break: leave out what `keep` puts back; Safari does it by itself nowhere, and the page tells it to do nothing. */
test('the reader keeps his place while the question above grows and sentences come', async ({ company, page: tab }) => {
  const { log, top, grows, says, place } = await long(company, tab)
  /** Scrolls to a sentence, and waits until the browser says so: Safari does that some time later. */
  const go = (to: string, block: ScrollLogicalPosition) =>
    log.getByText(to, { exact: true }).evaluate((one, block) => {
      const heard = new Promise((done) => one.closest('.log')!.addEventListener('scroll', () => requestAnimationFrame(done), { once: true }))
      one.scrollIntoView({ block })
      return heard
    }, block)
  await log.hover()
  for (const [to, words] of [['Sentence 50', 'Many lines. '.repeat(60)], ['Sentence 60', 'Short again?']] as const) {
    await go(to, 'end')
    const before = await top(to)
    grows(words)
    await expect(place.locator('.asked').first()).toContainText(words.trim())
    await expect.poll(async () => Math.abs((await top(to)) - before), { message: to }).toBeLessThan(3)
  }
  await go('Sentence 45', 'center')
  const before = await top('Sentence 45')
  says(61)
  says(62)
  const sign = place.getByRole('button', { name: '2 new below' })
  await expect(sign).toBeVisible()
  expect(Math.abs((await top('Sentence 45')) - before)).toBeLessThan(3)
  await sign.click()
  await expect(log.getByText('Sentence 62', { exact: true })).toBeInViewport()
  await expect(sign).toBeHidden()
  // The scroll to the end is over: its last two pixels would count as a move below.
  await expect.poll(() => log.evaluate((one) => one.scrollHeight - one.clientHeight - one.scrollTop)).toBeLessThan(1)
  // At the end nothing moves by itself either.
  const last = await top('Sentence 62')
  says(63)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  expect(Math.abs((await top('Sentence 62')) - last)).toBeLessThan(2)
})

/** Break: in `keep` and in `draw`, go by the scroll that the browser reported last. */
test('a scroll that the browser has not reported yet counts already', async ({ company, page: tab }) => {
  const { log, top, grows, says, place } = await long(company, tab)
  const asked = place.locator('.asked').first()
  const words = 'Many lines. '.repeat(60)
  grows(words)
  await expect(asked).toContainText(words.trim())
  // To the end, and the question is short again in the same step.
  const before = await log.evaluate((one) => {
    const last = one.querySelector(':scope > ul:last-of-type > li:last-child')!
    one.scrollTop = one.scrollHeight
    const { top } = last.getBoundingClientRect()
    for (const long of one.querySelectorAll('.asked *')) if (!long.children.length && long.textContent!.startsWith('Many')) long.textContent = 'Short'
    return Math.round(top)
  })
  await expect(asked).not.toContainText('Many')
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect(Math.abs((await top('Sentence 60')) - before)).toBeLessThan(40)
  // From the end up to a sentence, in the step that draws the next one.
  await tab.evaluate(() => {
    const { text } = Response.prototype
    Response.prototype.text = async function () {
      const answer = await text.call(this)
      if (this.url.includes('page.talk')) [...document.querySelectorAll('.log p')].find((one) => one.textContent === 'Sentence 45')!.scrollIntoView({ block: 'center' })
      return answer
    }
  })
  says(61)
  await expect(place.getByRole('button', { name: '1 new below' })).toBeVisible()
  await expect(log.getByText('Sentence 45', { exact: true })).toBeInViewport()
})

/** Break: count as seen only what stood in sight at some moment. */
const LONG = 'Many answers take more than one line, and some of them take many. '
/** One that was said after every question. */
const later = (n: number) => ({ ...said(n), day: '2026-05-05', at: new Date(Date.UTC(2026, 4, 5, 6, n)).toISOString().replace('.000Z', '+00:00') })
/** A sentence of some lines, as most are. */
const lines = (n: number): Said => ({ ...later(n), text: `${n}. ${LONG.repeat(1 + (n % 5))}` } as Said)

/** A chat of `count` sentences of many lines. How far one stands down in the window, to the fraction of a pixel. */
async function read(company: Company, tab: Page, count: number) {
  const talk: Talk = { entries: Array.from({ length: count }, (_, i) => lines(count - i)), next: null, hidden: 0 }
  company.answers['page.talk'] = talk
  const place = await opened(company, tab)
  const log = place.locator('.log')
  await expect(log.getByText(`${count}. `)).toBeAttached()
  const still = () => tab.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map(({ finished }) => finished)))
  await still()
  const stands = (n: number) => log.locator('li', { hasText: new RegExp(`^${n}\\. `) }).evaluate((one) => one.getBoundingClientRect().top)
  /** Scrolls until sentence `n` is cut at the upper edge, and lets the page hear of it. */
  const go = (n: number) =>
    log.locator('li', { hasText: new RegExp(`^${n}\\. `) }).evaluate(async (one) => {
      const log = one.closest('.log')!
      log.scrollTop += one.getBoundingClientRect().top - log.getBoundingClientRect().top + 20
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
    })
  const says = (...entries: Said[]) => (talk.entries.unshift(...entries), company.move('mail'))
  return { place, log, talk, still, stands, go, says }
}

/** Break: measure with `offsetHeight`, which is rounded. */
test('nothing moves by a pixel when a sentence comes, however far he scrolled before', async ({ company, page: tab }) => {
  const { place, stands, go, says } = await read(company, tab, 160)
  let n = 160
  for (const to of [5, 120, 40, 155]) {
    await go(to)
    const before = await stands(to)
    says(lines(++n))
    await expect(place.getByRole('button', { name: new RegExp(`^${n - 160} new below`) })).toBeVisible()
    expect(Math.abs((await stands(to)) - before), `at ${to}`).toBeLessThan(2)
  }
})

/** Break: hold the first line that begins in sight before the one that is cut. */
test('a long message that is cut above stays under his eyes when something comes at its end', async ({ company, page: tab }) => {
  const { log, talk, stands, go } = await read(company, tab, 30)
  await go(24)
  const before = await stands(24)
  talk.entries = talk.entries.map((one) => (one.place === 'p24' && one.kind !== 'answer' ? { ...one, settled: [{ id: 'P-0007', text: LONG.repeat(3), replaced_by: null }] } : one))
  company.move('mail')
  await expect(log.getByText('Decision')).toBeVisible()
  expect(Math.abs((await stands(24)) - before)).toBeLessThan(2)
})

/** Breaks: hold the whole line at the place of the part that is gone; or keep no line below for the one that goes. */
test('what is cut above and drawn anew, or goes, leaves the rest under his eyes', async ({ company, page: tab }) => {
  const { log, talk, stands } = await read(company, tab, 30)
  const decided = (...texts: string[]) => {
    const settled = texts.map((text, i) => ({ id: `P-000${i}`, text, replaced_by: null }))
    talk.entries = talk.entries.map((one) => (one.place === 'p24' && one.kind !== 'answer' ? { ...one, settled } : one))
    company.move('mail')
  }
  decided(LONG.repeat(12))
  await expect(log.getByText('Decision')).toBeVisible()
  await log.locator('.settled').evaluate(async (one) => {
    const log = one.closest('.log')!
    log.scrollTop += one.getBoundingClientRect().top - log.getBoundingClientRect().top + 60
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
  })
  const [cut, below] = [await stands(24), await stands(25)]
  decided(LONG.repeat(12), 'Short.')
  await expect(log.getByText('Short.')).toBeAttached()
  expect(Math.abs((await stands(24)) - cut)).toBeLessThan(2)
  const lower = await stands(25)
  expect(lower).toBeGreaterThan(below)
  talk.entries = talk.entries.filter((one) => one.place !== 'p24')
  company.move('mail')
  await expect(log.getByText('Short.')).toHaveCount(0)
  expect(Math.abs((await stands(25)) - lower)).toBeLessThan(2)
})

/** Breaks: name a question by its element where he left the chat, since a card that is read anew draws its questions anew; or clear the chat without a last look, as WebKit tells late of a scroll. */
test('when the program starts anew a chat that holds questions alone stands where it stood', async ({ company, page: tab }) => {
  company.answers['page.talk'] = { entries: [], next: null, hidden: 0 }
  const waits = company.answers['page.waits']!
  const [first] = waits.items
  waits.items = Array.from({ length: 9 }, (_, i) => ({ ...structuredClone(first!), n: 70 + i, what: `Question ${i}? ${'It has many words. '.repeat(12)}` }))
  const log = (await opened(company, tab)).locator('.log')
  const sixth = log.locator('.asked', { hasText: 'Question 5?' })
  const top = () => sixth.evaluate((one) => one.getBoundingClientRect().top)
  await expect(sixth).toBeAttached()
  // The page grows into its place for a moment.
  await tab.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map(({ finished }) => finished)))
  await sixth.evaluate((one) => one.scrollIntoView({ block: 'start' }))
  // The chat takes a scroll for ended once it has rested for 300 ms, `RESTS_MS` in place.js.
  await tab.waitForTimeout(400)
  const before = await top()
  await sixth.evaluate((one) => one.setAttribute('data-old', ''))
  company.move('unnamed')
  await expect(log.locator('[data-old]')).toHaveCount(0)
  await expect(sixth).toBeInViewport()
  await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThan(2)
})

/** Break: use a line again by the question's key alone, and it holds the old question. */
test('a question that goes and comes back while he scrolls stands as it is now', async ({ company, page: tab }) => {
  const { log } = await read(company, tab, 60)
  const waits = company.answers['page.waits']!
  const { items } = waits
  const first = items.find(({ details }) => details?.task === 'T-0001')!
  await expect(log.locator('.asked', { hasText: first.what })).toBeAttached()
  const count = tab.locator('#needs')
  const all = Number(await count.textContent())
  await log.evaluate((one) => {
    let by = 1
    const timer = setInterval(() => (one.scrollTop += by = -by), 20)
    Object.assign(window, { rest: () => clearInterval(timer) })
  })
  await expect.poll(() => log.evaluate((one) => new Promise((now) => one.addEventListener('scroll', () => now(true), { once: true })))).toBe(true)
  waits.items = items.filter((one) => one !== first)
  company.move('waits')
  await expect(count).toHaveText(`${all - 1}`)
  waits.items = items.map((one) => (one === first ? { ...first, what: 'Asked in other words?' } : one))
  company.move('waits')
  await expect(count).toHaveText(`${all}`)
  await tab.evaluate(() => (window as unknown as { rest(): void }).rest())
  await expect(log.locator('.asked', { hasText: 'Asked in other words?' })).toBeAttached()
})

/** Break: leave out what the card stood at when it was cleared. */
test('when the program starts anew the chat stays open at its line, with what he types', async ({ company, page: tab }) => {
  const { place, log, still, stands, go, says } = await read(company, tab, 60)
  await go(20)
  const field = place.getByRole('textbox')
  await field.click()
  await field.pressSequentially('Not sent ye')
  const before = await stands(20)
  says(lines(61))
  company.move('unnamed')
  await expect.poll(() => tab.evaluate(() => !!document.querySelector('#card .page.chat:not([hidden]) .log li'))).toBe(true)
  await expect(log.getByText('61. ')).toBeAttached()
  await still()
  expect(Math.abs((await stands(20)) - before)).toBeLessThan(2)
  await expect(field).toBeFocused()
  await tab.keyboard.type('t')
  await expect(field).toHaveValue('Not sent yet')
})

/** Break: draw the questions while the talk that he left is read. */
test('when the program starts anew no question flashes by, and the card keeps its ground', async ({ company, page: tab }) => {
  const { place, log, go } = await read(company, tab, 60)
  await go(20)
  const box = await place.boundingBox()
  const [answers, talks] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  company.held['page.tasks'] = answers.promise
  company.held['page.talk'] = talks.promise
  company.move('unnamed')
  const ground = tab.locator('#card .page', { hasText: 'Reading the task…' })
  await expect(ground).toBeVisible()
  expect((await ground.boundingBox())!.width).toBeGreaterThan(box!.width - 1)
  answers.resolve()
  await expect(log).toContainText('Reading the talk…')
  await expect(log.locator('.asked')).toHaveCount(0)
  talks.resolve()
  await expect(log.getByText('20. ')).toBeInViewport()
})

/** Breaks: open the chat at a question; go to the end when a sentence comes; or leave out what `keep` puts back. */
test('only his own scroll, press and sentence move the chat', async ({ company, page: tab }) => {
  // Safari keeps no place by itself.
  await tab.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: '* { overflow-anchor: none !important }' }))))
  const { place, log, stands, go, says } = await read(company, tab, 60)
  const waits = company.answers['page.waits']!
  const question = log.locator('.asked').first()
  // It opens at its end, though a question waits far above.
  await expect(log.getByText('60. ')).toBeInViewport()
  await expect(question).not.toBeInViewport()
  const sign = place.getByRole('button', { name: /question.* above$/ })
  await expect(sign).toBeVisible()
  const field = place.getByRole('textbox')
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'About Garden shop: a line', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0061', sentence: 'About Garden shop: a line', undoable: false } }
  }
  /** Runs `does` and sees that sentence `n` stands where it stood, in each picture. */
  const holds = async (what: string, n: number, does: () => Promise<unknown> | void) => {
    const before = await stands(n)
    const line = await log.locator('li', { hasText: new RegExp(`^${n}\\. `) }).elementHandle()
    const far = line!.evaluate((_, [n, before]) => new Promise<number>((done) => {
      let far = 0
      const ends = performance.now() + 1200
      const look = () => {
        const one = [...document.querySelectorAll('#card .log li')].find((one) => one.textContent!.startsWith(`${n}. `))
        far = Math.max(far, one ? Math.abs(one.getBoundingClientRect().top - before) : Infinity)
        if (performance.now() < ends) requestAnimationFrame(look)
        else done(far)
      }
      look()
    }), [n, before] as const)
    await does()
    expect(await far, what).toBeLessThan(2)
  }
  await go(40)
  await holds('he types', 41, async () => {
    await field.click()
    await field.pressSequentially('What now?')
  })
  // His own sentence is what he sees next.
  await place.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(log.getByText('60. ')).toBeInViewport()
  says({ ...later(61), kind: 'word', id: 'W-0061', text: 'What now?', task: 'T-0001', readers: [], settled: [] })
  await expect(log.getByText('What now?')).toBeInViewport()
  await expect(field).toBeFocused()
  await go(50)
  await holds('a sentence comes', 51, () => says(lines(62)))
  await holds('a question above grows', 51, () => {
    waits.items[0]!.what = LONG.repeat(30)
    company.move('waits')
  })
  await holds('a question above is answered', 51, () => {
    waits.items = waits.items.slice(1)
    company.move('waits')
  })
  await expect(field).toBeFocused()
  // A press leads to what waits.
  await sign.click()
  await expect(log.locator('.asked').first()).toBeInViewport()
})

test('when the program starts anew while he reads far up, the earlier sentences are read again', async ({ company, page: tab }) => {
  const { log, talk, stands, go } = await read(company, tab, 60)
  const all = talk.entries
  talk.entries = all.slice(0, 20)
  company.move('unnamed')
  await expect(log.getByText('41. ')).toBeVisible()
  await expect(log.getByText('40. ')).toHaveCount(0)
  // What was read before stays held while the newest ones alone are read.
  talk.entries = all
  company.move('mail')
  await go(10)
  const before = await stands(10)
  talk.entries = all.slice(0, 20)
  talk.next = 'p40'
  company.move('unnamed')
  await expect.poll(() => company.queries['page.talk']).toContain('before=p40')
  talk.entries = all.slice(20)
  talk.next = null
  await expect(log.getByText('10. ', { exact: false }).first()).toBeAttached()
  expect(Math.abs((await stands(10)) - before)).toBeLessThan(2)
})

test('his own sentence is what he sees once it is sent', async ({ company, page: tab }) => {
  const { place, log, go, says } = await read(company, tab, 60)
  company.press = ({ send }) => (send === 'ask' ? { ask: { sentence: 'About T-0001', mark: 'c4' } } : { said: { id: 'W-0011', sentence: 'About T-0001', undoable: false } }) as never
  await go(20)
  await place.getByRole('textbox').fill('Mine, just now')
  await place.getByRole('button', { name: 'Send' }).click()
  await expect(place.getByRole('textbox')).toHaveValue('')
  says({ ...later(61), kind: 'word', id: 'W-0011', text: 'Mine, just now', task: 'T-0001', readers: [], settled: [] } as Said)
  await expect(log.getByText('Mine, just now')).toBeInViewport()
})

test('a jump to the end leaves nothing new below', async ({ company, page: tab }) => {
  const { log, says, place } = await long(company, tab)
  await log.evaluate((one) => (one.scrollTop = 0))
  for (let n = 61; n <= 80; n++) says(n)
  await expect(place.getByRole('button', { name: '20 new below' })).toBeVisible()
  await log.evaluate((one) => (one.scrollTop = one.scrollHeight))
  await expect(log.getByText('Sentence 80', { exact: true })).toBeInViewport()
  await expect(place.getByRole('button', { name: /new below/ })).toBeHidden()
})

/** Break: draw the whole log anew for each sentence: a scroll that goes on is cut off. */
test('a sentence that comes takes no line out of the page', async ({ company, page: tab }) => {
  const { log, says } = await long(company, tab)
  await log.evaluate((one) => {
    const gone = (globalThis as unknown as { gone: number })
    gone.gone = 0
    const lines = new MutationObserver((all) => all.forEach(({ removedNodes }) => (gone.gone += removedNodes.length)))
    for (const list of [one, ...one.querySelectorAll(':scope > ul')]) lines.observe(list, { childList: true })
  })
  says(61)
  await expect(log.getByText('Sentence 61', { exact: true })).toBeAttached()
  expect(await tab.evaluate(() => (globalThis as unknown as { gone: number }).gone)).toBe(0)
})

/** Break: watch the questions alone, and no sentence. */
test('a sentence above that grows once it stands moves nothing the reader sees', async ({ company, page: tab }) => {
  const { log, top } = await long(company, tab)
  await log.getByText('Sentence 50', { exact: true }).evaluate((one) => one.scrollIntoView({ block: 'center' }))
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  const before = await top('Sentence 50')
  // As pictures do that take a second row.
  for (const high of ['200px', '0px']) {
    await log.getByText('Sentence 40', { exact: true }).evaluate((one, high) => (one.closest('li')!.style.paddingBottom = high), high)
    await expect(log.getByText('Sentence 40', { exact: true }).locator('..')).toHaveCSS('padding-bottom', high)
    await expect.poll(async () => Math.abs((await top('Sentence 50')) - before), { message: high }).toBeLessThan(3)
  }
})

test('what the reader unfolds in a question stays under his hand', async ({ company, page: tab }) => {
  const { place } = await long(company, tab)
  const all = place.locator('.asked').first().locator('summary').first()
  await all.evaluate((one) => one.scrollIntoView({ block: 'center' }))
  const before = (await all.boundingBox())!.y
  await all.click()
  await tab.waitForTimeout(200)
  expect(Math.abs((await all.boundingBox())!.y - before)).toBeLessThan(3)
})

/** Break: let the window that says what was written down stand over the card. */
for (const how of ['yes', 'no', 'Another answer', 'Later'])
  test(`the arrow back works right after the answer: ${how}`, async ({ company, page }) => {
    const { talk } = await writing(company, page)
    const first = talk.locator('.asked').first()
    // What has just come takes no tap.
    await expect(first).toBeVisible()
    await rest(page)
    await first.getByRole('button', { name: new RegExp(`^${how}`) }).click()
    const form = page.locator('dialog.say')
    if (how === 'Another answer') await form.getByRole('textbox').fill('Only in June')
    if (how.length > 3) await form.getByRole('button', { name: 'Send', exact: true }).click()
    await expect.poll(() => company.sent.some(({ send }) => send === 'word')).toBe(true)
    if (how !== 'Later') await expect(first).toContainText(how === 'Another answer' ? 'You wrote: Only in June' : 'You answered')
    await page.locator('#card').getByRole('button', { name: 'Back' }).click()
    await expect(talk).toBeHidden()
    await expect(page.locator('#card .status')).toBeVisible()
  })

// Break: leave `visibilitychange` out of talk.js.
test('what comes just as another window covers the page counts as seen once he is back', async ({ company, page: tab }) => {
  const talk = page(3, 1)
  company.answers['page.talk'] = talk
  company.answers['page.waits']!.items = []
  const place = await opened(company, tab)
  await expect.poll(() => company.seen.at(-1)?.place).toBe('p3')
  const covered = (hidden: boolean) =>
    tab.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  const answer = Promise.withResolvers<void>()
  company.held['page.talk'] = answer.promise
  talk.entries.unshift(said(4))
  company.reads()
  company.move('mail')
  await expect.poll(() => company.reads()).toContain('page.talk')
  await covered(true)
  answer.resolve()
  await expect(place.getByText('Sentence 4', { exact: true })).toBeInViewport()
  expect(company.seen.at(-1)?.place).toBe('p3')
  await covered(false)
  await expect.poll(() => company.seen.at(-1)?.place).toBe('p4')
})
