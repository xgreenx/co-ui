// Opens the page without a server: the browser gets each file and each answer from here.

import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { test as base, type Page } from '@playwright/test'
import type { AskedWord, AtDoor, Changes, DockerAsked, Freeing, Measuring, PressedList, Refused, SaidWord, Sent, SignInStart, Stand, Stored, StreamTopic, Stumbles, Switched, Table, Talk, TopicChange } from '../page/answers.js'
import list from '../page/page.json' with { type: 'json' }
import { keyOf } from '../page/stream.js'
import { sent } from '../size.js'
import { type Answers, marks, said, sample, table, told } from './answers.js'

const TYPES: Record<string, string> = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' }

/** What a press is answered. */
type Answer = Stand | PressedList | Freeing | Measuring | DockerAsked | Switched | Refused | AskedWord | SaidWord | 'unfit' | undefined

/** The topics that a test speaks of as reads, each by the answer that it gives them. */
const READS = { switches: 'switches', notes: 'notes', gripes: 'gripes', wishes: 'wishes', roles: 'roles', messages: 'traffic', day: 'page.day' } as const

/** Whether the table's own page asks, which reads the mail beside it. */
const tableAlone = (topics: StreamTopic[]) => topics.includes('table') && !topics.includes('staff')

export class Company {
  answers: Partial<Answers> = sample()
  /** The table that `page.stream` tells; without one it has no answer. */
  table: Table | undefined = table()
  /** Each entry of each topic by its key, none once it went, and the change that it came or went with. */
  private told = new Map<string, Map<string, { entry?: TopicChange['set'][number]; change: number }>>()
  /** How many changes there were. */
  private change = 0
  /** What co last said of each topic: it stays while the topic can't be read. */
  private said = new Map<StreamTopic, TopicChange['set']>()
  /** The keys that each answer of `page.stream` set. */
  streamed: string[][] = []
  marks = { ...marks }
  /** The sum of the server's files. */
  sum = 'a'.repeat(64)
  /** The bytes that `co` would send for the page's own files that the browser asked for. */
  bytes = 0
  /** The files of the page that do not come, and whether the browser hears that. */
  missing: { files: string[]; told: boolean } | null = null
  /** What the browser gets in place of a style. */
  styled = (css: string) => css
  /** A route here answers only once its promise has resolved. */
  held: Partial<Record<keyof Answers, Promise<void>>> = {}
  /** The part of a talk that an ask gets, null for none; nothing where `answers` has the talk. */
  part: (asked: URLSearchParams) => Talk | null | undefined | Promise<Talk | null> = () => undefined
  /** The query of the last ask for each route. */
  queries: Record<string, string> = {}
  /** What the page sent. */
  sent: Sent[] = []
  /** How far the page said that he has seen each talk, in the order it said so. */
  seen: Extract<Sent, { send: 'seen' }>[] = []
  /** Hears of it; nobody does where this is false. */
  hears = true
  /** What came with each press as the word of the passkey. */
  signed: unknown[] = []
  /** The lists of faults the page told of, as they came. */
  stumbles: Stumbles[] = []
  /** The status that answers a list of faults. */
  stumbled = 204
  /** What the page asked for before a press. */
  challenged: Sent[] = []
  /** What the passkey signs for a press; null at home, none where nobody answers, `unfit` where the server can't read it. */
  challenge: (sent: Sent) => string | null | undefined = () => null
  /** Answers a press; none where nobody does, `unfit` where the server can't read it. */
  press: (sent: Sent) => Answer | Promise<Answer> = () => undefined
  /** The files the server keeps, by their sums: here `s1` for the first. */
  files = new Map<string, Buffer>()
  /** Answers a file on its way with its kind, or with the status of a refusal. */
  file: (body: Buffer) => Stored['kind'] | number | Promise<Stored['kind'] | number> = () => 'png'
  /** Whether this browser is signed in: the server shows any other the door, and answers it nothing. */
  inside = true
  /** The pass a press has to bring; what the browser holds is set as it signs in. */
  pass = 'b'.repeat(64)
  /** Answers a step at the door, with what it brings. */
  door: (step: string, body: unknown) => AtDoor | SignInStart | undefined = () => undefined
  /** What the server says of its speech program; nothing where it has one. */
  speech: 'none' | undefined
  private asked: string[] = []
  private moved = Promise.withResolvers<void>()

  /** `deep`: whether the browser draws in 3D, so that the space opens. */
  constructor(readonly page: Page, private readonly deep: boolean) {}

  /** What goes with each answer. */
  private headers() {
    return { 'page-sum': this.sum, ...(this.speech && { speech: this.speech }) }
  }

  /** Unfolds the buttons that a phone's head folds away. */
  async unfold() {
    const first = this.page.locator('#say button').first()
    await first.waitFor({ state: 'attached' })
    if (!(await first.isVisible())) await this.page.locator('#more').click()
  }

  /** Holds the button that stops all work for as long as it takes. */
  async stop() {
    await this.unfold()
    await this.page.getByRole('button', { name: 'Stop all work' }).hover()
    await this.page.mouse.down()
    await this.page.locator('dialog.say').waitFor()
    await this.page.mouse.up()
  }

  /** Opens a view by its tab, or under "More" where it is not in the menu. */
  async see(name: string) {
    // The disk's name goes on with the room left.
    const link = { name: new RegExp(`^${name}(,|$)`) }
    const tab = this.page.locator('.switch').getByRole('link', link)
    if (await tab.isVisible()) return tab.click()
    await this.page.locator('#more').click()
    await this.page.locator('#views').getByRole('link', link).click()
  }

  async open(path = '/') {
    // WebKit asks for a picture made in the page here too.
    await this.page.route(({ protocol }) => protocol !== 'blob:', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== 'http://page.test') return route.abort()
      if (url.pathname.startsWith('/answers/')) {
        const name = url.pathname.slice('/answers/'.length)
        this.asked.push(name)
        // What is the owner's alone is asked for by itself.
        this.queries[url.searchParams.get('topics')?.startsWith('waits') ? 'waits' : name] = url.search
        if (!this.inside) return route.fulfill({ status: 403 })
        if (name === 'page.follow') {
          // The server answers at once when the caller holds other marks, else when one moves.
          const held = Object.entries(this.marks).every(([mark, at]) => url.searchParams.get(mark) === `${at}`)
          if (held) await this.moved.promise
          return route.fulfill({ json: this.marks, headers: this.headers() }).catch(() => {})
        }
        if (name === 'page.stream') {
          // Without the word co answers in a form that this page does not read.
          if (!url.searchParams.has('by_topic')) return route.fulfill({ status: 503 })
          const anew = url.searchParams.has('anew')
          const topics = url.searchParams.get('topics')!.split(',') as StreamTopic[]
          let changes = this.changes(url.searchParams) ?? (anew ? this.nothing(topics) : undefined)
          if (!changes) {
            await this.moved.promise
            changes = this.changes(url.searchParams) ?? this.nothing(topics)
          }
          if (changes.held.topics.includes('staff')) {
            await this.held.tasks
            await this.held.members
          }
          // A test speaks of each by the route that has it whole.
          if (changes.held.topics.includes('waits')) {
            if (changes.topics.waits || anew) this.asked.push('waits')
            await this.held.waits
          }
          for (const [topic, answer] of Object.entries(READS) as [keyof typeof READS, keyof Answers][])
            if (changes.topics[topic]) {
              this.asked.push(topic)
              await this.held[answer]
            }
          if (changes.held.topics.includes('disk')) await this.held['disk.look']
          const answer = this.table || !tableAlone(changes.held.topics) ? { json: changes, headers: this.headers() } : { status: 503 }
          return route.fulfill(answer).catch(() => {})
        }
        const part = name === 'page.talk' ? await this.part(url.searchParams) : undefined
        const json = part === undefined ? structuredClone(this.answers[name as keyof Answers]) : part
        await this.held[name as keyof Answers]
        return (json ? route.fulfill({ json, headers: this.headers() }) : route.fulfill({ status: 503 })).catch(() => {})
      }
      if (url.pathname === '/press') {
        if (route.request().headers()['press-pass'] !== this.pass) return route.fulfill({ status: 403 })
        const sent: Sent = route.request().postDataJSON()
        if (sent.send === 'seen') {
          this.seen.push(sent)
          return (this.hears ? route.fulfill({ json: { seen: sent.task } }) : route.fulfill({ status: 403 })).catch(() => {})
        }
        this.sent.push(sent)
        const signed = route.request().headers()['press-signed']
        this.signed.push(signed && JSON.parse(Buffer.from(signed, 'base64url').toString()))
        const json = await this.press(sent)
        if (json === 'unfit') return route.fulfill({ status: 400 }).catch(() => {})
        return (json ? route.fulfill({ json }) : route.fulfill({ status: 503 })).catch(() => {})
      }
      if (url.pathname === '/stumble') {
        this.stumbles.push(route.request().postDataJSON())
        return route.fulfill({ status: this.stumbled }).catch(() => {})
      }
      if (url.pathname === '/files') {
        if (route.request().headers()['press-pass'] !== this.pass) return route.fulfill({ status: 403 })
        const body = route.request().postDataBuffer() ?? Buffer.of()
        const kind = await this.file(body)
        if (typeof kind === 'number') return route.fulfill({ status: kind })
        const sum = `s${this.files.size + 1}`
        this.files.set(sum, body)
        return route.fulfill({ json: { sum, kind, size: body.length } satisfies Stored }).catch(() => {})
      }
      if (url.pathname.startsWith('/files/')) {
        const body = this.files.get(url.pathname.slice('/files/'.length))
        return route.fulfill(body ? { body, contentType: 'image/png' } : { status: 404 })
      }
      if (url.pathname === '/press/challenge') {
        const sent: Sent = route.request().postDataJSON()
        this.challenged.push(sent)
        const json = this.challenge(sent)
        if (json === 'unfit') return route.fulfill({ status: 400 })
        return json === undefined ? route.fulfill({ status: 503 }) : route.fulfill({ json })
      }
      if (url.pathname.startsWith('/door/') && route.request().method() === 'POST') {
        const json = this.door(url.pathname.slice('/door/'.length), route.request().postDataJSON())
        return json ? route.fulfill({ json }) : route.fulfill({ status: 502 })
      }
      const asked = url.pathname.slice(1)
      if (this.missing?.files.includes(asked)) return this.missing.told ? route.abort() : undefined
      const seen = this.inside || list.open.includes(asked)
      const file = asked.startsWith('door/') || !seen ? list.stranger : asked || list.owner
      const read = await readFile(new URL(`../page/${file}`, import.meta.url))
      const body = extname(file) === '.css' ? Buffer.from(this.styled(read.toString())) : read
      const bytes = await sent(file, body)
      this.bytes += bytes
      return route.fulfill({ body, contentType: TYPES[extname(file)] })
    })
    if (!this.deep) await this.page.addInitScript(noDepth)
    if (this.inside) await this.page.addInitScript((pass) => localStorage.setItem('press', pass), this.pass)
    // Safari's page is not loaded while a script it asked for is on its way.
    await this.page.goto(`http://page.test${path}`, { waitUntil: this.missing ? 'commit' : 'load' })
    // An open item moves its buttons while the page still loads.
    if (/#waits\/\d/.test(path) && this.answers.waits?.items.length) {
      await this.page.locator('#waits details[open] .button').first().waitFor({ timeout: 3_000 }).catch(() => {})
      await rest(this.page)
    }
  }

  /** What co says of `topic` now; `alone` for the table's own page, which asks for nothing else. */
  private entries(topic: keyof typeof said, alone: boolean): TopicChange['set'] {
    if (alone && topic === 'table') return this.table ? told(this.table) : []
    const now = said[topic](this.answers)
    if (!now) return [...(this.said.get(topic) ?? []), { unread: topic }]
    this.said.set(topic, structuredClone(now))
    return now
  }

  /** What the page that asked with `known` lacks of its topics; none where it lacks nothing. */
  changes(known: URLSearchParams): Changes | undefined {
    const topics = known.get('topics')!.split(',') as StreamTopic[]
    const alone = tableAlone(topics)
    const same = known.get('started') === this.marks.started
    const [held, before] = [known.get('of')?.split(',') ?? [], Number(known.get('change'))]
    const next = this.change + 1
    const lacks: Changes['topics'] = {}
    for (const topic of topics) {
      const all = new Map(this.entries(topic, alone).map((entry) => [JSON.stringify(keyOf(entry)), entry]))
      const name = alone && topic === 'table' ? 'alone' : topic
      const told = this.told.get(name) ?? new Map<string, { entry?: TopicChange['set'][number]; change: number }>()
      this.told.set(name, told)
      for (const key of new Set([...told.keys(), ...all.keys()]))
        if (JSON.stringify(told.get(key)?.entry) !== JSON.stringify(all.get(key))) {
          told.set(key, { entry: structuredClone(all.get(key)), change: next })
          this.change = next
        }
      const whole = !same || !held.includes(topic)
      const changed = [...told].filter(([, { change }]) => whole || change > before)
      const set = changed.flatMap(([, { entry }]) => entry ?? [])
      const gone = whole ? [] : changed.filter(([, { entry }]) => !entry).map(([key]) => JSON.parse(key) as TopicChange['gone'][number])
      if (whole || set.length || gone.length) lacks[topic] = { whole, set, gone }
    }
    const all = Object.values(lacks)
    if (!all.length && (this.table || !alone)) return
    this.streamed.push(all.flatMap(({ set }) => set.map((entry) => JSON.stringify(keyOf(entry)))))
    return { ...this.nothing(topics), topics: lacks }
  }

  /** The answer once the server's wait ends without a change. */
  private nothing(topics: StreamTopic[]): Changes {
    return { held: { started: this.marks.started, change: this.change, topics }, topics: {} }
  }

  /** Moves marks as a write in the company does. */
  move(...parts: Exclude<keyof typeof marks, 'started'>[]) {
    for (const part of parts) this.marks[part]++
    if (parts.includes('unnamed')) this.said.clear()
    this.moved.resolve()
    this.moved = Promise.withResolvers()
  }

  /** The server starts anew: its marks count from their beginning again. */
  starts() {
    this.marks = { ...marks, started: new Date(Date.parse(this.marks.started) + 60_000).toISOString() }
    this.move()
  }

  /** The routes asked for since the last call, without the wait itself. */
  reads() {
    return this.asked.splice(0).filter((name) => name !== 'page.follow' && name !== 'page.stream')
  }
}

/** Hides the page as another tab in front of it does, or shows it again. */
export const hide = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

/** Takes the 3D from the browser. Runs in the page. */
const noDepth = () => {
  const real = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    return kind.startsWith('webgl') ? null : Reflect.apply(real, this, [kind, ...rest])
  } as typeof real
}

/** What Chromium answers now and then on a busy machine, whatever the page shows. */
const NO_PICTURE = 'Unable to capture screenshot'

/**
 * Takes a picture, a second time where the browser could not. One that is written to a file is for a person to look at:
 * the test goes on without it, and `missed` hears of it. One that the test reads itself has to be there, so it is taken
 * without a path.
 */
export const pictures = (take: Page['screenshot'], missed: (path: string) => void): Page['screenshot'] => async (options) => {
  const failed = (error: unknown) => {
    if (!`${error}`.includes(NO_PICTURE)) throw error
  }
  try {
    return await take(options)
  } catch (error) {
    failed(error)
  }
  try {
    return await take(options)
  } catch (error) {
    failed(error)
    if (!options?.path) throw error
    missed(options.path)
    return Buffer.alloc(0)
  }
}

/** Where a processor draws, the space takes seconds: a test that needs it asks for it, the others stand over the lists. */
export const test = base.extend<{ company: Company; deep: boolean }>({
  deep: [false, { option: true }],
  page: async ({ page }, use, info) => {
    page.screenshot = pictures(page.screenshot.bind(page), (path) => info.annotations.push({ type: 'no picture', description: path }))
    const warned: string[] = []
    page.on('console', (said) => { if (/^(warning|error)$/.test(said.type())) warned.push(said.text()) })
    await use(page)
    // A browser says why it gave no 3D here alone.
    if (info.status !== info.expectedStatus && warned.length) await info.attach('console', { body: warned.join('\n'), contentType: 'text/plain' })
  },
  company: async ({ page, deep }, use) => {
    await use(new Company(page, deep))
  },
})

/** Lets the buttons stand where they are for long enough to take a press. */
export const rest = (page: Page) => page.waitForTimeout(600)

/** Has a read that hangs end after a second, and one without an answer go out again after half a second. */
export const hurry = (page: Page) =>
  page.addInitScript(() => {
    const within = AbortSignal.timeout.bind(AbortSignal)
    AbortSignal.timeout = (ms) => within(ms === 10_000 || ms === 15_000 ? 1_000 : ms)
    const later = window.setTimeout.bind(window)
    window.setTimeout = ((then: () => void, ms?: number) => later(then, ms === 5_000 ? 500 : ms)) as typeof window.setTimeout
  })

/** Presses a button in the window of what changes the view, and leaves the window open. */
export async function look(page: Page, name: string) {
  const sight = page.locator('#sight')
  if (!(await sight.isVisible())) await page.getByRole('button', { name: 'View', exact: true }).click()
  await sight.getByRole('button', { name, exact: true }).click()
}

/** Holds V, which shows a card with the name beside each planet of the space. */
export async function names(page: Page) {
  await page.locator('.space-sky').focus()
  // One held since before the page loaded anew only repeats.
  await page.keyboard.up('v')
  await page.keyboard.down('v')
}

/** Turns each task into a planet, which a press opens: one with pieces is a system, and a press goes in. */
export function plain(company: Company) {
  for (const task of company.answers.tasks!.tasks) task.filled = null
}

/** Goes on to the next link or button. Safari on a Mac passes them over unless Option is down. */
export const tab = (page: Page) => {
  const passes = process.platform === 'darwin' && page.context().browser()?.browserType().name() === 'webkit'
  return page.keyboard.press(passes ? 'Alt+Tab' : 'Tab')
}

/** Stops the page's clock at `time`, once the read that the jump sets off by itself has its answer from `route`. */
export async function stopAt(page: Page, time: string, route: keyof Answers) {
  const read = page.waitForResponse((answer) => answer.url().includes(route))
  await page.clock.pauseAt(time)
  await read
}

/**
 * Has the browser draw nothing in 3D, for a test that reads words alone: where a processor draws, a picture takes
 * seconds, and the space moves on by a picture at a time. Runs in the page, before the space opens.
 */
export const drawNothing = () => {
  for (const draw of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) WebGL2RenderingContext.prototype[draw] = () => {}
}

export { expect } from '@playwright/test'
