import { readFile } from 'node:fs/promises'
import { type Server, createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import { type Locator, type Page, devices, expect, test } from '@playwright/test'
import { test as inCompany } from './open.js'

const PASS = 'b'.repeat(64)
const AGAIN = 'The text did not come: press Send again, and what you said goes once more.'
const ASKS = 'The browser asks whether this page may use the microphone: answer it there, or press again to stop.'
const CUT = 'A piece of what you said was lost on the way, so the text may end early: press Send again, and the whole goes once more.'
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' }

/**
 * The page's files from a server of the test's own on `localhost`: a microphone and a sound thread are given to a secure
 * page alone, and the browser fetches a sound thread's module past any route.
 */
let server: Server
let SITE = ''
test.beforeAll(async () => {
  server = createServer(async (asked, answer) => {
    const { pathname } = new URL(asked.url ?? '/', 'http://localhost')
    const file = pathname === '/' ? null : await readFile(new URL(`../page${pathname}`, import.meta.url)).catch(() => null)
    if (pathname === '/') answer.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Speak</title>')
    else if (file) answer.writeHead(200, { 'content-type': TYPES[extname(pathname)] ?? 'text/plain' }).end(file)
    else answer.writeHead(404).end()
  })
  await new Promise<void>((done) => server.listen(0, 'localhost', done))
  SITE = `http://localhost:${(server.address() as AddressInfo).port}`
})
test.afterAll(() => new Promise<void>((done) => server.close(() => done())))

/** What the made-up server heard of one recording. */
interface Heard {
  started: number
  pieces: Buffer[]
  passes: string[]
  ended: number
  stopped: number
}

/**
 * A page with one field and its microphone, on a server that answers `/speech` with `answer` once a recording ends;
 * the microphone gives a tone, and the page notes what it asked of it. A test's own script that runs first may set
 * `silent` (the tone waits for `speakUp()`) or `fails` (the name of the microphone's failure).
 */
async function speaking(page: Page, answer: unknown, start: unknown = { recording: 'r1' }) {
  const heard: Heard = { started: 0, pieces: [], passes: [], ended: 0, stopped: 0 }
  await page.route(`${SITE}/speech**`, async (route) => {
    const { pathname } = new URL(route.request().url())
    heard.passes.push(route.request().headers()['press-pass'] ?? '')
    if (pathname === '/speech') return (heard.started++, route.fulfill({ json: start }))
    if (pathname === '/speech/r1') return (heard.pieces.push(route.request().postDataBuffer() ?? Buffer.of()), route.fulfill({ status: 204 }))
    if (pathname === '/speech/r1/end') return (heard.ended++, route.fulfill({ json: answer }))
    if (pathname === '/speech/r1/stop') return (heard.stopped++, route.fulfill({ status: 204 }))
    return route.fulfill({ status: 404 })
  })
  await page.addInitScript((pass) => {
    localStorage.setItem('press', pass)
    const asked: MediaStreamConstraints[] = []
    const streams: MediaStream[] = []
    Object.assign(window, { asked, streams })
    MediaDevices.prototype.getUserMedia = async (wanted) => {
      asked.push(wanted ?? {})
      const fails = Reflect.get(window, 'fails')
      if (fails) throw new DOMException('', fails)
      const context = new AudioContext()
      const tone = context.createOscillator()
      const out = context.createMediaStreamDestination()
      if (Reflect.get(window, 'silent')) Object.assign(window, { speakUp: () => tone.connect(out) })
      else tone.connect(out)
      tone.start()
      streams.push(out.stream)
      return out.stream
    }
  }, PASS)
  await page.goto(SITE)
  await page.evaluate(async (file) => {
    const { speak } = await import(file)
    const text = document.createElement('textarea')
    const told = document.createElement('p')
    told.className = 'told'
    document.body.append(text, speak(text, told), told)
    // The page's own guard of each press.
    const guard = '/meant.js'
    const { meant } = await import(guard)
    meant()
  }, '/say/speak.js')
  return heard
}

/** Break: take `data-opens` off the button, and let `meant.js` read the seconds before its name. */
test('a second press where the pointer rested ends the recording, however long it ran', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  const box = (await page.getByRole('button', { name: 'Speak' }).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.click(x, y)
  await expect(page.getByRole('button', { name: 'Stop and write' })).toContainText('0:05', { timeout: 30_000 })
  await page.mouse.click(x, y)
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
  expect(heard).toMatchObject({ started: 1, ended: 1 })
})

test('a press records, the next writes the text into the field, to be changed', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  const field = page.getByRole('textbox')
  await field.fill('Please')
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(page.getByRole('button', { name: 'Stop and write' })).toHaveAttribute('aria-pressed', 'true')
  // Two pieces are two seconds of sound, which a busy machine may take longer to record.
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(field).toHaveValue('Please Merge it.')
  await expect(field).toBeFocused()
  await expect(page.getByRole('button', { name: 'Speak' })).toHaveAttribute('aria-pressed', 'false')
  expect(heard).toMatchObject({ started: 1, ended: 1, stopped: 0 })
  expect(heard.passes.every((pass) => pass === PASS)).toBe(true)
  // A second at 16 kHz in 16-bit samples, the last piece shorter; none of odd length.
  expect(heard.pieces.slice(0, -1).map((piece) => piece.length)).toEqual(heard.pieces.slice(0, -1).map(() => 32_000))
  expect(heard.pieces.every((piece) => piece.length % 2 === 0 && piece.length <= 32_000)).toBe(true)
  expect(await page.evaluate(() => (window as unknown as { asked: MediaStreamConstraints[] }).asked)).toEqual([
    { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } },
  ])
})

/** Another tab covers the page: a load that takes nothing of his comes then. */
const covers = (page: Page) => page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
  document.dispatchEvent(new Event('visibilitychange'))
})

/** The server has other files: a line offers them, and no load comes by itself, nor by the first press on the line. */
async function holds(page: Page) {
  await page.evaluate(async (file) => (await import(file)).fresh()(), '/fresh.js')
  const line = page.locator('.newer')
  await expect(line).toContainText('A newer page is here.')
  await covers(page)
  await line.getByRole('button', { name: 'Load it' }).click()
  await expect(line).toContainText('is not sent yet')
  await expect(page.locator('html[data-old]')).toHaveCount(1)
}

/** Nothing is lost by a load any more. */
async function loads(page: Page) {
  await expect(page.locator('html[data-old]')).toHaveCount(1)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await covers(page).catch(() => {})
  await expect(page.locator('html[data-old]')).toHaveCount(0, { timeout: 15_000 })
}

// Break: leave `keeps` out of speak.js, and the page loads anew in the middle of a recording.
// Break: focus the field whatever has the focus.
test('the words leave the keyboard where he writes by the time they come', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  const field = page.getByRole('textbox')
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('input'), { type: 'search' })))
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  // Within the page, so that the words can't come between the press and the other field.
  await page.getByRole('button', { name: 'Stop and write' }).evaluate((stop) => {
    if (stop instanceof HTMLElement) stop.click()
    document.querySelector('input')?.focus()
  })
  await expect(field).toHaveValue('Merge it.')
  await expect(page.getByRole('searchbox')).toBeFocused()
})

test('a recording holds the new page back until its text came', async ({ page }) => {
  await page.clock.install()
  await speaking(page, { text: 'Merge it.' })
  await page.evaluate(() => { document.documentElement.dataset.old = 'yes' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(page.getByRole('button', { name: 'Stop and write' })).toBeVisible()
  await holds(page)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await loads(page)
})

test('no speech heard says so and leaves the field as it was', async ({ page }) => {
  await speaking(page, { text: '' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.locator('.told')).toHaveText('No speech was heard.')
  await expect(page.getByRole('textbox')).toHaveValue('')
})

test('a refused recording asks for its text once more, then drops it at the server and keeps the sound', async ({ page }) => {
  const heard = await speaking(page, { refused: 'The program did not answer.' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.locator('.told')).toHaveText(`${AGAIN} Drop it`)
  await expect.poll(() => heard.stopped).toBe(1)
  expect(heard.ended).toBe(2)
  await expect(page.getByRole('button', { name: 'Send again' })).toBeEnabled()
})

// Breaks: leave the catch out of `record`, or forget the sound of a recording whose text did not come.
test('a line that breaks as the recording ends keeps the sound, and the next press sends it again', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  await page.route(`${SITE}/speech/r1/end`, (route) => route.abort('internetdisconnected'))
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.locator('.told')).toHaveText(`${AGAIN} Drop it`)
  await expect.poll(() => heard.stopped).toBe(1)
  const first = heard.pieces.length
  await page.unroute(`${SITE}/speech/r1/end`)
  await page.getByRole('button', { name: 'Send again' }).click()
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
  await expect(page.getByRole('button', { name: 'Speak' })).toBeEnabled()
  expect(heard.started).toBe(2)
  expect(Buffer.concat(heard.pieces.slice(first))).toEqual(Buffer.concat(heard.pieces.slice(0, first)))
})

// Break: send `stop` at once where a piece fails, and what the server holds is lost.
test('a piece the server refuses ends the recording and asks for its text before anything is dropped', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  await page.route(`${SITE}/speech/r1`, (route) => route.fulfill({ status: 502 }))
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.', { timeout: 15_000 })
  expect(heard).toMatchObject({ ended: 1, stopped: 0 })
})

// Break: leave the watch on the button out, and a card closed while he talks records on.
test('a button gone from its card ends its recording, and the text goes into the field', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.evaluate(() => void ((document.querySelector('button.speak') as HTMLElement).hidden = true))
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
  expect(heard).toMatchObject({ ended: 1, stopped: 0 })
})

// Break: end a recording once its button leaves the window, and he loses what he says while he reads above.
test('a button scrolled out of the window records on', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  const before = heard.pieces.length
  await page.evaluate(() => void ((document.querySelector('button.speak') as HTMLElement).style.transform = 'translateY(-10000px)'))
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(before + 1)
  expect(heard).toMatchObject({ ended: 0, stopped: 0 })
  await page.evaluate(() => void ((document.querySelector('button.speak') as HTMLElement).style.transform = ''))
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
})

// Breaks: leave the kept sound out of `keeps`, or let "Drop it" keep it.
test('sound kept to send again holds the new page back until it is dropped', async ({ page }) => {
  await page.clock.install()
  const heard = await speaking(page, { refused: 'The program did not answer.' })
  await page.evaluate(() => { document.documentElement.dataset.old = 'yes' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.locator('.told')).toHaveText(`${AGAIN} Drop it`)
  await holds(page)
  await page.getByRole('button', { name: 'Drop it' }).click()
  await expect(page.getByRole('button', { name: 'Speak' })).toBeEnabled()
  await expect(page.locator('.told')).toHaveText('')
  await loads(page)
})

// Breaks: forget the sound once a shorter text came, or join the whole text to the part of it.
for (const changed of [false, true]) test(`a piece lost on the way keeps the whole sound, and its text ${changed ? 'joins a part he changed' : 'takes the place of the part'}`, async ({ page }) => {
  const heard = await speaking(page, { text: 'the first half' })
  const field = page.getByRole('textbox')
  await field.fill('Please:')
  let sent = 0
  await page.route(`${SITE}/speech/r1`, (route) => (++sent === 2 ? route.abort('internetdisconnected') : route.fulfill({ status: 204 })))
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(field).toHaveValue('Please: the first half', { timeout: 15_000 })
  await expect(page.locator('.told')).toHaveText(`${CUT} Drop it`)
  expect(heard).toMatchObject({ ended: 1, stopped: 0 })
  await field.fill(changed ? 'Please: the first third.' : 'Please: the first half. Thanks')
  await page.unroute(`${SITE}/speech/r1`)
  await page.route(`${SITE}/speech/r1/end`, (route) => route.fulfill({ json: { text: 'the first half and the second' } }))
  await page.getByRole('button', { name: 'Send again' }).click()
  await expect(field).toHaveValue(changed ? 'Please: the first third. the first half and the second' : 'Please: the first half and the second. Thanks')
  await expect(page.locator('.told')).toHaveText('')
  await expect(page.getByRole('button', { name: 'Speak' })).toBeEnabled()
  // The lost piece went the second time: more than the one second that arrived first.
  expect(heard.started).toBe(2)
  expect(heard.pieces.length).toBeGreaterThan(1)
})

// Break: remember the part past "Drop it", and what is said next writes over it.
test('a recording after a dropped sound joins the short text', async ({ page }) => {
  const heard = await speaking(page, { text: 'the first half' })
  const field = page.getByRole('textbox')
  await page.route(`${SITE}/speech/r1`, (route) => route.abort('internetdisconnected'))
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(page.locator('.told')).toHaveText(`${CUT} Drop it`, { timeout: 15_000 })
  await page.getByRole('button', { name: 'Drop it' }).click()
  await page.unroute(`${SITE}/speech/r1`)
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(field).toHaveValue('the first half the first half')
})

// Break: let each field keep its sound whatever the others hold, and the page's memory grows with each closed card.
test('the kept sounds of all fields together stay within one recording, the oldest going first', async ({ page }) => {
  const heard = await speaking(page, { refused: 'The program did not answer.' })
  await page.evaluate(async (file) => {
    const { speak } = await import(file)
    for (const id of ['second', 'third']) {
      const place = document.body.appendChild(document.createElement('div'))
      place.id = id
      const told = document.createElement('p')
      place.append(speak(document.createElement('textarea'), told), told)
    }
  }, '/say/speak.js')
  const says = async (place: Locator, megabytes: number) => {
    // A piece of this size in place of a second's stands for minutes of sound.
    await page.evaluate((size) => {
      const real = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage')
      Object.assign(window, { real })
      Object.defineProperty(MessagePort.prototype, 'onmessage', {
        configurable: true,
        set(told: (event: { data: unknown }) => void) {
          let first = true
          real?.set?.call(this, ({ data }: MessageEvent) => {
            // The first piece of sound, past the message that sound came.
            const big = first && data instanceof ArrayBuffer
            if (big) first = false
            told({ data: big ? new ArrayBuffer(size) : data })
          })
        },
      })
    }, megabytes * 1_000_000)
    const before = heard.pieces.length
    await place.getByRole('button', { name: 'Speak' }).click()
    await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(before)
    await place.getByRole('button', { name: 'Stop and write' }).click()
    await expect(place.getByRole('button', { name: 'Send again' })).toBeEnabled()
    await page.evaluate(() => Object.defineProperty(MessagePort.prototype, 'onmessage', Reflect.get(window, 'real')))
  }
  const [second, third] = [page.locator('#second'), page.locator('#third')]
  await says(second, 10)
  await says(third, 8)
  await expect(second.getByRole('button', { name: 'Send again' })).toBeEnabled()
  await third.getByRole('button', { name: 'Drop it' }).click()
  await says(third, 12)
  await expect(second.getByRole('button', { name: 'Speak' })).toBeEnabled()
  await expect(second.locator('p')).toHaveText('The sound of an earlier recording made room for a newer one.')
})

// Breaks: wait on the browser's question without a word; let the second press wait for it too; or leave on a microphone
// given after that press.
test('while the browser asks for the microphone the page says so, and the next press ends the wait', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  await page.evaluate(() => {
    const given: { to: (stream: MediaStream) => void } = { to: () => {} }
    Object.assign(window, { given })
    MediaDevices.prototype.getUserMedia = () => new Promise((to) => (given.to = to))
    Object.defineProperty(navigator, 'permissions', { value: { query: async () => ({ state: 'prompt' }) } })
  })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(page.locator('.told')).toHaveText(ASKS)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.getByRole('button', { name: 'Speak' })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.told')).toHaveText('')
  await expect.poll(() => heard.stopped).toBe(1)
  const late = await page.evaluate(async () => {
    const stream = new AudioContext().createMediaStreamDestination().stream
    ;(Reflect.get(window, 'given') as { to: (stream: MediaStream) => void }).to(stream)
    await new Promise((later) => setTimeout(later, 100))
    return stream.getTracks().map((track) => track.readyState)
  })
  expect(late).toEqual(['ended'])
  expect(heard).toMatchObject({ ended: 0, pieces: [] })
})

// Break: turn off the microphone the browser gives before the press, and the pieces are silence.
test('the microphone the browser gives stays on while it records, and its sound is sent', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(1)
  const tracks = await page.evaluate(() =>
    (Reflect.get(window, 'streams') as MediaStream[]).flatMap((stream) => stream.getTracks().map((track) => track.readyState)),
  )
  expect(tracks).toEqual(['live'])
  expect(heard.pieces.slice(0, -1).every((piece) => piece.some((byte) => byte !== 0))).toBe(true)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
})

// Break: tell of the browser's question whatever came first, and a recording already ended says it waits.
test('a question the browser tells of after the press that ended the wait goes unsaid', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  await page.evaluate(() => {
    const state: { tell: () => void } = { tell: () => {} }
    Object.assign(window, { state })
    MediaDevices.prototype.getUserMedia = () => new Promise(() => {})
    const told = new Promise<{ state: string }>((tell) => (state.tell = () => tell({ state: 'prompt' })))
    Object.defineProperty(navigator, 'permissions', { value: { query: () => told } })
  })
  await page.getByRole('button', { name: 'Speak' }).click()
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.getByRole('button', { name: 'Speak' })).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => heard.stopped).toBe(1)
  await page.evaluate(() => (Reflect.get(window, 'state') as { tell: () => void }).tell())
  await page.evaluate(() => new Promise((later) => setTimeout(later, 100)))
  await expect(page.locator('.told')).toHaveText('')
})

// Break: stop the microphone only once the text came, and it stays on while the server writes.
test('the microphone is off while the server writes', async ({ page }) => {
  const heard = await speaking(page, { text: 'Merge it.' })
  let go = () => {}
  const held = new Promise<void>((done) => (go = done))
  await page.route(`${SITE}/speech/r1/end`, async (route) => {
    await held
    await route.fulfill({ json: { text: 'Merge it.' } })
  })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.getByRole('button', { name: 'Writing\u2026' })).toBeDisabled()
  await expect(page.locator('.speak-time')).toHaveText('Writing\u2026')
  const tracks = () =>
    page.evaluate(() => (Reflect.get(window, 'streams') as MediaStream[]).flatMap((stream) => stream.getTracks().map((track) => track.readyState)))
  await expect.poll(tracks).toEqual(['ended'])
  go()
  await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
})

// Break: let the kept sound outlive its "Drop it", and a field cleared by a send still offers to send it again.
test('a field cleared takes the kept sound with its offer to send it again', async ({ page }) => {
  const heard = await speaking(page, { refused: 'The program did not answer.' })
  await page.evaluate(async (file) => {
    const { field } = await import(file)
    const own = field('Write here')
    document.body.replaceChildren(own.place, own.tools)
    Object.assign(window, { own })
  }, '/say/field.js')
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop and write' }).click()
  await expect(page.getByRole('button', { name: 'Send again' })).toBeEnabled()
  await page.evaluate(() => Reflect.get(window, 'own').clear())
  await expect(page.getByRole('button', { name: 'Speak' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Drop it' })).toHaveCount(0)
})

/** The page in place of its question's card, which holds a field that counts while `window.gone` is unset. */
const carded = (page: Page) =>
  page.evaluate(async (file) => {
    const { field } = await import(file)
    const own = field('Write here', () => !Reflect.has(window, 'gone'))
    const card = document.body.appendChild(document.createElement('div'))
    card.append(own.place, own.tools)
    Object.assign(window, { card })
  }, '/say/field.js')

/** Closes the card: its field stays a draft beside the page. */
const closes = (page: Page) => page.evaluate(() => Reflect.get(window, 'card').remove())

/** Asks for the new page and lets three rests pass; whether the old one still stands. */
async function stands(page: Page) {
  await page.evaluate(async (file) => (await import(file)).fresh()(), '/fresh.js')
  for (let time = 0; time < 3; time++) {
    await page.clock.fastForward(21_000)
    await page.waitForTimeout(300)
  }
  return (await page.locator('html[data-old]').count()) === 1
}

// Break: ask in `keeps` whether the button stands in the page, and a closed card lets the new page drop what the
// server writes, or the kept sound.
for (const kept of [false, true]) {
  test(`a closed card holds the new page back while ${kept ? 'its sound is kept' : 'the server writes'}`, async ({ page }) => {
    await page.clock.install()
    const heard = await speaking(page, kept ? { refused: 'The program did not answer.' } : { text: 'Merge it.' })
    const held = Promise.withResolvers<void>()
    if (!kept) await page.route(`${SITE}/speech/r1/end`, async (route) => {
      await held.promise
      await route.fulfill({ json: { text: 'Merge it.' } }).catch(() => {})
    })
    await carded(page)
    await page.evaluate(() => { document.documentElement.dataset.old = 'yes' })
    await page.getByRole('button', { name: 'Speak' }).last().click()
    await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Stop and write' }).last().click()
    await expect(page.getByRole('button', { name: kept ? 'Send again' : 'Writing\u2026' }).last()).toBeAttached()
    await closes(page)
    expect(await stands(page)).toBe(true)
    held.resolve()
  })
}

// Break: ask the kept sound alone in `keeps`, and a question that is gone holds the new page back for good.
test('sound kept for a question that is gone holds no new page back', async ({ page }) => {
  await page.clock.install()
  const heard = await speaking(page, { refused: 'The program did not answer.' })
  await carded(page)
  await page.evaluate(() => { document.documentElement.dataset.old = 'yes' })
  await page.getByRole('button', { name: 'Speak' }).last().click()
  await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop and write' }).last().click()
  await expect(page.getByRole('button', { name: 'Send again' }).last()).toBeEnabled()
  await closes(page)
  await page.evaluate(() => Object.assign(window, { gone: true }))
  await expect(async () => {
    await page.clock.fastForward(21_000)
    await page.evaluate(async (file) => (await import(file)).fresh()(), '/fresh.js')
    await expect(page.locator('html[data-old]')).toHaveCount(0, { timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
})

test('a server that will not listen ends the recording at once', async ({ page }) => {
  const heard = await speaking(page, { text: 'unused' }, { refused: 'Another recording is on its way.' })
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(page.locator('.told')).toHaveText('The text did not come: Another recording is on its way.')
  await expect(page.getByRole('button', { name: 'Speak' })).toHaveAttribute('aria-pressed', 'false')
  expect(heard).toMatchObject({ started: 1, ended: 0 })
})

inCompany('the field of a form holds the microphone beside its files', async ({ company, page }) => {
  await company.open('/#waits/1')
  await page.locator('#waits details[open]').getByRole('button', { name: 'Another answer' }).click()
  const tools = page.locator('dialog.say .tools button')
  await expect(tools).toHaveCount(2)
  expect(await tools.evaluateAll((buttons) => buttons.map((button) => button.ariaLabel))).toEqual(['Add files', 'Speak'])
})

// Break: leave `writesSpeech` out of field.js, and the microphone asks for a sound that nobody writes down.
inCompany('where the server has no speech program no microphone stands in the field', async ({ company, page }) => {
  company.speech = 'none'
  await company.open('/#waits/1')
  await page.locator('#waits details[open]').getByRole('button', { name: 'Another answer' }).click()
  const tools = page.locator('dialog.say .tools button')
  await expect(tools).toHaveCount(1)
  await expect(tools).toHaveAccessibleName('Add files')
})

// Breaks: put each text of a try that lost a piece, and the shorter takes the longer one's place; or take each as the part.
for (const second of ['the first', '']) test(`a second try that hears ${second ? 'less' : 'nothing'} leaves what stood, and the third brings all`, async ({ page }) => {
  const heard = await speaking(page, { text: 'the first half' })
  const field = page.getByRole('textbox')
  let sent = 0
  await page.route(`${SITE}/speech/r1`, (route) => (++sent === 2 ? route.abort('internetdisconnected') : route.fulfill({ status: 204 })))
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(field).toHaveValue('the first half', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Send again' })).toBeEnabled()
  // The second try loses its first piece.
  await page.unroute(`${SITE}/speech/r1`)
  await page.route(`${SITE}/speech/r1`, (route) => route.abort('internetdisconnected'))
  await page.route(`${SITE}/speech/r1/end`, (route) => route.fulfill({ json: { text: second } }))
  await page.getByRole('button', { name: 'Send again' }).click()
  await expect(page.locator('.told')).toHaveText(`${CUT} Drop it`)
  await expect(page.getByRole('button', { name: 'Send again' })).toBeEnabled()
  await expect(field).toHaveValue('the first half')
  // The third brings all of it.
  await page.unroute(`${SITE}/speech/r1`)
  await page.route(`${SITE}/speech/r1`, (route) => route.fulfill({ status: 204 }))
  await page.route(`${SITE}/speech/r1/end`, (route) => route.fulfill({ json: { text: 'the first half and the second' } }))
  await page.getByRole('button', { name: 'Send again' }).click()
  await expect(page.getByRole('button', { name: 'Speak' })).toBeEnabled()
  await expect(field).toHaveValue('the first half and the second')
  expect(heard.stopped).toBe(0)
})

/** What a phone shows: the size and touch of an iPhone, in the browser of its project. */
const { viewport, deviceScaleFactor, hasTouch } = devices['iPhone 13']
test.describe('on a phone', () => {
  test.use({ viewport, deviceScaleFactor, hasTouch })

  /** A script of the test's own, run before the page's fake microphone, that sets what the microphone does. */
  const before = (page: Page, set: Record<string, unknown>) => page.addInitScript((set) => Object.assign(window, set), set)
  const button = (page: Page) => page.locator('button.speak')

  // Break: let speak.js show that it hears at the tap, as `hears(true)` right after `shows('Stop and write')`.
  test('the sign that it listens comes with the first sound, not with the tap', async ({ page }) => {
    await before(page, { silent: true })
    const heard = await speaking(page, { text: 'Merge it.' })
    await page.getByRole('button', { name: 'Speak' }).tap()
    // A second of silence went to the server: the microphone runs, and gives no sound yet.
    await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
    await expect(button(page)).not.toHaveClass(/hears/)
    await expect(page.locator('.speak-time')).toHaveText('')
    await page.evaluate(() => (Reflect.get(window, 'speakUp') as () => void)())
    await expect(button(page)).toHaveClass(/hears/)
    await expect(button(page).locator('path')).toHaveAttribute('d', /^M8 7h8/)
    await expect(page.getByRole('button', { name: 'Stop and write' })).toHaveAttribute('aria-pressed', 'true')
  })

  /** Keeps the sound thread's listener as `port`, so a test can tell it what the thread did not say yet. */
  const listened = (page: Page) =>
    page.addInitScript(() => {
      const real = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage')
      Object.defineProperty(MessagePort.prototype, 'onmessage', {
        configurable: true,
        get() {
          return real?.get?.call(this)
        },
        set(told: (event: { data: unknown }) => void) {
          Object.assign(window, { port: told })
          real?.set?.call(this, told)
        },
      })
    })

  // Break: take `button.disabled ||` out of the 'sounds' line of speak.js.
  test('a first sound told after the second press leaves it writing', async ({ page }) => {
    await before(page, { silent: true })
    await listened(page)
    const heard = await speaking(page, { text: 'Merge it.' })
    let go = () => {}
    const held = new Promise<void>((done) => (go = done))
    await page.route(`${SITE}/speech/r1/end`, async (route) => {
      await held
      await route.fulfill({ json: { text: 'Merge it.' } })
    })
    await page.getByRole('button', { name: 'Speak' }).tap()
    await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Stop and write' }).tap()
    await expect(page.getByRole('button', { name: 'Writing\u2026' })).toBeDisabled()
    await page.evaluate(() => (Reflect.get(window, 'port') as (event: { data: unknown }) => void)({ data: 'sounds' }))
    await expect(button(page)).not.toHaveClass(/hears/)
    await expect(page.locator('.speak-time')).toHaveText('Writing\u2026')
    go()
    await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
  })

  // Break: let the first sound start the seconds at 0:00, `hears(true)` without the bytes.
  test('the seconds start at what was recorded before the first sound', async ({ page }) => {
    await before(page, { silent: true })
    const heard = await speaking(page, { text: 'Merge it.' })
    await page.getByRole('button', { name: 'Speak' }).tap()
    // Two seconds of silence reached the server.
    await expect.poll(() => heard.pieces.length, { timeout: 15_000 }).toBeGreaterThan(1)
    // What the seconds say from the moment the button glows, before a later piece can mend them.
    const said = await page.evaluate(() => new Promise<string>((done) => {
      const sign = document.querySelector('button.speak')!
      new MutationObserver((_, watch) => {
        if (!sign.classList.contains('hears')) return
        watch.disconnect()
        done(sign.querySelector('.speak-time')!.textContent!)
      }).observe(sign, { attributes: true, attributeFilter: ['class'] })
      ;(Reflect.get(window, 'speakUp') as () => void)()
    }))
    expect(said).toMatch(/^0:0[2-9]$/)
  })

  // Break: write the seconds with `time.textContent =` in `clock` and take `pointer-events: none` off them.
  test('a press held on the seconds while they change still ends the recording', async ({ page }) => {
    await speaking(page, { text: 'Merge it.' })
    await page.addStyleTag({ url: '/say/field.css' })
    await page.getByRole('button', { name: 'Speak' }).tap()
    await expect(page.locator('.speak-time')).toHaveText('0:00')
    const { x, y, width, height } = (await page.locator('.speak-time').boundingBox())!
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await expect(page.locator('.speak-time')).toHaveText('0:01', { timeout: 15_000 })
    await page.mouse.up()
    await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
  })

  // Break: let speak.js leave the seconds at 0:00, `clock(0)` alone.
  test('while it listens the seconds run beside the stop', async ({ page }) => {
    await speaking(page, { text: 'Merge it.' })
    await page.getByRole('button', { name: 'Speak' }).tap()
    await expect(page.locator('.speak-time')).toHaveText('0:00')
    await expect(page.locator('.speak-time')).toHaveText('0:01', { timeout: 15_000 })
    await page.getByRole('button', { name: 'Stop and write' }).tap()
    await expect(page.getByRole('textbox')).toHaveValue('Merge it.')
    await expect(page.locator('.speak-time')).toHaveText('')
    await expect(button(page)).not.toHaveClass(/hears/)
  })

  // Break: leave the NotFoundError line out of speak.js.
  test('a device without a microphone says so', async ({ page }) => {
    await before(page, { fails: 'NotFoundError' })
    await speaking(page, { text: 'Merge it.' })
    await page.getByRole('button', { name: 'Speak' }).tap()
    await expect(page.locator('.told')).toHaveText('This device has no microphone.')
    await expect(page.getByRole('button', { name: 'Speak' })).toBeEnabled()
  })

  // Break: leave the NotReadableError line out of speak.js.
  test('a microphone that another program holds says so', async ({ page }) => {
    await before(page, { fails: 'NotReadableError' })
    await speaking(page, { text: 'Merge it.' })
    await page.getByRole('button', { name: 'Speak' }).tap()
    await expect(page.locator('.told')).toHaveText('Another program holds the microphone.')
  })

  // Break: take `animation: none !important` out of look.css's reduced motion.
  test('the glow of a button that listens stands still where movement is off, in a colour that is not red', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await speaking(page, { text: 'Merge it.' })
    await page.addStyleTag({ url: '/look.css' })
    await page.addStyleTag({ url: '/say/field.css' })
    await page.getByRole('button', { name: 'Speak' }).tap()
    await expect(button(page)).toHaveClass(/hears/)
    const style = await button(page).evaluate((one) => {
      const { animationName, color } = getComputedStyle(one)
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'var(--work)'
      const work = getComputedStyle(probe).color
      probe.style.color = 'var(--you)'
      const you = getComputedStyle(probe).color
      return { animationName, color, work, you }
    })
    expect(style.animationName).toBe('none')
    expect(style.color).toBe(style.work)
    expect(style.color).not.toBe(style.you)
  })
})
