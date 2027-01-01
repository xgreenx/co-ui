import type { Locator, Page } from '@playwright/test'
import type { Attached, Sent } from '../page/answers.js'
import { type Company, expect, test } from './open.js'
import { grown } from './talk.js'

interface Given {
  name: string
  type: string
  body: Buffer
}

const dialog = (page: Page) => page.locator('dialog.say')
const words = (company: Company) => company.sent.filter((sent): sent is Extract<Sent, { send: 'word' }> => sent.send === 'word')
const text = (name: string, body = 'a line'): Given => ({ name, type: 'text/plain', body: Buffer.from(body) })
const picture = async (page: Page, name = 'button.png', type = 'image/png'): Promise<Given> => ({ name, type, body: await page.screenshot() })

/** Pastes or drops files at `at`, with what else the clipboard holds of the same thing. */
async function gives(page: Page, how: 'paste' | 'drop', at: string, files: Given[], beside: Record<string, string> = {}) {
  const given = files.map(({ body, ...file }) => ({ ...file, body: body.toString('base64') }))
  return page.locator(at).evaluate((place, { how, given, beside }) => {
    const data = new DataTransfer()
    for (const { name, type, body } of given) data.items.add(new File([Uint8Array.from(atob(body), (one) => one.charCodeAt(0))], name, { type }))
    for (const [type, words] of Object.entries(beside)) data.setData(type, words)
    const options = { bubbles: true, cancelable: true }
    const event = how === 'paste' ? new ClipboardEvent('paste', { ...options, clipboardData: data }) : new DragEvent('drop', { ...options, dataTransfer: data })
    return !place.dispatchEvent(event)
  }, { how, given, beside })
}

/** The form of an answer in the owner's own words, in a company that writes each word down. */
async function answering(company: Company, page: Page) {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'Item 1: a file', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'Item 1: a file', undoable: false } }
  }
  await company.open('/#waits/1')
  await page.locator('#waits details[open]').getByRole('button', { name: 'Another answer' }).click()
  await expect(dialog(page).getByRole('textbox')).toBeVisible()
  return { form: dialog(page), rows: dialog(page).locator('.field li'), send: dialog(page).getByRole('button', { name: 'Send', exact: true }) }
}

test('files are pasted, dropped and picked, and go out with the text', async ({ company, page }, info) => {
  const { form, rows, send } = await answering(company, page)
  await expect(send).toBeDisabled()
  await form.getByRole('textbox').fill('This button is off')
  expect(await gives(page, 'paste', 'dialog.say textarea', [await picture(page)])).toBe(true)
  await expect(rows.locator('img')).toHaveJSProperty('complete', true)
  expect(await gives(page, 'drop', 'dialog.say h2', [text('notes.txt')])).toBe(true)
  const picker = page.waitForEvent('filechooser')
  await form.getByRole('button', { name: 'Add files' }).click()
  await (await picker).setFiles({ name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(1_234_567) })
  await expect(rows.locator('.name')).toHaveText(['button.png', 'notes.txt', 'plan.pdf'])
  await expect(rows.locator('small')).toHaveText([/[KM]B$/, '6 bytes', '2 MB'])
  await page.screenshot({ path: info.outputPath('field.png') })
  await form.getByRole('button', { name: 'Take out notes.txt' }).click()
  await send.click()
  await expect(form.locator('.goes')).toBeVisible()
  const files = [{ sum: 's1', name: 'button.png' }, { sum: 's3', name: 'plan.pdf' }]
  expect(company.sent[0]).toMatchObject({ send: 'ask', files })
  expect(words(company)[0]).toMatchObject({ word: { says: 'answer', text: 'This button is off' }, files, mark: 'c4' })
})

/** Whether the browser shows a PDF: a phone's Chrome doesn't, and headless ones differ. */
const shows = (page: Page, pdf: boolean) => page.addInitScript((pdf) => Object.defineProperty(navigator, 'pdfViewerEnabled', { get: () => pdf }), pdf)

test('a sent picture stands in the talk, and any other file by its name', async ({ company, page }, info) => {
  await shows(page, true)
  await company.open()
  const { body } = await picture(page)
  company.files.set('s1', body)
  const files: Attached[] = [
    { sum: 's1', name: 'button.png', kind: 'png', size: body.length },
    { sum: 's2', name: 'plan.pdf', kind: 'pdf', size: 1_234_567 },
    { sum: 's3', name: 'notes.txt', kind: 'text', size: 6 },
    { sum: 's4', name: 'plan.zip', kind: 'other', size: 9 },
  ]
  const said = company.answers['page.talk']?.entries[0]
  if (said?.kind !== 'word') throw new Error('no word')
  said.files = files
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  const shown = page.locator('#card .talk .files')
  // The chat opens at the oldest question, and a picture is read once it comes into sight.
  await shown.getByRole('link', { name: 'button.png' }).scrollIntoViewIfNeeded()
  await expect.poll(() => shown.locator('img').evaluate((one: HTMLImageElement) => one.naturalWidth)).toBeGreaterThan(0)
  const pdf = shown.getByRole('link', { name: 'plan.pdf 2 MB' })
  await expect(pdf).toHaveAttribute('href', '/files/s2')
  await expect(pdf).not.toHaveAttribute('download')
  await expect(shown.getByRole('link', { name: 'Save plan.pdf' })).toHaveAttribute('download', 'plan.pdf')
  await expect(shown.getByRole('link', { name: 'plan.zip 9 bytes' })).toHaveAttribute('download', 'plan.zip')
  await expect(shown.getByRole('link', { name: 'notes.txt 6 bytes' })).toHaveAttribute('href', '/files/s3')
  await page.screenshot({ path: info.outputPath('talk.png') })
})

// Break: ask for no `pdfViewerEnabled` in files.js.
test('where the browser shows no PDF, a press saves it under its name and says where it is', async ({ company, page }) => {
  await shows(page, false)
  await company.open()
  const said = company.answers['page.talk']?.entries[0]
  if (said?.kind !== 'word') throw new Error('no word')
  said.files = [{ sum: 's2', name: 'plan.pdf', kind: 'pdf', size: 8 }]
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  const file = page.locator('#card .talk .files li', { hasText: 'plan.pdf' })
  await expect(file.getByRole('link')).toHaveCount(1)
  await expect(file.getByRole('link')).toHaveAttribute('download', 'plan.pdf')
  await file.getByRole('link').click()
  await expect(file.getByRole('status')).toHaveText('Goes to your downloads')
})

/** Presses `link` in the open chat, and lets go of it only after `meanwhile`: it stands where it stood. */
async function pressed(page: Page, link: Locator, meanwhile: () => Promise<unknown>) {
  await grown(page)
  await link.scrollIntoViewIfNeeded()
  await link.hover()
  const before = await link.boundingBox()
  await page.mouse.down()
  await meanwhile()
  // Two pictures of the screen: what would move has moved.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect(await link.boundingBox()).toEqual(before)
  await page.mouse.up()
}

// Breaks: leave the width of `.picture` in talk/line.css to what it holds; take its class off in files.js where no picture comes;
// leave its `pointer-events` out.
for (const [what, kind] of [['come', 'picture'], ['do not come', 'none'], ['are no pictures', 'text']] as const)
  for (const on of ['plan.pdf', 's3.png'])
    test(`a press on ${on} counts while the pictures ${what}`, async ({ company, page }) => {
      await shows(page, false)
      await company.open()
      const pictures = ['s1', 's3', 's4', 's5']
      const body = kind === 'text' ? Buffer.from('no picture') : await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 150 } })
      if (kind !== 'none') for (const sum of pictures) company.files.set(sum, body)
      const come = Promise.withResolvers<void>()
      await page.route('**/files/*', async (route) => {
        await come.promise
        await route.fallback()
      })
      const talk = company.answers['page.talk']!
      const [said] = talk.entries
      if (said?.kind !== 'word') throw new Error('no word')
      said.files = [...pictures.map((sum) => ({ sum, name: `${sum}.png`, kind: 'png' as const, size: 8 })), { sum: 's2', name: 'plan.pdf', kind: 'pdf', size: 8 }]
      talk.entries = [said]
      Object.assign(company.answers.waits!, { items: [], blockers: [] })
      const asked = Promise.all(pictures.map((sum) => page.waitForRequest(`**/files/${sum}`)))
      await page.evaluate(() => (location.hash = '#task/T-0001'))
      await page.getByRole('button', { name: /^Chat/ }).click()
      await grown(page)
      const files = page.locator('#card .talk .files')
      const small = files.first()
      // The chat opens at its end, and each picture is asked for once it comes into sight.
      await expect(small.getByRole('link')).toHaveCount(pictures.length)
      for (const one of await small.getByRole('link').all()) await one.scrollIntoViewIfNeeded()
      const all = await asked
      await pressed(page, files.getByRole('link', { name: on }), async () => {
        come.resolve()
        await Promise.all(all.map(async (one) => (await one.response())?.finished()))
        if (kind === 'picture') await expect.poll(() => small.locator('img').evaluateAll((all) => all.filter((one) => (one as HTMLImageElement).naturalWidth).length)).toBe(pictures.length)
        else await expect(small.locator('.name')).toHaveCount(pictures.length)
      })
      if (on === 'plan.pdf') await expect(files.getByRole('status')).toHaveText('Goes to your downloads')
      else await expect(page.getByRole('dialog', { name: on })).toBeVisible()
    })

/** The open chat with one message, which turns late after a minute and a half. */
async function turning(company: Company, page: Page) {
  await shows(page, false)
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  const at = '2026-05-04T11:59:30Z'
  company.answers['page.talk'] = {
    entries: [{ place: 'p1', day: '2026-05-04', at, kind: 'word', id: 'W-0001', text: 'Hello', task: 'T-0001', readers: [], stands: { is: 'sent', to: 'lead-1', since: at }, files: [{ sum: 's2', name: 'plan.pdf', kind: 'pdf', size: 8 }], settled: [] }],
    next: null,
    hidden: 0,
  }
  await company.open('/#task/T-0001')
  await page.getByRole('button', { name: /^Chat/ }).click()
  const word = page.locator('#card .talk .yours small strong')
  await expect(word).toHaveText('Sent to lead-1')
  return word
}

// Break: give `draw` to the timer in talk.js.
test('a press on a file counts while its message turns late', async ({ company, page }) => {
  const word = await turning(company, page)
  await pressed(page, page.locator('#card .talk .files').getByRole('link'), () => page.clock.runFor(100_000))
  await expect(page.locator('#card .talk .files').getByRole('status')).toHaveText('Goes to your downloads')
  await expect(word).toHaveText('lead-1 hasn’t read it yet')
})

// Break: leave `mine` out of `late` in talk.js.
test('a chat that closes under a press as its message turns late stays empty', async ({ company, page }) => {
  await turning(company, page)
  const log = (await page.locator('#card .talk .log').elementHandle())!
  await page.locator('#card .talk .log').hover()
  await page.mouse.down()
  await page.clock.runFor(100_000)
  await page.evaluate(() => (location.hash = '#waits'))
  await expect.poll(() => log.evaluate((one) => one.childElementCount)).toBe(0)
  await page.mouse.up()
  await page.clock.runFor(1_000)
  expect(await log.evaluate((one) => one.childElementCount)).toBe(0)
})

// Break: open one at each press.
test('a second press while the first still loads opens no second picture', async ({ company, page }) => {
  await company.open()
  company.files.set('s1', await page.screenshot())
  const said = company.answers['page.talk']?.entries[0]
  if (said?.kind !== 'word') throw new Error('no word')
  said.files = [{ sum: 's1', name: 'oven.png', kind: 'png', size: 8 }]
  const style = Promise.withResolvers<void>()
  await page.route('**/viewer.css', async (route) => {
    await style.promise
    await route.fallback()
  })
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  const small = page.locator('#card .talk .files').getByRole('link', { name: 'oven.png' })
  // The small picture loads in sight alone.
  await small.scrollIntoViewIfNeeded()
  await expect(small.locator('img')).toBeVisible()
  const asked = page.waitForRequest('**/viewer.css')
  await small.click()
  await asked
  await small.click()
  style.resolve()
  const viewer = page.getByRole('dialog', { name: 'oven.png' })
  await expect(viewer.locator('img')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toHaveCount(0)
})

// Break, in WebKit: leave `link.focus` out of files.js.
test('the picture of an answer opens large, scrolls and is saved from there', async ({ company, page }, info) => {
  await company.open()
  const body = await page.screenshot()
  company.files.set('s1', body)
  const talk = company.answers['page.talk']
  if (!talk?.entries[0]) throw new Error('no talk')
  const { place, day, at } = talk.entries[0]
  const files: Attached[] = [{ sum: 's1', name: 'oven.png', kind: 'png', size: body.length }]
  talk.entries.unshift({ place: `${place}1`, day, at, kind: 'answer', to: 'W-0001', by: 'dev-1', text: 'Like this.', files })
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  const answer = page.locator('#card .talk .theirs', { hasText: 'Like this.' })
  const small = answer.getByRole('link', { name: 'oven.png' })
  await small.scrollIntoViewIfNeeded()
  await small.click()
  const viewer = page.getByRole('dialog', { name: 'oven.png' })
  await expect.poll(() => viewer.locator('img').evaluate((one: HTMLImageElement) => one.naturalWidth)).toBeGreaterThan(0)
  await expect(viewer.getByRole('link', { name: 'Save' })).toHaveAttribute('download', 'oven.png')
  const { scrolls, wide } = await viewer.locator('.picture').evaluate((place) => ({
    scrolls: getComputedStyle(place).overflowY,
    wide: place.scrollWidth > place.clientWidth,
  }))
  expect({ scrolls, wide }).toEqual({ scrolls: 'auto', wide: false })
  await page.screenshot({ path: info.outputPath('viewer.png') })
  // The card behind it stays open.
  await page.keyboard.press('Escape')
  await expect(viewer).toHaveCount(0)
  await expect(answer).toBeVisible()
  await expect(small).toBeFocused()
})

// Breaks, each in turn: make the files anew with each line in talk.js; let `load` of files.js read each time.
test('a sent picture stays as its sentence moves on, and opens large without another load', async ({ company, page }) => {
  await company.open()
  const { body } = await picture(page)
  company.files.set('s1', body)
  const word = company.answers['page.talk']?.entries[0]
  if (word?.kind !== 'word') throw new Error('no word')
  word.files = [{ sum: 's1', name: 'button.png', kind: 'png', size: body.length }]
  let loads = 0
  page.on('request', (one) => (loads += Number(one.url().endsWith('/files/s1'))))
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await page.getByRole('button', { name: /^Chat/ }).click()
  const line = page.locator('#card .talk .yours', { hasText: word.text })
  const link = line.getByRole('link', { name: 'button.png' })
  await link.scrollIntoViewIfNeeded()
  const shown = link.locator('img')
  const wide = () => shown.evaluate((one: HTMLImageElement) => one.naturalWidth)
  await expect.poll(wide).toBeGreaterThan(0)
  const first = await shown.elementHandle()
  word.stands = { is: 'taken', by: 'lead-1', role: null, since: '2026-05-04T09:21:00+00:00' }
  company.move('mail')
  await expect(line).toContainText('has read it')
  expect(await shown.evaluate((one, first) => one === first, first)).toBe(true)
  expect(await wide()).toBeGreaterThan(0)
  await link.click()
  const large = page.getByRole('dialog', { name: 'button.png' }).locator('img')
  await expect.poll(() => large.evaluate((one: HTMLImageElement) => one.naturalWidth)).toBeGreaterThan(0)
  expect(loads).toBe(1)
})

test('a file that did not arrive says so, and goes again or is taken out', async ({ company, page }) => {
  const { form, rows, send } = await answering(company, page)
  const answers = [507, 500, 'text' as const]
  company.file = () => answers.shift() ?? 'text'
  await form.getByRole('textbox').fill('See the notes')
  await gives(page, 'paste', 'dialog.say textarea', [text('notes.txt')])
  await expect(rows).toContainText('There is no room for it now.')
  await expect(send).toBeDisabled()
  await rows.getByRole('button', { name: 'Try again' }).click()
  await expect(rows).toContainText('It did not arrive.')
  await rows.getByRole('button', { name: 'Try again' }).click()
  await expect(rows).toContainText('6 bytes')
  await expect(send).toBeEnabled()
  await rows.getByRole('button', { name: 'Take out notes.txt' }).click()
  await expect(rows).toHaveCount(0)
  await send.click()
  await expect(form.locator('.goes')).toBeVisible()
  expect(words(company)[0]).not.toHaveProperty('files')
})

test('what cannot go says so at once, and the text and the other files stay', async ({ company, page }) => {
  const { form, rows } = await answering(company, page)
  await form.getByRole('textbox').fill('Look')
  await page.locator('dialog.say textarea').evaluate((place) => {
    const data = new DataTransfer()
    data.items.add(new File([new Uint8Array(50 * 1024 * 1024 + 1)], 'film.mov'))
    data.items.add(new File([], 'nothing.txt'))
    for (let n = 1; n <= 11; n++) data.items.add(new File(['a line'], `${n}.txt`))
    place.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }))
  })
  const told = form.locator('.field > .changed')
  await expect(told).toHaveText('film.mov has 53 MB: 50 MB at most. nothing.txt is empty. You can send up to 10 files at once.')
  await expect(rows).toHaveCount(10)
  await expect(rows.getByText('On its way')).toHaveCount(0)
  await expect(form.getByRole('button', { name: 'Add files' })).toBeDisabled()
  await expect(form.getByRole('textbox')).toHaveValue('Look')
})

test('an unsent text keeps its files when the form is closed', async ({ company, page }) => {
  const { form, rows } = await answering(company, page)
  await gives(page, 'paste', 'dialog.say textarea', [text('notes.txt')])
  await expect(rows).toContainText('6 bytes')
  await form.getByRole('button', { name: 'Not now' }).click()
  await page.locator('#waits details[open]').getByRole('button', { name: 'Another answer' }).click()
  await expect(rows).toContainText('notes.txt')
  await form.getByRole('button', { name: 'Send', exact: true }).click()
  await form.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('#waits details[open]')).toContainText('You wrote: a file')
})

test('a piece of a table is pasted as its text, not as its picture', async ({ company, page }) => {
  const { rows } = await answering(company, page)
  const table = { 'text/plain': 'one', 'text/html': '<td>one</td>' }
  expect(await gives(page, 'paste', 'dialog.say textarea', [await picture(page)], table)).toBe(false)
  await expect(rows).toHaveCount(0)
})

test('an iPhone\u2019s photo goes out as a JPEG', async ({ company, page }) => {
  const { rows } = await answering(company, page)
  // Playwright gives no body of a file that WebKit sends.
  await page.evaluate(() => {
    const send = window.fetch
    window.fetch = async (to, how) => {
      if (how?.body instanceof File) document.body.dataset.sent = `${new Uint8Array(await how.body.slice(0, 3).arrayBuffer())}`
      return send(to, how)
    }
  })
  // The browser reads a picture by its bytes, whatever its name says.
  await gives(page, 'paste', 'dialog.say textarea', [await picture(page, 'IMG_1.HEIC', 'image/heic')])
  await expect(rows.locator('.name')).toHaveText('IMG_1.jpg')
  await expect(rows.locator('small')).toHaveText(/[KM]B$/)
  await expect(page.locator('body')).toHaveAttribute('data-sent', '255,216,255')
})

test('a file dropped beside the form does not replace the page', async ({ company, page }) => {
  const { rows } = await answering(company, page)
  expect(await gives(page, 'drop', '#waits', [text('notes.txt')])).toBe(true)
  await expect(rows).toHaveCount(0)
})
