import type { Locator, Page } from '@playwright/test'
import type { Sent } from '../page/answers.js'
import { SETTLES } from '../page/dom.js'
import { EVERY_MS } from '../page/stumble.js'
import { sample } from './answers.js'
import { type Company, expect, rest, test } from './open.js'

const dialog = (page: Page) => page.locator('dialog.say')
const press = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true }).click()
const words = (company: Company) => company.sent.filter((sent): sent is Extract<Sent, { send: 'word' }> => sent.send === 'word')

/** A daemon that writes each word down as the sentence given here. */
function writes(company: Company, sentence: string) {
  const back = ['orbit', 'later', 'free', 'pause', 'quiet']
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence, mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence, undoable: back.includes(sent.word.says) } }
  }
}

test('a ready answer goes out with one click, and a typed one with one press of Send', async ({ company, page }, info) => {
  // The first answer to a question of a task ends it; one that is none can be changed.
  delete company.answers.waits!.items[0]!.question
  const sentence = 'Item 1, \u201cOffer delivery on Sundays?\u201d: yes'
  writes(company, sentence)
  await company.open('/#waits/1')
  const item = page.locator('#waits details[open]')
  await item.getByRole('button', { name: 'Answer: yes' }).click()
  await expect(dialog(page)).toContainText(sentence)
  await expect(dialog(page).locator('.goes')).toBeVisible()
  await page.screenshot({ path: info.outputPath('written.png') })
  const word = { says: 'answer' as const, item: 1, mark: sample().waits!.items[0]!.mark, text: 'yes' }
  const form = expect.stringMatching(/^[0-9a-f]{32}$/)
  expect(company.sent).toEqual([{ send: 'ask', word }, { send: 'word', form, word, mark: 'c4' }])
  await press(page, 'Close')
  await rest(page)
  await item.getByRole('button', { name: 'Change it' }).click()
  await rest(page)
  await item.getByRole('button', { name: 'Another answer' }).click()
  await dialog(page).getByRole('textbox').fill('yes, from July')
  await page.screenshot({ path: info.outputPath('form.png') })
  await press(page, 'Send')
  await expect(dialog(page).locator('.goes')).toBeVisible()
  expect(words(company)[1]?.word).toEqual({ ...word, text: 'yes, from July' })
})

// Break: let what the server could not read count as no answer.
test('a word that the server cannot read says so, and not that no answer came', async ({ company, page }) => {
  company.press = () => 'unfit'
  await company.open('/#waits/1')
  await page.locator('#waits details[open]').getByRole('button', { name: 'Answer: yes' }).click()
  await expect(dialog(page)).toContainText('Our tool could not read what this page sent, so nothing went out.')
  await expect(dialog(page)).not.toContainText('No answer came')
  expect(words(company)).toEqual([])
})

// Breaks: tell a press without an answer by its kind alone; or tell what he typed.
test('a press without an answer is told with its form and what came instead', async ({ company, page }) => {
  await page.clock.install()
  company.press = () => 'unfit'
  await company.open('/#waits/1')
  // The installed clock may lag, and by it a button that just moved takes no press yet.
  await page.clock.runFor(SETTLES)
  await page.locator('#waits details[open]').getByRole('button', { name: 'Answer: yes' }).click()
  await expect(dialog(page)).toContainText('could not read what this page sent')
  company.press = () => undefined
  await press(page, 'Try again')
  await expect(dialog(page)).toContainText('No answer came. Nothing went out.')
  await page.clock.runFor(EVERY_MS)
  await expect.poll(() => company.stumbles.flatMap(({ stumbles }) => stumbles).filter(({ kind }) => kind === 'unanswered')).toEqual([
    { kind: 'unanswered', press: 'ask', says: 'answer', why: 'unfit', times: 1 },
    { kind: 'unanswered', press: 'ask', says: 'answer', why: 'unserved', times: 1 },
  ])
})

// Break: offer "Change it" at each answer, and it is refused once the question is off the list.
test('an answer that ends its question leaves nothing to change', async ({ company, page }) => {
  writes(company, 'Item 1: yes')
  company.answers.waits!.items[0]!.question = true
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  await tile.getByRole('button', { name: /^yes/ }).click()
  await expect(tile).toContainText('You answered: yes')
  await expect(tile.getByRole('button', { name: 'Change it' })).toHaveCount(0)
  await page.evaluate(() => { location.hash = 'waits/1' })
  const item = page.locator('#waits details[open]')
  await expect(item).toContainText('You answered: yes')
  await expect(item.getByRole('button', { name: 'Change it' })).toHaveCount(0)
})

/** Break: give the card and the list a set of forms each. */
test('an answer given on the card stands in the list that is opened after it', async ({ company, page }) => {
  writes(company, 'Item 1: yes')
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  await tile.getByRole('button', { name: /^yes/ }).click()
  // The card says so once the step of the form's window is gone: until then "back" would undo a new address.
  await expect(tile).toContainText('You answered: yes')
  await page.evaluate(() => { location.hash = 'waits/1' })
  await expect(page.locator('#waits details[open]')).toContainText('You answered: yes')
})

/** Break: leave the mark off the buttons of an answer. */
test('an answer goes to the question that the card shows, though its buttons have the same words', async ({ company, page }) => {
  writes(company, 'Item 8: yes')
  const waits = company.answers.waits!
  const [first] = waits.items
  first.recommend = ''
  const second = { ...structuredClone(first), n: 8, mark: '8'.repeat(64), what: 'Sell bulbs too?' }
  waits.items = [first, second]
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  await expect(tile).toContainText(first.what)
  waits.items = [second]
  company.move('waits')
  await expect(tile).toContainText('It no longer waits for you.')
  await tile.getByRole('button', { name: 'Next question' }).click()
  await expect(tile).toContainText('Sell bulbs too?')
  await expect(tile).not.toContainText(first.what)
  await rest(page)
  await tile.getByRole('button', { name: /^yes/ }).click()
  await expect.poll(() => words(company).map(({ word }) => word)).toEqual([{ says: 'answer', item: 8, mark: '8'.repeat(64), text: 'yes' }])
})

/** Two tasks that the same words block, and nothing else that waits. */
function twins(company: Company) {
  const waits = company.answers.waits!
  const [one] = waits.blockers
  waits.items = []
  waits.blockers = ['T-0001', 'T-0002'].map((task) => ({ ...structuredClone(one), what: 'Which day suits?', recommend: 'Monday', blocker: { ...one.blocker, task, id: 'B1' } }))
}

/** Break: don't call `another` in `page/card.js`, and leave the key off the buttons. */
test('an answer goes to the task whose card is open, though another waits for the same', async ({ company, page }) => {
  writes(company, 'About it: Monday')
  twins(company)
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  await expect(tile).toContainText('Which day suits?')
  await page.evaluate(() => { location.hash = 'task/T-0002' })
  await expect(page.locator('#card h2')).toContainText('Bus times')
  await tile.getByRole('button', { name: /^As advised/ }).click()
  await expect.poll(() => words(company)).toHaveLength(1)
  expect(words(company)[0].word).toMatchObject({ task: 'T-0002' })
  // The second is answered; the first, where nothing was said, is still open.
  await expect(tile.getByRole('button', { name: 'Change it' })).toBeVisible()
  await page.evaluate(() => { location.hash = 'task/T-0001' })
  await expect(tile.getByRole('button', { name: /^As advised/ })).toBeVisible()
})

/** Break: don't call `another` in `page/card.js`, and leave the key off "Change it". */
test('"Change it" opens the answer that it stands at', async ({ company, page }) => {
  writes(company, 'About it: Monday')
  twins(company)
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  const [advised, change] = [tile.getByRole('button', { name: /^As advised/ }), tile.getByRole('button', { name: 'Change it' })]
  await advised.click()
  await expect(change).toBeVisible()
  await page.evaluate(() => { location.hash = 'task/T-0002' })
  // The card has turned: a tap at once was meant for the other task, and so is one of a pointer that rests there.
  await rest(page)
  await page.mouse.move(1, 1)
  await advised.click()
  await expect(change).toBeVisible()
  await page.evaluate(() => { location.hash = 'task/T-0001' })
  await expect(page.locator('#card h2')).toContainText('Garden shop')
  await rest(page)
  await page.mouse.move(1, 1)
  await change.click()
  await expect(tile.getByRole('button', { name: 'Keep my answer' })).toBeVisible()
})

/** Break: don't call `another` in `page/card.js`, and leave the task's id off the buttons. */
test('a switch of the card turns the task that is open', async ({ company, page }) => {
  writes(company, 'Show each request first.')
  const [one, two] = company.answers.tasks!.tasks
  for (const task of [one, two]) Object.assign(task, { title: 'Garden shop', orbit: 'now', paused: null, merges_without_owner: true, rows: [] })
  await company.open('/#task/T-0001')
  const card = page.locator('#card')
  const status = card.getByRole('button', { name: 'Open Status' })
  await status.click()
  await expect(card.getByRole('button', { name: 'Ask me before every merge' })).toBeVisible()
  await page.evaluate(() => { location.hash = 'task/T-0002' })
  await status.click()
  await card.getByRole('button', { name: 'Ask me before every merge' }).click()
  await expect(dialog(page).locator('.goes')).toBeVisible()
  expect(words(company)[0].word).toEqual({ says: 'free', task: 'T-0002', on: false })
})

/** Breaks: count whatever is typed as an answer, here or from the list; leave out what was typed; ask for a capital and a stop as they stand. */
test('typed words that are none of its answers stand under the item, which stays open', async ({ company, page }) => {
  writes(company, 'Item 1: Is it due in June?')
  await company.open('/#waits/1')
  const item = page.locator('#waits details[open]')
  const [yes, own] = [item.getByRole('button', { name: 'Answer: yes' }), item.getByRole('button', { name: 'Another answer' })]
  const type = async (words: string) => {
    await own.click()
    await dialog(page).getByRole('textbox').fill(words)
    await press(page, 'Send')
    await press(page, 'Close')
  }
  await type('Is it due in June?')
  await expect(item).toContainText('You wrote: Is it due in June?')
  await expect(yes).toBeVisible()

  company.answers.waits!.items[0]!.wrote = { at: '2026-05-04T10:00:00Z', words: 'And in July?' }
  await page.reload()
  await expect(item).toContainText('You wrote: And in July?')
  await expect(yes).toBeVisible()
  // What loads last moves the buttons, and a tap at once was meant for what stood there.
  await rest(page)
  await type('Yes. ')
  await expect(item).toContainText('You answered: Yes.')
  await expect(item).not.toContainText('You wrote')
  await expect(yes).toHaveCount(0)
})

/** Breaks: send it as an answer; show the item as answered; leave out what was asked; keep what was typed for the next answer. */
test('a question back goes to who asked, and the item still waits', async ({ company, page }) => {
  writes(company, 'Item 1, asks back: When is it due?')
  await company.open('/#waits/1')
  const item = page.locator('#waits details[open]')
  await item.getByRole('button', { name: 'Another answer' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Ask a question first' })).toBeDisabled()
  await dialog(page).getByRole('textbox').fill('When is it due?')
  await press(page, 'Ask a question first')
  await expect(dialog(page).locator('.goes')).toBeVisible()
  expect(words(company).map(({ word }) => word)).toMatchObject([{ says: 'ask_back', item: 1, text: 'When is it due?' }])
  await press(page, 'Close')
  await expect(item).toContainText('You wrote: When is it due?')
  await expect(item.getByRole('button', { name: 'Answer: yes' })).toBeVisible()
  await rest(page)
  await item.getByRole('button', { name: 'Another answer' }).click()
  await expect(dialog(page).getByRole('textbox')).toHaveValue('')
})

test('two quick clicks let all work go on once', async ({ company, page }) => {
  writes(company, 'All work goes on.')
  company.answers.switches = { stopped: '2026-05-04T09:50:00Z', quiet: null }
  await company.open()
  await company.unfold()
  await page.getByRole('button', { name: 'Let all work go on' }).dblclick()
  await expect(dialog(page).locator('.goes')).toBeVisible()
  expect(words(company).map(({ word }) => word)).toEqual([{ says: 'go_on' }])
})

test('a key held down sends one word and leaves what was written in sight', async ({ company, page }) => {
  writes(company, 'One more developer.')
  await company.open('/#roles/developer')
  await page.locator('#roles').getByRole('button', { name: 'Add one developer' }).focus()
  await page.keyboard.down('Enter')
  const written = dialog(page).locator('.goes')
  await expect(written).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Close' })).toBeFocused()
  for (let repeat = 0; repeat < 3; repeat++) await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(written).toBeVisible()
  expect(words(company)).toHaveLength(1)
})

test('a click that is refused says why, and can be tried again', async ({ company, page }) => {
  company.press = () => ({ refused: 'Nothing can be written down now.' })
  await company.open()
  await company.stop()
  await expect(dialog(page)).toContainText('Nothing can be written down now.')
  expect(words(company)).toEqual([])
  writes(company, 'Stop all work.')
  await press(page, 'Try again')
  await expect(dialog(page).locator('.goes')).toBeVisible()
})

test('a word without an answer goes again as the same one', async ({ company, page }) => {
  writes(company, 'Stop all work.')
  const { press: answers } = company
  company.press = (sent) => (words(company).length === 1 ? undefined : answers(sent))
  await company.open()
  await company.stop()
  await expect(dialog(page)).toContainText('it still counts once')
  await press(page, 'Send it again')
  await expect(dialog(page).locator('.goes')).toBeVisible()
  const [first, again] = words(company)
  expect(again).toEqual(first)
})

test('a refusal keeps what was typed, and shows a character that shows nothing itself', async ({ company, page }) => {
  company.press = () => ({ refused: 'That holds a credential.' })
  await company.open()
  await company.unfold()
  await page.getByRole('button', { name: 'New task' }).click()
  await dialog(page).getByRole('textbox').fill('pay\u202ella')
  await expect(dialog(page).locator('mark')).toHaveText('U+202E')
  await press(page, 'Send')
  await expect(dialog(page)).toContainText('That holds a credential.')
  await expect(dialog(page).getByRole('textbox')).toHaveValue('pay\u202ella')
  expect(words(company)).toEqual([])
})

test('a move can be taken back at once, by its number', async ({ company, page }) => {
  writes(company, 'Garden shop goes to Next.')
  await company.open()
  await page.locator('#priorities').getByRole('button', { name: /Garden shop/ }).first().click()
  await page.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await page.getByRole('button', { name: 'Move to Next' }).click()
  await press(page, 'Undo')
  await expect(dialog(page).locator('.goes')).toBeVisible()
  await expect(dialog(page).getByRole('button')).toHaveText(['Close'])
  const [move, undo] = words(company)
  expect(move?.word).toMatchObject({ says: 'orbit', to: 'next' })
  expect(undo?.word).toEqual({ says: 'undo', word: 'W-0001' })
  expect(undo?.form).not.toBe(move?.form)
})

test('a role gets one more or one fewer, and red stays for what waits', async ({ company, page }, info) => {
  writes(company, 'One fewer developer.')
  await company.open('/#roles/developer')
  await page.locator('#roles').getByRole('button', { name: 'Remove one developer' }).click()
  await expect(dialog(page)).toContainText('One fewer developer.')
  await page.screenshot({ path: info.outputPath('calm.png') })
  const edge = () => dialog(page).evaluate((shown) => getComputedStyle(shown).borderTopColor)
  const calm = await edge()
  await press(page, 'Close')
  expect(words(company)[0]?.word).toEqual({ says: 'staff', role: 'developer', more: false })
  await page.evaluate(() => (location.hash = '#waits/1'))
  await page.locator('#waits details[open]').getByRole('button', { name: 'Later' }).click()
  await expect(dialog(page)).toBeVisible()
  expect(await edge()).not.toBe(calm)
})

test('a task is paused and let go on, and the card says how it stands', async ({ company, page }) => {
  writes(company, 'Nobody starts anything new in Garden shop.')
  await company.open('/#task/T-0001')
  const card = page.locator('#card')
  await page.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await card.getByRole('button', { name: 'Pause it' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Undo' })).toBeVisible()
  await press(page, 'Close')
  const shop = company.answers.tasks!.tasks[0]!
  shop.paused = '2026-05-04T09:50:00Z'
  shop.merges_without_owner = false
  company.move('store')
  await expect(card).toContainText('nothing new starts in it')
  await expect(card).toContainText('Each of its pull requests waits for your yes.')
  await card.getByRole('button', { name: 'Continue this task' }).click()
  await press(page, 'Close')
  await card.getByRole('button', { name: 'Ask me only about critical pull requests' }).click()
  await expect(dialog(page).locator('.goes')).toBeVisible()
  expect(words(company).map(({ word }) => word)).toEqual([
    { says: 'pause', task: 'T-0001', on: true },
    { says: 'pause', task: 'T-0001', on: false },
    { says: 'free', task: 'T-0001', on: true },
  ])
})

test('the machine is made quiet where it can be, and a stop shows since when', async ({ company, page }, info) => {
  writes(company, 'This Mac builds one thing at a time, slowly.')
  await company.open('/#roles')
  const machine = page.locator('#machine')
  await machine.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('machine.png') })
  await machine.getByRole('button', { name: 'Build slowly, keep the computer free' }).click()
  await press(page, 'Close')
  expect(words(company)[0]?.word).toEqual({ says: 'quiet', on: true })
  company.answers.switches = { stopped: '2026-05-04T09:50:00Z', quiet: { since: '2026-05-04T09:51:00Z' } }
  company.move('quiet')
  await expect(machine.getByRole('button')).toHaveText(['Build at full speed'])
  await expect(page.locator('#say')).toContainText('All work stands still since')
  const goOn = page.getByRole('button', { name: 'Let all work go on' })
  const stop = page.getByRole('button', { name: 'Stop all work' })
  await expect(page.locator('#more')).toHaveAttribute('aria-label', 'More: all work stands still')
  await company.unfold()
  await expect(goOn).toBeVisible()
  await expect(stop).toBeHidden()
  await page.screenshot({ path: info.outputPath('stopped.png') })
  await goOn.click()
  await press(page, 'Close')
  expect(words(company)[1]?.word).toEqual({ says: 'go_on' })
  company.answers.switches = { stopped: null, quiet: null }
  company.move('quiet')
  await expect(page.locator('#say')).not.toContainText('stands still')
  await expect(page.locator('#more')).toHaveAttribute('aria-label', 'More')
  await expect(goOn).toBeHidden()
  await expect(machine).toBeHidden()
})

test('an answer carries the mark of the item as it is now, and the keyboard never slips to another button', async ({ company, page }) => {
  writes(company, 'yes')
  await company.open('/#waits/1')
  const item = page.locator('#waits details[open]')
  const later = item.getByRole('button', { name: 'Later' })
  await later.focus()
  const first = company.answers.waits!.items[0]!
  first.mark = 'a2'
  company.move('waits')
  await expect(item.locator('.says')).toHaveAttribute('data-mark', 'a2')
  await expect(later).toBeFocused()
  await item.getByRole('button', { name: 'Another answer' }).click()
  await dialog(page).getByRole('textbox').fill('yes')
  await press(page, 'Send')
  await press(page, 'Close')
  expect(words(company)[0]?.word).toMatchObject({ says: 'answer', mark: 'a2' })
})

// Its files load once the page is drawn, before the first press needs them (tests/line.spec.ts).
test('a form opens at its button, and says so when its files can’t load', async ({ company, page }) => {
  await company.open()
  const create = page.getByRole('button', { name: 'New task' })
  await company.unfold()
  await create.click()
  await expect(page.getByRole('dialog', { name: 'A new task' })).toBeVisible()

  await page.route('**/say/form.js', (route) => route.abort())
  await page.reload()
  await company.unfold()
  await create.click()
  const again = page.getByRole('button', { name: 'The form did not load. Load the page again' })
  await expect(again).toBeFocused()
  await page.unroute('**/say/form.js')
  await again.click()
  await expect(again).toHaveCount(0)
  await company.unfold()
  await create.click()
  await expect(page.getByRole('dialog', { name: 'A new task' })).toBeVisible()
})

test('a small phone shows each answer whole', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 360, height: 560 })
  const waits = company.answers.waits!
  const choices = ['yes, in every town from the first of June', 'yes, but in Berlin alone', 'no', 'ask me again in July']
  waits.items = waits.items.slice(0, 1).map((item) => ({ ...item, recommend: choices[1]!, details: { ...item.details!, choices: choices.map((say) => ({ say, then: 'It is done.' })) } }))
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .needs')
  await expect(tile.locator('.advise')).toHaveText('yes, but in Berlin alone advised It is done.')
  await page.screenshot({ path: info.outputPath('answers.png') })
  for (const name of [...choices.filter((_, n) => n !== 1), 'Another answer', 'Later']) {
    const one = tile.getByRole('button', { name: new RegExp(`^${name}`) })
    await one.scrollIntoViewIfNeeded()
    await expect(one).toBeInViewport({ ratio: 0.99 })
  }
})

test('the red tile takes one answer after the other, and asks none again', async ({ company, page }, info) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  writes(company, 'Item 1: yes')
  const waits = company.answers.waits!
  const [first] = waits.items
  const second = { ...structuredClone(first), n: 8, mark: '8'.repeat(64), what: 'Sell bulbs too?', recommend: 'no' }
  waits.items = [first, second]
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .needs')
  await expect(tile).toContainText('Offer delivery on Sundays?')
  await expect(tile).toContainText('1 more')
  await page.clock.pauseAt('2026-05-04T12:01:00Z')
  await expect(tile.locator('.advise')).toHaveText('yes advised The calendar opens Sundays from June.')
  await page.screenshot({ path: info.outputPath('question.png') })
  // By the keyboard: Safari on a Mac gives a button that the mouse presses no focus.
  await tile.locator('.advise').press('Enter')
  await expect(tile).toContainText('You answered: yes')
  await expect(dialog(page)).toBeHidden()
  await expect(tile.getByRole('button', { name: 'Open Waits for you' })).toBeFocused()
  await tile.getByRole('button', { name: 'Next question' }).press('Enter')
  await expect(tile).toContainText('Sell bulbs too?')
  await page.clock.runFor(500)
  // The list still holds both when it is read again.
  company.move('waits')
  await expect(tile).not.toContainText('more')
  await tile.getByRole('button', { name: 'Another answer' }).click()
  await dialog(page).getByRole('textbox').fill('only tulips')
  await press(page, 'Send')
  await expect(tile).toContainText('You wrote: only tulips')
  await expect(tile).toContainText('Waits for you')
  await tile.getByRole('button', { name: /^no/ }).press('Enter')
  await expect(tile).toContainText('You answered: no')
  await expect(page.getByRole('button', { name: 'Chat', exact: true })).toBeVisible()
  expect(words(company).map(({ word }) => word)).toEqual([
    { says: 'answer', item: 1, mark: first.mark, text: 'yes' },
    { says: 'answer', item: 8, mark: '8'.repeat(64), text: 'only tulips' },
    { says: 'answer', item: 8, mark: '8'.repeat(64), text: 'no' },
  ])
  // Asked anew, it is another question: it comes by his press.
  second.mark = '9'.repeat(64)
  company.move('waits')
  await expect(tile).toContainText('Answered')
  await tile.getByRole('button', { name: 'Next question' }).click()
  await expect(tile).toContainText('Waits for you')
})

/**
 * Where `button` stands once it has stopped moving, and the page's clock has passed the time in which a button that moved
 * takes no tap. The card moves in real time, which the page's clock does not hold.
 */
async function settled(page: Page, button: Locator) {
  let last = ''
  await expect.poll(async () => last === (last = JSON.stringify(await button.boundingBox()))).toBe(true)
  await page.clock.runFor(SETTLES)
  return (await button.boundingBox())!
}

/** Breaks: turn to the next question after a time, or where the answered one left the list; leave "Change it" where the answers stood; or let a press there open the page of all questions. */
for (const walks of [false, true])
  test(`a hand that rests where it answered answers nothing else${walks ? ', on the walk too' : ''}`, async ({ company, page }) => {
    await page.clock.install({ time: '2026-05-04T12:00:00Z' })
    writes(company, 'Item 1: yes')
    const waits = company.answers.waits!
    const [first] = waits.items
    const second = { ...structuredClone(first), n: 8, mark: '8'.repeat(64), what: 'Sell bulbs too?' }
    if (!walks) waits.items = [first!, second]
    await company.open(walks ? '/' : '/#task/T-0001')
    if (walks) await page.locator('#needs').click()
    const tile = page.locator('#card .needs')
    await expect(tile).toContainText('Offer delivery on Sundays?')
    await page.clock.runFor(1_000)
    const box = await settled(page, tile.locator('.advise'))
    const again = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await again()
    await expect(tile).toContainText('You answered: yes')
    for (const wait of [500, 1_500, 2_000, 1_000]) {
      await page.clock.runFor(wait)
      await again()
    }
    waits.items = walks ? waits.items.slice(1) : [second]
    company.move('waits')
    await expect(tile.getByRole('button', { name: 'Change it' })).toHaveCount(0)
    for (const wait of [100, 500, 2_000]) {
      await page.clock.runFor(wait)
      await again()
    }
    await expect(tile).toContainText('Offer delivery on Sundays?')
    await expect(tile).toContainText('You answered: yes')
    expect(words(company).map(({ word }) => word)).toEqual([{ says: 'answer', item: 1, mark: first!.mark, text: 'yes' }])
  })

/** Break: take an answered question out of the list of its page, or stand its next buttons where its answers stood. */
for (const where of ['the page of the card', 'its chat', 'the card without a task'])
  test(`a hand that rests where it answered on ${where} answers nothing else`, async ({ company, page }) => {
    writes(company, 'Item 1: yes')
    const waits = company.answers.waits!
    const first = structuredClone(waits.items[0]!)
    const second = { ...structuredClone(first), n: 8, mark: '8'.repeat(64), what: 'Sell bulbs on Sundays?' }
    waits.items = [first, second]
    waits.blockers = []
    const loose = where === 'the card without a task'
    if (loose) for (const { details } of waits.items) delete (details as { task?: string }).task
    await company.open(loose ? '/' : '/#task/T-0001')
    if (loose) await page.locator('#needs').click()
    else await page.locator('#card').getByRole('button', { name: where === 'its chat' ? /^Chat/ : 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
    const asked = page.locator('#card .ask').filter({ hasText: first.what })
    await expect(asked).toBeVisible()
    await rest(page)
    const it = asked.locator('.advise').first()
    await it.scrollIntoViewIfNeeded()
    await rest(page)
    const box = (await it.boundingBox())!
    const again = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await again()
    await expect(asked).toContainText('You answered')
    for (const wait of [600, 1_500]) {
      await page.waitForTimeout(wait)
      await again()
    }
    waits.items = [second]
    company.move('waits')
    await expect(asked.getByRole('button', { name: 'Change it' })).toHaveCount(0)
    for (const wait of [600, 1_500]) {
      await page.waitForTimeout(wait)
      await again()
    }
    await expect(asked).toBeVisible()
    expect(words(company).map(({ word }) => word)).toEqual([{ says: 'answer', item: 1, mark: first.mark, text: 'yes' }])
  })

/** Break: keep each question that ended, also where he did not see it. */
for (const where of ['the page of the card', 'its chat'])
  test(`a question that ended before he opened ${where} does not stand there`, async ({ company, page }) => {
    const waits = company.answers.waits!
    const first = structuredClone(waits.items[0]!)
    const second = { ...structuredClone(first), n: 8, mark: '8'.repeat(64), what: 'Sell bulbs on Sundays?' }
    waits.items = [first, second]
    waits.blockers = []
    await company.open('/#task/T-0001')
    const card = page.locator('#card')
    await expect(card.locator('.needs')).toContainText(first.what)
    waits.items = [second]
    company.move('waits')
    await expect(card.locator('.needs')).toContainText('It no longer waits for you.')
    await card.getByRole('button', { name: where === 'its chat' ? /^Chat/ : 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
    const asked = card.locator('.ask')
    await expect(asked.filter({ hasText: second.what })).toBeVisible()
    await expect(asked).toHaveCount(1)
  })

/** Break: put a new one last, also where he does not see the page. */
test('a question that came before he opened the page of the card stands at its place there', async ({ company, page }) => {
  const waits = company.answers.waits!
  const first = structuredClone(waits.items[0]!)
  const more = (n: number) => ({ ...structuredClone(first), n, mark: `${n}`.repeat(64), what: `Sell bulbs in town ${n}?` })
  waits.items = [more(7), more(8)]
  waits.blockers = []
  await company.open('/#task/T-0001')
  const card = page.locator('#card')
  await expect(card.locator('.needs')).toContainText('town 7')
  waits.items = [more(9), more(7), more(8)]
  company.move('waits')
  await expect(card.locator('.needs')).toContainText('2 more')
  await card.getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
  await expect(card.locator('.ask .what')).toHaveText([9, 7, 8].map((n) => `Sell bulbs in town ${n}?`))
})

/** Breaks: close the card once its task is off the list, or its page once nothing waits there. */
test('the card and its page stay when the task and its last question leave the lists', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  await page.locator('#card').getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
  await expect(page.locator('#card .page .ask').first()).toBeVisible()
  const waits = company.answers.waits!
  waits.items = waits.items.filter(({ details }) => details?.task !== 'T-0001')
  waits.blockers = waits.blockers.filter(({ blocker }) => blocker.task !== 'T-0001')
  const tasks = company.answers.tasks!
  tasks.tasks = tasks.tasks.filter(({ id }) => id !== 'T-0001')
  company.move('waits')
  company.move('store')
  await expect(page.locator('#card .page .ask').first()).toContainText('It no longer waits for you.')
  await expect(page.locator('#card .page .ask').first().locator('.buttons')).toHaveCount(0)
  await page.locator('#card').getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.locator('#card h2')).toContainText('Garden shop')
})

test('the last answer ends "Waits for you", also where nobody works', async ({ company, page }) => {
  writes(company, 'Item 1: yes')
  company.answers.members!.members.forEach((member) => Object.assign(member, { state: 'idle', holds: null }))
  for (const row of company.answers.tasks!.tasks[0].rows) row.taken = null
  company.answers['page.deploys']!.deploys = []
  company.answers.waits!.items = company.answers.waits!.items.slice(0, 1)
  await company.open('/#task/T-0001')
  const status = page.locator('#card .status')
  await expect(status).toContainText('Waits for you')
  await page.locator('#card .needs .advise').click()
  await expect(page.locator('#card .needs')).toContainText('You answered: yes')
  await expect(status).toContainText('Nobody works on it now')
})

test('a late answer leaves the form that was opened meanwhile', async ({ company, page }) => {
  let come = () => {}
  const late = new Promise<void>((done) => { come = done })
  const waits = company.answers.waits!
  const [first] = waits.items
  waits.items = [first, { ...structuredClone(first), n: 8, mark: '8'.repeat(64), what: 'Sell bulbs too?' }]
  writes(company, 'Item 1: yes')
  const { press: answers } = company
  company.press = async (sent) => {
    if (sent.send === 'word') await late
    return answers?.(sent)
  }
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .needs')
  await tile.getByRole('button', { name: 'Another answer' }).click()
  await dialog(page).getByRole('textbox').fill('only')
  await press(page, 'Not now')
  await rest(page)
  await tile.locator('.advise').click()
  await expect.poll(() => words(company)).toHaveLength(1)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await tile.getByRole('button', { name: 'Another answer' }).click()
  await dialog(page).getByRole('textbox').fill('only tulips')
  come()
  await expect(tile).toContainText('You answered: yes')
  await expect(dialog(page).getByRole('textbox')).toHaveValue('only tulips')
})

test('what was answered before stands as answered on the card, and open once it is asked anew', async ({ company, page }, info) => {
  writes(company, 'Item 1: yes')
  const waits = company.answers.waits!
  const [first] = waits.items
  waits.items = [first]
  first.answered = { at: '2026-05-04T10:00:00Z', words: 'yes, from June' }
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  await expect(tile).toContainText('Answered')
  await expect(tile).toContainText('You answered: yes, from June')
  await expect(tile).toHaveClass(/landed/)
  await expect(page.getByRole('button', { name: 'Chat', exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('answered.png') })
  delete first.answered
  company.move('waits')
  await expect(tile.locator('.advise')).toBeVisible()
  await rest(page)
  await tile.locator('.advise').click()
  await expect(tile).toContainText('You answered: yes')
  // The list keeps an answer as one line, not as it was typed.
  first.answered = { at: '2026-05-04T11:00:00Z', words: 'yes …' }
  company.move('waits')
  await rest(page)
  await tile.getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
  await expect(page.locator('#card .page .ask')).toContainText('You answered at')
  await expect(page.locator('#card .page .ask')).toHaveClass(/landed/)
  await page.keyboard.press('Escape')
  delete first.answered
  company.move('waits')
  await expect(tile.locator('.advise')).toBeVisible()
  await expect(tile).toContainText('Waits for you')
})

// Breaks: send the answer as one to an item; or leave the button of the advice out.
test('what blocks a task is answered on the card as advised, by a word about the task', async ({ company, page }, info) => {
  writes(company, 'About T-0002: the one by the sea')
  await company.open('/#task/T-0002')
  const tile = page.locator('#card .tile.needs')
  await expect(tile).toContainText('Which town comes second?')
  await expect(tile.locator('.says .button')).toHaveText(['As advised the one by the sea', 'Another answer'])
  await expect(tile).not.toContainText('We advise')
  await page.screenshot({ path: info.outputPath('advised.png') })
  await tile.locator('.advise').click()
  await expect(tile).toContainText('You answered: the one by the sea')
  expect(words(company).map(({ word }) => word)).toEqual([{ says: 'about', task: 'T-0002', text: '“Which town comes second?”: the one by the sea' }])
})

// Breaks: leave it to the list alone, or cut what the decision says.
test('the card says above the buttons which decision an answer ends', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 360, height: 560 })
  const settles = 'No delivery on Sundays, in no town, until the second van is there and somebody drives it.'
  company.answers.waits!.items[0].details!.choices[0]!.ends = { decision: { id: 'P-0007', settles } }
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  const over = tile.getByText(`\u201cyes\u201d ends a decision of yours: ${settles} P-0007`, { exact: true })
  const yes = tile.getByRole('button', { name: /^yes/ })
  await expect(over).toBeInViewport({ ratio: 1 })
  await expect(yes).toBeInViewport({ ratio: 1 })
  expect((await over.boundingBox())!.y).toBeLessThan((await yes.boundingBox())!.y)
  await page.screenshot({ path: info.outputPath('ends.png') })
})

// Break: say which decision ends, and leave out what it kept.
test('the card says above the buttons what the owner no longer decides', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 390, height: 664 })
  const decision = { id: 'P-0007', settles: 'No delivery on Sundays.', keeps: 'each new delivery day' }
  company.answers.waits!.items[0].details!.choices[0]!.ends = { decision }
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  const kept = tile.getByText('That decision then no longer keeps this for you: each new delivery day', { exact: true })
  const yes = tile.getByRole('button', { name: /^yes/ })
  await expect(kept).toBeInViewport({ ratio: 0.95 })
  await expect(yes).toBeInViewport({ ratio: 0.99 })
  expect((await kept.boundingBox())!.y).toBeLessThan((await yes.boundingBox())!.y)
  await page.screenshot({ path: info.outputPath('kept.png') })
})

// Break: cut the advice after three lines.
test('a long advice stands whole on the button that sends it', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 390, height: 664 })
  company.answers.waits!.blockers[0]!.recommend = 'the one by the sea, since it is open all year and takes thirty people. '.repeat(5).trim()
  await company.open('/#task/T-0002')
  const all = page.locator('#card .needs').getByRole('button', { name: 'As advised' }).locator('span')
  await expect(all).toContainText('thirty people')
  await page.screenshot({ path: info.outputPath('advice.png') })
  expect(await all.evaluate((one) => one.scrollHeight - one.clientHeight)).toBeLessThanOrEqual(1)
  await page.locator('#card .needs').getByRole('button', { name: 'Another answer' }).scrollIntoViewIfNeeded()
  await expect(page.locator('#card .needs').getByRole('button', { name: 'Another answer' })).toBeInViewport({ ratio: 0.95 })
})

// Breaks: keep it open once the second one is sent; or stand its two buttons under each other.
test('an answer can be changed, and the last one counts', async ({ company, page }) => {
  // The first answer to a question of a task ends it; one that is none can be changed.
  delete company.answers.waits!.items[0]!.question
  writes(company, 'Item 1: no')
  const waits = company.answers.waits!
  const [first] = waits.items
  waits.items = [first, { ...structuredClone(first), n: 8, mark: '8'.repeat(64), what: 'Sell bulbs too?' }]
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  // Before the clock stands: the card is drawn by it.
  await expect(tile.locator('.advise')).toBeVisible()
  await page.clock.pauseAt('2026-05-04T12:01:00Z')
  await tile.locator('.advise').click()
  await expect(tile).toContainText('You answered: yes')
  await page.clock.runFor(600)
  // Side by side, whole on the tile.
  const [its, change, on] = [(await tile.boundingBox())!, (await tile.getByRole('button', { name: 'Change it' }).boundingBox())!, (await tile.getByRole('button', { name: 'Next question' }).boundingBox())!]
  expect(on.x - change.x - change.width).toBeGreaterThan(12)
  expect(on.x + on.width).toBeLessThan(its.x + its.width)
  await tile.getByRole('button', { name: 'Change it' }).click()
  await page.clock.runFor(5_000)
  await expect(tile).toContainText('Offer delivery on Sundays?')
  await expect(tile).toContainText('You answered: yes')
  await tile.getByRole('button', { name: 'Keep my answer' }).click()
  await page.clock.runFor(600)
  await tile.getByRole('button', { name: 'Change it' }).click()
  await page.clock.runFor(600)
  await tile.getByRole('button', { name: /^no / }).click()
  await expect(tile).toContainText('You answered: no')
  await expect(tile.getByRole('button', { name: 'Change it' })).toBeVisible()
  expect(words(company).map(({ word }) => word)).toEqual(['yes', 'no'].map((text) => ({ says: 'answer', item: 1, mark: first.mark, text })))
})

// Break: give the red tile the narrow side.
test('at half a screen every answer stands on the red tile, and no tile is cut', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 740, height: 720 })
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .tile.needs')
  for (const name of [/^yes advised/, /^no /, 'Another answer', 'Later']) await expect(tile.getByRole('button', { name })).toBeInViewport({ ratio: 0.99 })
  const [red, status] = await Promise.all(['needs', 'status'].map((name) => page.locator(`#card .tile.${name}`).boundingBox()))
  expect(red!.width).toBeGreaterThan(status!.width)
  expect(await page.locator('#card .needs > .body').evaluate((one) => one.scrollHeight - one.clientHeight)).toBeLessThan(2)
  await page.screenshot({ path: info.outputPath('half.png') })
})
