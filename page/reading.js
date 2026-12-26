// What the page has read: it alone holds the answers, reads again what changed, and tells the page of each.

import { learn } from './named.js'
import { AGAIN_MS, follow, lately, read, reading } from './source.js'
import { Things } from './stream.js'
import { arrive, leave } from './visit.js'

/** @import { Life, Marks, Parts, Routes, Shape, StreamTopic } from './answers.js' */

/** Each part, its route and the marks that move with it; the first is read first. */
const PARTS = /** @type {const} */ ([
  ['waits', 'page.waits', ['waits', 'store']],
  ['traffic', 'msg.traffic', ['mail']],
  ['switches', 'page.switches', ['store', 'quiet']],
])
/** Each part that co tells by itself, its topic, and how it is held. */
const STREAMED = /** @type {const} */ ([
  ['tasks', 'table', (/** @type {Things} */ things) => things.tasks()],
  ['members', 'staff', (/** @type {Things} */ things) => things.staff()],
  ['runs', 'runs', (/** @type {Things} */ things) => things.runs()],
  ['merges', 'merges', (/** @type {Things} */ things) => things.merges()],
  ['mail', 'mail', (/** @type {Things} */ things) => things.mail()],
])
/** Those that every view shows. */
const ALWAYS = /** @type {const} */ (['tasks', 'members'])
/**
 * What is read while its view is open alone: its route and the marks that move with it. No mark tells of new versions,
 * so an open view asks for them each minute.
 */
const BESIDE = /** @type {const} */ ({
  versions: ['versions.read', []],
  notes: ['page.notes', ['store']],
  gripes: ['page.gripes', ['store']],
  wishes: ['page.wishes', ['store']],
  disk: ['disk.look', ['disk']],
  roles: ['page.roles', ['staff']],
})
const MINUTE_MS = 60_000
/** By then the stream has told what a move of the store changed. */
const SETTLES_MS = 1_000
/** The store moves with every write, and what the space reads beside the parts is long. */
const PACE_MS = 10_000
/** So far back a shape that shows the members asks for what happened: nothing older is played. */
const DAY_MS = 60_000
/** How long the first picture waits for what the roles are called; later their names replace the keys. */
const NAMES_MS = 2_000
/** How long the list may take after a press without an answer. */
const LOOK_MS = 10_000
/** The longest a timer here waits: a browser fires one of 25 days at once. */
const LONGEST_MS = 24 * 60 * 60_000

/**
 * What the reading asks of its page, and tells it.
 * @typedef {{
 *   draw(): void,
 *   tell(): void,
 *   done(): void,
 *   view(): string,
 *   shape(): Shape,
 *   card(): { again(): void, turned(): void, deployed(): void } | undefined,
 * }} Page
 * `draw` after each answer; `tell` where one may be missing; `done` once all was read. The others say what is open now.
 */

/** @param {Page} page */
export function reader(page) {
  /** @type {Parts} */
  let parts = {}
  /** @type {Marks | undefined} */
  let marks
  /** Those up to which every part was read. A read that the hidden page broke off is made again from them. @type {Marks | undefined} */
  let settled
  /** Since when the owner was away, as `arrive` tells it. @type {string | undefined} */
  let since
  /** What happened to the tasks lately, for a shape that shows the members. @type {Life['day']} */
  let day
  /** The parts whose last read got no answer. @type {Set<keyof Parts>} */
  const lost = new Set()
  /** Whether the marks themselves got none. */
  let offline = false

  /** Reads anew what waits. */
  const look = () =>
    take('waits', 'page.waits', new AbortController().signal, {}, LOOK_MS).then(() => {})
  /** When the next thing put off comes back, which moves no mark. @type {ReturnType<typeof setTimeout> | undefined} */
  let returns
  /** @param {Parts['waits']} waits */
  function awaitNext(waits) {
    clearTimeout(returns)
    if (!waits) returns = setTimeout(() => running && look(), AGAIN_MS)
    const [next] = waits?.later ?? []
    // No sooner than a while from now, for a clock here that is ahead of the server's.
    if (next) returns = setTimeout(look, Math.min(Math.max(Date.parse(next.until) - Date.now(), AGAIN_MS), LONGEST_MS))
  }
  /** How many reads began, and the last of them that is too old to be drawn. */
  let began = 0
  let old = 0
  /** The answer to a press. A read that began before it may not know of the press. @template T @param {Promise<T>} press */
  const answered = (press) =>
    press.finally(() => {
      old = began
    })

  /** Whether a member has another name than in the messages held. */
  let renamed = false
  /** @param {Parts['members']} members */
  const names = (members) => JSON.stringify(members?.members.map(({ name }) => name).sort())

  /** Reads the messages after those held; all of them once a member has another name. @param {AbortSignal} signal */
  async function messages(signal) {
    const whole = renamed
    renamed = false
    try {
      return await lately(signal, whole ? null : parts.traffic)
    } catch (error) {
      renamed ||= whole
      throw error
    }
  }

  /** Settles once the page knows what the roles are called: no other part is drawn before. */
  let naming = Promise.resolve()

  /**
   * Reads a part and draws it. What waits is read again when a newer read was drawn or a press was answered meanwhile.
   * @param {keyof Parts} part
   * @param {keyof Routes} route
   * @param {AbortSignal} signal
   * @param {Record<string, string>} [fields] of its ask
   * @param {number} [within] how long the ask may take
   * @returns {Promise<boolean>} whether an answer came
   */
  async function take(part, route, signal, fields, within) {
    const mine = ++began
    const answer = await (part === 'traffic' ? messages(signal) : read(route, signal, fields, within)).catch(() => null)
    if (part !== 'look') await naming
    signal.throwIfAborted()
    if (part === 'waits') {
      if (mine <= old) return take(part, route, signal, fields, within)
      old = mine
      awaitNext(/** @type {Parts['waits']} */ (answer))
    }
    // What is read beside the others is asked for without a change. An equal answer leaves it as it stands, with what is
    // marked in it and a press that has begun.
    if (answer) lost.delete(part)
    else lost.add(part)
    // What was read before stays without an answer. Of what waits the page then takes no press.
    const now = answer ?? parts[part] ?? null
    const same = !PARTS.some(([one]) => one === part) && JSON.stringify(now) === JSON.stringify(parts[part])
    if (!same) parts = { ...parts, [part]: now }
    if (part === 'look') learn(parts.look)
    page.draw()
    if (part === 'traffic') play()
    return !!answer
  }

  /** The parts that co tells by itself, each change alone. */
  let things = new Things()
  /** The ask for them under way: its topics, and what ends it. @type {{ topics: StreamTopic[], stop: AbortController } | undefined} */
  let hears

  /** What the page shows of them now: the tasks and the members always, the mail in the space, the runs and the merges in their views. */
  const wanted = () => STREAMED.map(([, topic]) => topic).filter((topic) =>
    topic === 'mail' ? !!page.shape().live : topic === 'table' || topic === 'staff' || page.view() === topic)

  /** Asks for other parts once the page shows others. */
  function turn() {
    if (hears && hears.topics.join() !== wanted().join()) hears.stop.abort()
  }

  /**
   * Draws those parts at each change that co tells, until `signal` ends it.
   * @param {AbortSignal} signal
   * @param {() => void} drawn hears of each time
   */
  async function takeStream(signal, drawn) {
    while (!signal.aborted) {
      const mine = (hears = { topics: wanted(), stop: new AbortController() })
      const news = await things.next(mine.topics, AbortSignal.any([mine.stop.signal, signal]), naming).catch(() => null)
      if (signal.aborted) return
      if (news === false || mine.stop.signal.aborted) continue
      const before = parts
      for (const [part, topic, of] of STREAMED) {
        if (!mine.topics.includes(topic)) continue
        if (news && !things.unread(topic)) lost.delete(part)
        else lost.add(part)
        const now = of(things) ?? parts[part] ?? null
        // An equal one leaves it as it stands, with what is marked in it and a press that has begun.
        if (JSON.stringify(now) !== JSON.stringify(parts[part])) parts = { ...parts, [part]: now }
      }
      if (before.merges && parts.merges !== before.merges && page.view() === 'merges') takeTitles()
      if (before.members) renamed ||= names(parts.members) !== names(before.members)
      page.draw()
      drawn()
      if (news === null) await new Promise((again) => setTimeout(again, AGAIN_MS))
    }
  }

  /** Has the members do what happened, where the shape shows them. */
  const play = () => page.shape().live?.({ day, moves: parts.traffic })

  /** The last ask for the day. @type {AbortController | undefined} */
  let asking

  /**
   * Reads the day where the shape shows the members. A new ask ends the one before.
   * @param {AbortSignal} signal
   */
  async function takeDay(signal) {
    if (!page.shape().live) return
    asking?.abort()
    asking = new AbortController()
    const own = AbortSignal.any([asking.signal, signal])
    // The server reads a moment in whole seconds, with its offset.
    const since = new Date(Date.now() - DAY_MS).toISOString().replace(/\.\d+Z$/, '+00:00')
    const answer = await read('page.day', own, { since }).catch(() => null)
    if (own.aborted) return
    day = answer ?? day ?? null
    play()
    if (!answer) throw new Error('the day has no answer')
  }

  /**
   * Reads what is asked for only when its view is open: as it opens, and once a mark of its own moved.
   * @param {boolean} [opens]
   */
  function readOpened(opens = false) {
    page.tell()
    turn()
    const open = Object.entries(BESIDE).find(([part]) => part === page.view())
    if (open) {
      const [part, [route, on]] = /** @type {[keyof typeof BESIDE, typeof BESIDE[keyof typeof BESIDE]]} */ (open)
      if (opens || !parts[part] || askedAt.get(part) !== at(on)) readBeside(part, route)
    }
    if (page.view() === 'merges' && (opens || !parts.titles || askedAt.get('titles') !== at(['prs']))) takeTitles()
    if (page.view() === 'missed' && !parts.missed) void readMissed()
  }

  /** The newest marks, whose parts may still be on their way. @type {Marks | undefined} */
  let told
  /** The marks of each part beside the others when it was last asked for; none where no answer came. @type {Map<keyof Parts, string>} */
  const askedAt = new Map()
  /** @param {readonly (keyof Marks)[]} on */
  const at = (on) => on.map((mark) => told?.[mark]).join()
  /** When a part beside the others is asked for again that got no answer. @type {ReturnType<typeof setTimeout> | undefined} */
  let later
  function besideAgain() {
    clearTimeout(later)
    later = setTimeout(() => running && readOpened(), AGAIN_MS)
  }
  /** The ask under way beside the others. @type {{ part: keyof Parts, stop: AbortController, signal: AbortSignal } | undefined} */
  let asked

  /**
   * Reads a part beside the others, since the daemon may look at GitHub first. An ask for the same part that is under
   * way stays.
   * @param {keyof typeof BESIDE} part
   * @param {keyof Routes} route
   * @param {Record<string, string>} [fields] of its ask
   * @returns {Promise<void>} settled once its answer is drawn, or none comes
   */
  function readBeside(part, route, fields) {
    if (!running || (asked?.part === part && !asked.signal.aborted)) return Promise.resolve()
    asked?.stop.abort()
    const stop = new AbortController()
    const mine = { part, stop, signal: AbortSignal.any([stop.signal, running.signal]) }
    const then = told
    asked = mine
    askedAt.set(part, at(BESIDE[part][1]))
    return take(part, route, mine.signal, fields)
      .catch(() => null)
      .then((came) => {
        if (asked !== mine) return
        asked = undefined
        if (!came) askedAt.delete(part)
        // One that was ended, as when the page is hidden, goes again once the page is back.
        if (came === false) return besideAgain()
        // What a mark told of while the answer was on its way may not be in it.
        if (told !== then) readOpened()
      })
  }

  /** The last ask for the titles of the requests that merge. @type {AbortController | undefined} */
  let titling

  /** Reads those titles in an ask of their own, so that the list never waits for GitHub. A new ask ends the one before. */
  function takeTitles() {
    if (!running) return
    titling?.abort()
    const mine = (titling = new AbortController())
    askedAt.set('titles', at(['prs']))
    take('titles', 'page.merge_titles', AbortSignal.any([mine.signal, running.signal]))
      .catch(() => false)
      .then((came) => { if (!came && titling === mine) askedAt.delete('titles') })
  }

  /** When the page was last told that the store moved, and what tells it of a later move. */
  let toldAt = -Infinity
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let tells
  /** When the first move came that it was not told of yet. */
  let movedAt = Infinity
  /** The mark of the newest write that the page knows of. */
  const stored = () => told && `${told.started} ${told.store}`

  /** Has what is read beside the parts read: at once as the page begins, soon for a first move of the store, together for what follows and never later than that. */
  function tellStored() {
    clearTimeout(tells)
    const now = performance.now()
    movedAt = Math.min(movedAt, now)
    tells = setTimeout(() => {
      toldAt = performance.now()
      movedAt = Infinity
      parts = { ...parts, stored: stored() }
      page.draw()
    }, Math.min(Math.max(parts.stored ? SETTLES_MS : 0, toldAt + PACE_MS - now), movedAt + PACE_MS - now))
  }

  /** The reading of what the owner missed that is on its way. @type {AbortController | undefined} */
  let missing

  /** Reads what happened since the last visit, up to now. */
  async function readMissed() {
    if (missing || !running || !since) return
    const mine = (missing = new AbortController())
    const signal = AbortSignal.any([mine.signal, running.signal])
    try {
      const { happened } = await import('./missed.js')
      const answer = await happened(since, signal).catch(() => null)
      signal.throwIfAborted()
      parts = { ...parts, missed: answer }
      page.draw()
      if (!answer) besideAgain()
    } catch {
      // The next move asks again.
    } finally {
      if (missing === mine) missing = undefined
    }
  }

  /** Throws where no answer came. @param {Promise<boolean>} came */
  async function sure(came) {
    if (!(await came)) throw new Error('no answer')
  }

  /** The last look at the disk for its icon. @type {AbortController | undefined} */
  let looking

  /** @param {AbortSignal} signal */
  async function live(signal) {
    /** The reads of this time in view, each by itself: none waits for another. @type {Map<string, ReturnType<typeof reading>>} */
    const reads = new Map()
    /**
     * Reads `name` where it is not on its way yet, or once more after that when it `moved`.
     * @param {string} name
     * @param {boolean} moved
     * @param {(signal: AbortSignal) => Promise<unknown>} ask throws without an answer
     */
    const keep = (name, moved, ask) => {
      const one = reads.get(name) ?? reading(ask, () => queueMicrotask(whole))
      reads.set(name, one)
      if (moved || !one.busy()) one.again()
    }
    /** Says when all was read. */
    const whole = () => {
      if (signal.aborted || ALWAYS.some((part) => !parts[part] || lost.has(part)) || [...reads.values()].some((one) => one.busy())) return
      settled = marks
      page.done()
    }
    const stop = () => reads.forEach((one) => one.stop())
    /** Ends what tells of those parts. @type {AbortController | undefined} */
    let telling
    const hear = () => {
      telling = new AbortController()
      void takeStream(AbortSignal.any([telling.signal, signal]), whole)
    }
    // A page that is back gets what it missed before any mark moves. The first time the names of the roles come first.
    if (parts.look) {
      hear()
      readOpened()
    }
    signal.addEventListener('abort', () => {
      stop()
      marks = settled
    })
    // No mark tells of the room left on the disk.
    const room = () => {
      looking?.abort()
      looking = new AbortController()
      void take('disk', 'disk.look', AbortSignal.any([looking.signal, signal])).catch(() => {})
    }
    const minutely = setInterval(() => {
      room()
      if (page.view() === 'versions') readBeside('versions', 'versions.read')
    }, MINUTE_MS)
    signal.addEventListener('abort', () => clearInterval(minutely))
    room()
    while (!signal.aborted) {
      try {
        // After a lost connection nothing may have moved: asked without marks, the server answers at once.
        const next = await follow(offline ? undefined : marks, signal)
        const before = told
        told = next
        offline = false
        page.tell()
        // Another server counts from its own start, so its marks say nothing beside those held: all is read anew, and what
        // stands stays until each answer comes.
        const starts = !!before && before.started !== next.started
        if (starts) {
          marks = settled = undefined
          askedAt.clear()
          renamed = true
          if (parts.missed) void readMissed()
        } else if (before && before.unnamed !== next.unnamed) {
          // What may be shown has changed: nothing read before stays, nor what is on its way.
          stop()
          reads.clear()
          lost.clear()
          telling?.abort()
          telling = undefined
          things = new Things()
          asked?.stop.abort()
          titling?.abort()
          missing?.abort()
          missing = undefined
          asking?.abort()
          old = began
          clearTimeout(tells)
          toldAt = -Infinity
          movedAt = Infinity
          parts = {}
          marks = settled = undefined
          day = undefined
          play()
          page.draw()
          room()
        }
        const has = marks
        const stirs = (/** @type {typeof PARTS[number]} */ [, , on]) => on.some((/** @type {keyof Marks} */ mark) => has?.[mark] !== next[mark])
        const now = PARTS.filter((one) => parts[one[0]] == null || stirs(one))
        if (!parts.look || starts) {
          const first = Promise.withResolvers()
          if (!parts.look && !reads.has('look')) naming = Promise.race([first.promise, new Promise((done) => setTimeout(done, NAMES_MS))]).then(() => {})
          keep('look', starts, (own) => sure(take('look', 'page.look', own)).finally(() => first.resolve(undefined)))
        }
        if (!telling) hear()
        readOpened()
        if (marks?.store !== next.store || marks?.mail !== next.mail) page.card()?.again()
        if (marks?.staff !== next.staff) page.card()?.turned()
        if (marks?.deploys !== next.deploys) page.card()?.deployed()
        // A list of what waits that did not come is asked for again by `awaitNext`.
        for (const one of now) keep(one[0], stirs(one), (own) => (one[0] === 'waits' ? take(one[0], one[1], own) : sure(take(one[0], one[1], own))))
        if (page.shape().live && (!day || has?.store !== next.store)) keep('day', has?.store !== next.store, takeDay)
        if (has?.store !== next.store) tellStored()
        marks = next
        whole()
      } catch {
        if (signal.aborted) return
        offline = true
        page.tell()
        await new Promise((again) => setTimeout(again, AGAIN_MS))
      }
    }
  }

  /** @type {AbortController | undefined} */
  let running
  function visible() {
    running?.abort()
    running = undefined
    missing = undefined
    if (document.hidden) return leave()
    const from = arrive()
    if (from !== since) {
      since = from
      parts = { ...parts, missed: undefined }
    }
    running = new AbortController()
    void live(running.signal)
  }

  /** Has the disk measured anew, until the daemon has said so; its mark tells when that is done. */
  function measure() {
    if (asked?.part === 'disk') asked.stop.abort()
    return readBeside('disk', 'disk.look', { again: 'true' })
  }

  /** Looks at the disk again where its view is open, though its mark stands. */
  function diskAgain() {
    askedAt.delete('disk')
    readOpened()
  }

  /**
   * Takes the answer to a press that deletes from the disk. A look that began before the press doesn't know of it.
   * @param {() => ReturnType<typeof import('./send.js').freeDisk>} press
   */
  async function freed(press) {
    if (asked?.part === 'disk') asked.stop.abort()
    looking?.abort()
    try {
      const answer = await press()
      if ('freeing' in answer && parts.disk) parts = { ...parts, disk: { ...parts.disk, ...answer } }
      page.draw()
      return answer
    } finally {
      // The run may be further than its answer, or have begun without one.
      diskAgain()
    }
  }

  /** Reads what only the space shows, once it stands. */
  function space() {
    if (!running) return
    void takeDay(running.signal).catch(() => {})
    turn()
  }

  return {
    parts: () => parts,
    lost: () => [...lost],
    offline: () => offline,
    since: () => since,
    stored,
    answered,
    look,
    opened: readOpened,
    missed: () => void readMissed(),
    measure,
    diskAgain,
    freed,
    space,
    visible,
  }
}
