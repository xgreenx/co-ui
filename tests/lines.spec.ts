import type { Page } from '@playwright/test'
import type { Stand } from '../page/answers.js'
import { type Company, expect, rest, test } from './open.js'

const line = (page: Page, what: string) => page.locator('#waits .waits-line').filter({ hasText: what })
const quick = (page: Page, what: string) => line(page, what).locator('.quick')
const words = (company: Company) => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))

/** Writes down each answer. */
function writes(company: Company) {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'An answer', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'An answer', undoable: false } }
  }
}

// Breaks: open the first by itself; or leave the buttons out of the line.
test('each that waits is one line with its yes and no, which unfolds at a press', async ({ company, page }, info) => {
  await company.open('/#waits')
  await expect(page.locator('#waits .waits-line')).toHaveCount(4)
  await expect(page.locator('#waits .waits-line > [open]')).toHaveCount(0)
  await expect(quick(page, 'Offer delivery').getByRole('button')).toHaveText(['yes', 'no'])
  await page.screenshot({ path: info.outputPath('lines.png') })
  await line(page, 'Offer delivery').locator('summary').click()
  await expect(line(page, 'Offer delivery')).toContainText('One in five orders asks for a Sunday.')
  await expect(quick(page, 'Offer delivery')).toBeHidden()
})

// Break: open the line at a press on its button, or leave what he said off it.
test('"no" on the line is written down, and the line says so', async ({ company, page }) => {
  // The first answer to a question of a task ends it; one that is none can be changed.
  delete company.answers.waits!.items[0]!.question
  writes(company)
  await company.open('/#waits')
  await rest(page)
  await quick(page, 'Offer delivery').getByRole('button', { name: 'no' }).click()
  await expect(line(page, 'Offer delivery').locator('summary strong')).toHaveText('You said no: Offer delivery on Sundays?')
  await expect(line(page, 'Offer delivery').getByRole('button')).toHaveText(['Change it'])
  expect(words(company)).toMatchObject([{ says: 'answer', item: 1, text: 'no' }])
  await expect(page.locator('#waits .waits-line > [open]')).toHaveCount(0)
})

// Breaks: cut the words of a line, by an ellipsis or after two lines; or stand a long task name beside them.
for (const [where, width, height] of [['a phone', 390, 844], ['a laptop', 1440, 790]] as const) {
  test(`on ${where} the whole question stands where its yes and no stand`, async ({ company, page }, info) => {
    const [first] = company.answers.waits!.items
    first!.what = `${'Decide whether the ten shops get the new calendar on the same Sunday in June, '.repeat(3).slice(0, 192)} or not?`
    expect(first!.what).toHaveLength(200)
    const task = company.answers.tasks!.tasks.find(({ id }) => id === first!.details!.task)!
    task.title = 'The garden shop takes orders for each day of the week, on the phone and by letter'
    await page.setViewportSize({ width, height })
    writes(company)
    await company.open('/#waits')
    /** The lines of its words of which nothing is cut off or covered, and all of its lines. */
    const seen = () => line(page, first!.what).locator('summary strong').evaluate((words) => {
      const range = document.createRange()
      range.selectNodeContents(words)
      const box = words.getBoundingClientRect()
      const lines = [...range.getClientRects()]
      const whole = lines.filter(({ left, right, top, bottom }) =>
        left >= box.left - 1 && right <= box.right + 1 && top >= box.top - 1 && bottom <= box.bottom + 1 &&
        [left + 2, right - 2].every((x) => words.contains(document.elementFromPoint(x, (top + bottom) / 2))))
      return { whole: whole.length, lines: lines.length }
    })
    const all = async () => {
      const { whole, lines } = await seen()
      expect(lines).toBeGreaterThan(1)
      expect(whole).toBe(lines)
      const [words, its] = [line(page, first!.what).locator('summary strong'), line(page, first!.what)]
      expect((await words.boundingBox())!.width).toBeGreaterThan((await its.boundingBox())!.width / 2)
    }
    await expect(quick(page, first!.what).getByRole('button')).toHaveText(['yes', 'no'])
    await all()
    await page.screenshot({ path: info.outputPath('whole.png') })
    await rest(page)
    await quick(page, first!.what).getByRole('button', { name: 'no' }).click()
    await expect(line(page, first!.what).locator('summary strong')).toHaveText(`You said no: ${first!.what}`)
    // The page stays where he answered, which may leave the first words above its edge.
    await line(page, first!.what).locator('summary strong').evaluate((words) => words.scrollIntoView({ block: 'center' }))
    await rest(page)
    await all()
    await page.screenshot({ path: info.outputPath('answered.png') })
  })
}

// Breaks: keep in the page alone what he is about to change; or forget there that he keeps his answer.
test('an answer that he began to change is open after a reload too, until he keeps it', async ({ company, page }) => {
  // The first answer to a question of a task ends it; one that is none can be changed.
  delete company.answers.waits!.items[0]!.question
  const [first] = company.answers.waits!.items
  first!.answered = { at: '2026-05-04T10:00:00Z', words: 'no' }
  await company.open('/#waits')
  await rest(page)
  await line(page, 'Offer delivery').getByRole('button', { name: 'Change it' }).click()
  await expect(quick(page, 'Offer delivery').getByRole('button')).toHaveText(['yes', 'no'])
  await line(page, 'Offer delivery').locator('summary').click()
  const keeps = page.locator('#waits-1').getByRole('button', { name: 'Keep my answer' })
  await expect(keeps).toBeVisible()
  await expect(page).toHaveURL(/#waits\/1$/)
  await page.reload()
  await keeps.click()
  await expect(page.locator('#waits-1').getByRole('button', { name: 'Change it' })).toBeVisible()
  await page.reload()
  await expect(page.locator('#waits-1').getByRole('button', { name: 'Change it' })).toBeVisible()
})

// Break: leave the button that changes the answer inside.
test('an answer is changed on its line', async ({ company, page }) => {
  // The first answer to a question of a task ends it; one that is none can be changed.
  delete company.answers.waits!.items[0]!.question
  writes(company)
  await company.open('/#waits')
  await rest(page)
  await quick(page, 'Offer delivery').getByRole('button', { name: 'no' }).click()
  await expect(line(page, 'Offer delivery').getByRole('button')).toHaveText(['Change it'])
  await rest(page)
  await line(page, 'Offer delivery').getByRole('button', { name: 'Change it' }).click()
  await expect(quick(page, 'Offer delivery').getByRole('button')).toHaveText(['yes', 'no'])
  await expect(page.locator('#waits .waits-line > [open]')).toHaveCount(0)
})

// Breaks: stand "Change it" where the answer stood; let the lines move up; or put a new one between them.
for (const opened of [false, true])
  test(`a hand that rests where it answered ${opened ? 'an open' : 'a'} line answers nothing else`, async ({ company, page }) => {
    writes(company)
    await page.clock.install({ time: '2026-05-04T08:15:00Z' })
    const waits = company.answers.waits!
    const [first] = waits.items
    const more = (n: number) => ({ ...structuredClone(first!), n, mark: `${n}`.repeat(64), what: `Offer delivery in town ${n}?` })
    waits.items = [first!, more(7), more(8)]
    await company.open(opened ? '/#waits/1' : '/#waits')
    const its = line(page, 'Offer delivery on Sundays?')
    const no = its.getByRole('button', { name: opened ? /^Answer: no|^no/ : 'no', exact: true }).first()
    await expect(no).toBeVisible()
    await page.clock.runFor(1_000)
    await no.scrollIntoViewIfNeeded()
    const box = (await no.boundingBox())!
    const again = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await again()
    await expect(its.locator('summary strong')).toHaveText('You said no: Offer delivery on Sundays?')
    const top = async () => (await line(page, 'Offer delivery in town 7?').boundingBox())!.y
    const stood = await top()
    for (const wait of [500, 1_500, 2_000, 1_000]) {
      await page.clock.runFor(wait)
      await again()
    }
    waits.items = [more(9), more(7), more(8)]
    company.move('waits')
    await expect(line(page, 'town 9')).toHaveCount(1)
    const all = await page.locator('#waits .waits-line summary strong').allTextContents()
    expect(all.at(-1)).toContain('town 9')
    expect(all.slice(0, 3)).toEqual(['You said no: Offer delivery on Sundays?', 'Offer delivery in town 7?', 'Offer delivery in town 8?'])
    expect(Math.abs((await top()) - stood)).toBeLessThan(2)
    for (const wait of [100, 500, 2_000]) {
      await page.clock.runFor(wait)
      await again()
    }
    expect(words(company)).toMatchObject([{ says: 'answer', item: 1, text: 'no' }])
    // Once he has left the view, the list is as it was read.
    await page.evaluate(() => { location.hash = 'priorities' })
    await expect(its).toHaveCount(0)
    await expect(page.locator('#waits .waits-line').first()).toContainText('town 9')
  })

// Break: take the address for the view: without 3D the list stands in the space's place too.
test('an ended line stays as he goes to the space whose place the list has', async ({ company, page }) => {
  await company.open('/#waits')
  const waits = company.answers.waits!
  await expect(line(page, 'Offer delivery')).toBeVisible()
  waits.items = waits.items.slice(1)
  company.move('waits')
  await expect(line(page, 'Offer delivery')).toContainText('It no longer waits for you.')
  await page.evaluate(() => { location.hash = 'shape' })
  await expect(page.locator('#to-tasks')).toHaveAttribute('aria-current', 'page')
  await expect(line(page, 'Offer delivery')).toBeVisible()
  await page.evaluate(() => { location.hash = 'merges' })
  await expect(line(page, 'Offer delivery')).toHaveCount(0)
})

// Break: keep each line that is off the list, also where he did not see it.
test('a line that left the list while he was elsewhere is gone when he comes back', async ({ company, page }) => {
  await company.open('/#waits')
  await expect(line(page, 'Offer delivery')).toBeVisible()
  await page.evaluate(() => { location.hash = 'priorities' })
  await expect(line(page, 'Offer delivery')).toBeHidden()
  const waits = company.answers.waits!
  waits.items = waits.items.slice(1)
  company.move('waits')
  await expect(line(page, 'Offer delivery')).toHaveCount(0)
  await page.evaluate(() => { location.hash = 'waits' })
  await expect(line(page, 'Merge the calendar')).toBeVisible()
})

// Break: put a new one last, also where he does not see the list.
test('a question that came while he was elsewhere stands at its place when he comes back', async ({ company, page }) => {
  const waits = company.answers.waits!
  const [first] = waits.items
  const more = (n: number) => ({ ...structuredClone(first!), n, mark: `${n}`.repeat(64), what: `Offer delivery in town ${n}?` })
  waits.items = [more(7), more(8)]
  await company.open('/#waits')
  await expect(line(page, 'town 7')).toBeVisible()
  await page.evaluate(() => { location.hash = 'priorities' })
  await expect(line(page, 'town 7')).toBeHidden()
  waits.items = [more(9), more(7), more(8)]
  company.move('waits')
  await expect(line(page, 'town 9')).toHaveCount(1)
  await page.evaluate(() => { location.hash = 'waits' })
  await expect(line(page, 'town 9')).toBeVisible()
  const all = await page.locator('#waits .waits-line summary strong').allTextContents()
  expect(all.slice(0, 3)).toEqual([9, 7, 8].map((n) => `Offer delivery in town ${n}?`))
})

// Break: draw the list without looking at what lies under the pointer.
test('the button under the pointer stays there when a line above it grows', async ({ company, page }) => {
  await page.setViewportSize({ width: 1000, height: 500 })
  const waits = company.answers.waits!
  const [first] = waits.items
  waits.items = Array.from({ length: 14 }, (_, i) => ({ ...structuredClone(first!), n: 20 + i, mark: `${i % 10}`.repeat(64), what: `Offer delivery in town ${i + 1}?` }))
  await company.open('/#waits')
  const no = quick(page, 'in town 9?').getByRole('button', { name: 'no' })
  await no.scrollIntoViewIfNeeded()
  await no.hover()
  const before = (await no.boundingBox())!.y
  waits.items[6]!.what = `${waits.items[6]!.what} ${'It costs a second van and a driver on each Sunday of the year. '.repeat(4)}`
  company.move('waits')
  await expect(line(page, 'in town 7?').locator('summary strong')).toContainText('a second van')
  await expect.poll(async () => Math.abs((await no.boundingBox())!.y - before)).toBeLessThan(2)
})

// Break: leave the line closed.
test('an answer other than yes and no is changed where the others stand', async ({ company, page }) => {
  // The first answer to a question of a task ends it; one that is none can be changed.
  delete company.answers.waits!.items[0]!.question
  const [first] = company.answers.waits!.items
  first!.details!.choices.forEach((choice, i) => { choice.say = ['In June', 'In July'][i]! })
  first!.answered = { at: '2026-05-04T08:00:00Z', words: 'In June.' }
  await company.open('/#waits')
  await expect(line(page, 'Offer delivery').locator('summary strong')).toHaveText('You said In June: Offer delivery on Sundays?')
  await rest(page)
  await line(page, 'Offer delivery').getByRole('button', { name: 'Change it' }).click()
  await expect(line(page, 'Offer delivery').getByRole('button', { name: 'Another answer' })).toBeVisible()
})

// Breaks: offer on the line an answer that ends a decision; or a button whose notes nobody has read.
test('what has to be read first is not on the line', async ({ company, page }) => {
  const [first, second] = company.answers.waits!.items
  first!.details!.choices[0]!.ends = 'earlier'
  const stand = second!.stand
  if (stand?.is !== 'ready') throw new Error('it has a button')
  stand.shown.notes = ['A check has failed.']
  await company.open('/#waits')
  await expect(quick(page, 'Offer delivery').getByRole('button')).toHaveText(['no'])
  await expect(quick(page, 'Merge the calendar').locator('.press')).toHaveCount(0)
  await line(page, 'Merge the calendar').locator('summary').click()
  await expect(line(page, 'Merge the calendar')).toContainText('A check has failed.')
  await expect(line(page, 'Merge the calendar').locator('.press')).toBeVisible()
})

// Breaks: keep the button of a line whose commit changed; or leave it out also once its item was unfolded.
test('a commit that changed while the list stands open takes the button off its line until the item is unfolded', async ({ company, page }) => {
  const { items } = company.answers.waits!
  const second = items[1]!
  if (second.stand?.is !== 'ready') throw new Error('it has a button')
  await company.open('/#waits')
  const press = quick(page, 'Merge the calendar').locator('.press')
  await expect(press).toBeVisible()
  second.stand = { ...structuredClone(second.stand), mark: 'a902' }
  company.move('waits')
  await expect(press).toHaveCount(0)
  await line(page, 'Merge the calendar').locator('summary').click()
  await expect(line(page, 'Merge the calendar').locator('.ask .press')).toHaveAttribute('data-mark', 'a902')
  await line(page, 'Merge the calendar').locator('summary').click()
  await expect(press).toHaveAttribute('data-mark', 'a902')
  expect(company.sent).toEqual([])
})

// Break: take a press at once after the line moved.
test('a tap on a line that has just moved away sends nothing for the one that took its place', async ({ company, page }) => {
  writes(company)
  await page.clock.install({ time: '2026-05-04T08:15:00Z' })
  const waits = company.answers.waits!
  const [first] = waits.items
  waits.items = [first!, { ...structuredClone(first!), n: 7, mark: 'e7', what: 'Paint the door blue?' }]
  // The first answer loads its form, so what was sent by then says less than whether the tap got through.
  await page.addInitScript(() => {
    const taps: (string | null)[] = []
    document.addEventListener('click', ({ target }) => taps.push((target as Element).textContent))
    Object.assign(window, { taps })
  })
  await company.open('/#waits')
  const no = quick(page, 'Offer delivery').getByRole('button', { name: 'no' })
  await expect(no).toBeVisible()
  const box = (await no.boundingBox())!
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  waits.items = waits.items.slice(1)
  company.move('waits')
  const top = () => page.locator('#waits .waits-line').first()
  await expect.poll(async () => {
    await page.clock.runFor(20)
    return top().textContent()
  }, { intervals: [20] }).toContain('It no longer waits for you.')
  // The lines move up only while he is away.
  await page.evaluate(() => { location.hash = 'priorities' })
  await expect(top()).toContainText('Paint the door blue?')
  await page.evaluate(() => { location.hash = 'waits' })
  await expect(top()).toBeVisible()
  const point = [box.x + box.width / 2, box.y + box.height / 2] as const
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent, point)).toBe('no')
  await page.mouse.click(...point)
  await page.clock.runFor(200)
  expect(await page.evaluate(() => (window as unknown as { taps: string[] }).taps)).toEqual([])
  await page.clock.runFor(600)
  await page.mouse.click(...point)
  await expect.poll(() => words(company)).toMatchObject([{ item: 7, text: 'no' }])
})

// Break: draw each link to one address.
test('one address is a link in the line of its request and in its button, never in the words', async ({ company, page }) => {
  const second = company.answers.waits!.items[1]!
  second.stand = null
  await company.open('/#waits')
  await line(page, 'Merge the calendar').locator('summary').click()
  const links = line(page, 'Merge the calendar').getByRole('link')
  await expect(links).toHaveText(['https://github.com/acme/site/pull/12', 'Merge acme/site/pull/12'])
  await expect(line(page, 'Merge the calendar').locator('ol')).toContainText('acme/site/pull/12')
})

// Break: draw each link to one address on the card.
test('on the card too, one address is no link in the words', async ({ company, page }) => {
  const second = company.answers.waits!.items[1]!
  second.stand = null
  await company.open(`/#task/${second.details!.task}/needs`)
  const item = page.locator('#card section.ask').filter({ hasText: second.what })
  await item.locator('summary').click()
  await expect(item).toContainText(second.details!.undo)
  await expect(item.locator('a[href="https://github.com/acme/site/pull/12"]')).toHaveText(['https://github.com/acme/site/pull/12', 'Merge acme/site/pull/12'])
  await expect(item.locator('details')).toContainText('acme/site/pull/12')
})

const AT = '2026-05-04T11:00:00Z'
const sending = 'Sent. Waiting for the answer…'
for (const [where, size] of [['a Mac', { width: 1440, height: 790 }], ['an iPhone', { width: 393, height: 659 }]] as const) {
  // Breaks: leave out of `quick` in press.js what it tells while a press is on its way, or what became of it; or let "no" stand beside it.
  test(`"Merge" on the line says that it was sent, then what became of it, on ${where}`, async ({ company, page }, info) => {
    await page.setViewportSize(size)
    let answer = Promise.withResolvers<{ refused: string } | Stand | undefined>()
    company.press = () => answer.promise
    await company.open('/#waits')
    const its = line(page, 'Merge the calendar')
    const press = its.locator('.quick .press')
    const no = its.locator('.quick').getByRole('button', { name: 'no' })
    const told = its.getByRole('status')
    const goes = async () => {
      await rest(page)
      await press.click()
      await expect(told).toHaveText(sending)
      await expect(its.getByRole('button')).toHaveCount(0)
    }
    /** Ends what is on its way with this, and gets ready for the next. */
    const ends = (one: { refused: string } | Stand | undefined) => {
      answer.resolve(one)
      answer = Promise.withResolvers()
    }
    await goes()
    await page.screenshot({ path: info.outputPath('sent.png') })
    ends({ refused: 'a check is red' })
    await expect(told).toHaveText('Nothing was pressed: a check is red.')
    await expect(no).toBeVisible()
    await page.screenshot({ path: info.outputPath('refused.png') })
    await goes()
    ends(undefined)
    await expect(told).toHaveText('No answer came. It may still start: wait a moment before you press again.')
    await expect(no).toBeVisible()
    await page.screenshot({ path: info.outputPath('none.png') })
    await goes()
    ends({ is: 'pressed', at: AT, link: null })
    await expect(told).toContainText('It is on its way.')
    await expect(its.getByRole('button')).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('merges.png') })
    const second = company.answers.waits!.items[1]!
    if (second.stand?.is !== 'ready') throw new Error('it had a button')
    second.stand = { is: 'failed', at: AT, why: 'GitHub says that a check is red.', link: null, next: second.stand }
    company.move('waits')
    await expect(told).toContainText('GitHub says that a check is red.')
    await expect(press).toBeVisible()
    expect(company.sent.map(({ send }) => send)).toEqual(['press', 'press', 'press'])
  })
}
