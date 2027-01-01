import type { Sent } from '../page/answers.js'
import { expect, test } from './open.js'
import { about, page, said, writing } from './talk.js'

test('what is typed below the talk goes out about its task, and the talk is read anew', async ({ company, page }, info) => {
  const { talk, text, send } = await writing(company, page)
  await expect(talk.locator('.log > ul > li:is(.yours, .theirs)').last()).toContainText('Show the bus stop too.')
  await expect(send).toBeDisabled()
  await text.fill('The button is off')
  const picker = page.waitForEvent('filechooser')
  await talk.getByRole('button', { name: 'Add files' }).click()
  await (await picker).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a line') })
  await expect(talk.locator('.field li')).toContainText('6 bytes')
  await page.screenshot({ path: info.outputPath('write.png') })
  const said = company.answers['page.talk']
  if (!said) throw new Error('no talk')
  said.entries.unshift({ place: 'g', day: '2026-05-04', at: '2026-05-04T10:00:00Z', kind: 'word', id: 'W-0009', text: 'The button is off', task: 'T-0001', readers: [], settled: [] })
  await send.click()
  await expect(talk.locator('.log > ul > li:is(.yours, .theirs)').last()).toContainText('The button is off')
  await expect(text).toHaveValue('')
  await expect(talk.locator('.field li')).toHaveCount(0)
  expect(about(company)).toMatchObject([{ word: { says: 'about', task: 'T-0001', text: 'The button is off' }, files: [{ sum: 's1', name: 'notes.txt' }], mark: 'c4' }])
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
})

test('a line without an answer goes again as the same one, and a refused one stays', async ({ company, page }) => {
  const { talk, text, send } = await writing(company, page)
  const written = company.press
  company.press = (sent) => (sent.send === 'ask' ? { refused: 'That holds a credential.' } : undefined)
  await text.fill('A line')
  await send.click()
  await expect(talk).toContainText('That holds a credential.')
  await expect(text).toHaveValue('A line')
  await expect(text).toBeFocused()
  company.press = (sent) => (sent.send === 'ask' ? written(sent) : undefined)
  await send.click()
  await expect(talk).toContainText('Sent again, it still counts once.')
  await expect(text).toBeDisabled()
  company.press = written
  await talk.getByRole('button', { name: 'Send it again' }).click()
  await expect(text).toHaveValue('')
  const [first, second] = about(company)
  expect(second).toEqual(first)
})

// Break: make the buttons of write.js plain ones again.
test('the second of two quick presses on "Send it again" sends nothing', async ({ company, page }) => {
  const { talk, text, send } = await writing(company, page)
  const written = company.press
  company.press = (sent) => (sent.send === 'ask' ? written(sent) : undefined)
  await text.fill('A line')
  await send.click()
  const again = talk.getByRole('button', { name: 'Send it again' })
  const box = await again.boundingBox()
  if (!box) throw new Error('no button')
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.click(x, y)
  await expect(again).toBeVisible()
  // What a double press brings after the first: the same place, by then the new button.
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
  await expect(again).toBeVisible()
  company.press = written
  await again.click()
  await expect(text).toHaveValue('')
  expect(about(company)).toHaveLength(3)
})

// Break: look for the focus outside the field alone.
test('a line refused at once keeps the keyboard in its field', async ({ company, page }) => {
  // The answer is there before the browser drops the focus of the disabled button.
  await page.addInitScript(() => {
    const real = window.fetch
    window.fetch = (to, how) => (to === '/press' ? Promise.resolve(Response.json({ refused: 'That holds a credential.' })) : real(to, how))
  })
  const { talk, text, send } = await writing(company, page)
  await text.fill('A line')
  await send.focus()
  await send.press('Enter')
  await expect(talk).toContainText('That holds a credential.')
  await expect(text).toBeFocused()
})

test('a line that was not sent waits in its own talk', async ({ company, page }) => {
  const { talk, text } = await writing(company, page)
  await text.fill('Half a line')
  await page.evaluate(() => (location.hash = '#task/T-0002'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(text).toHaveValue('')
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(text).toHaveValue('Half a line')
  await expect(talk.getByRole('textbox')).toHaveCount(1)
})

// Break: make a talk of its own for each card.
test('a line that was not sent is there again once the card was closed', async ({ company, page }) => {
  const { talk, text, send } = await writing(company, page)
  await text.fill('Half a line')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('#card')).toBeHidden()
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  await expect(text).toHaveValue('Half a line')
  await expect(talk.getByRole('textbox')).toHaveCount(1)
  await send.click()
  await expect(text).toHaveValue('')
  expect(about(company)).toMatchObject([{ word: { text: 'Half a line' } }])
})

test('the Enter key sends at a computer and makes a new line on a phone', async ({ company, page, isMobile }) => {
  const { text } = await writing(company, page)
  await text.fill('One')
  await text.press('Shift+Enter')
  await text.pressSequentially('two')
  expect(company.sent).toEqual([])
  await text.press('Enter')
  if (isMobile) return expect(text).toHaveValue('One\ntwo\n')
  await expect(text).toHaveValue('')
  expect(about(company)).toMatchObject([{ word: { text: 'One\ntwo' } }])
})

// Break: in `wrote` of talk.js, go on where another talk stands.
test('a late answer moves only the chat it was sent from', async ({ company, page: tab }) => {
  const { text, send } = await writing(company, tab)
  const answer = Promise.withResolvers<void>()
  const written = company.press
  company.press = (async (sent: Sent) => (await answer.promise, written(sent))) as never
  await text.fill('A line')
  const typed = (await text.elementHandle())!
  await send.click()
  const other = page(60, 1)
  company.answers['page.talk'] = other
  await tab.evaluate(() => (location.hash = '#task/T-0002'))
  await tab.getByRole('button', { name: /^Chat/ }).click()
  const log = tab.locator('#card .talk .log')
  const read = log.getByText('Sentence 20', { exact: true })
  await read.evaluate((one) => one.scrollIntoView({ block: 'center' }))
  other.entries.unshift({ ...said(61), day: '2026-06-01' })
  company.move('mail')
  await expect(tab.getByRole('button', { name: '1 new below' })).toBeVisible()
  answer.resolve()
  await expect.poll(() => typed.evaluate((one) => (one as HTMLTextAreaElement).value)).toBe('')
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  await expect(read).toBeInViewport()
  await expect(tab.getByRole('button', { name: '1 new below' })).toBeVisible()
  expect(company.seen).not.toContainEqual(expect.objectContaining({ place: 'p61' }))
})

// Breaks, each in turn: leave `long` out of `check` in write.js; count `text.length` in words.js.
test('a text that is too long says so while he types, and does not go', async ({ company, page }) => {
  const { talk, text, send } = await writing(company, page)
  await text.fill('🍊'.repeat(4_001))
  await expect(talk.getByText('4001 characters are too many: 4000 at most.')).toBeVisible()
  await expect(send).toBeDisabled()
  await text.press('Enter')
  expect(company.sent).toEqual([])
  await text.fill('🍊'.repeat(4_000))
  await expect(talk.getByText('too many')).toHaveCount(0)
  await expect(send).toBeEnabled()
})
