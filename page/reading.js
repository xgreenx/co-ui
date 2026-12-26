// What the page has read: it alone holds the answers, reads again what changed, and tells the page of each.

import { learn } from './named.js'
import { AGAIN_MS, follow, lately, read, reading } from './source.js'
import { Things } from './stream.js'
import { arrive, leave } from './visit.js'

/** @import { Life, Marks, Parts, Routes, Shape } from './answers.js' */

/** Each part, its route and the marks that move with it; the first is read first. */
const PARTS = /** @type {const} */ ([
  ['waits', 'page.waits', ['waits', 'store']],
  ['tasks', 'page.tasks', ['store', 'prs']],
  ['traffic', 'msg.traffic', ['mail']],
  ['switches', 'page.switches', ['store', 'quiet']],
])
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
  // The title and the owner of a tested request come from its task.
  runs: ['page.runs', ['runs', 'store']],
  merges: ['page.merges', ['store', 'mail', 'prs']],
})
const MINUTE_MS = 60_000
/** The tasks are long and move with every write. The first change is read at once; what follows it waits, longer behind another window. */
const PACE_MS = 10_000
const BEHIND_MS = 60_000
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

  /** The members, as co tells them. */
  let staff = new Things(['staff'])

  /**
   * Draws the members at each change that co tells, until `signal` ends it.
   * @param {AbortSignal} signal
   * @param {() => void} drawn hears of each time
   */
  async function takeStaff(signal, drawn) {
    while (!signal.aborted) {
      const news = await staff.next(signal).catch(() => null)
      await naming
      if (signal.aborted) return
      if (news === false) continue
      if (news && !staff.unread('staff')) lost.delete('members')
      else lost.add('members')
      const members = staff.staff() ?? parts.members ?? null
      if (parts.members) renamed ||= names(members) !== names(parts.members)
      parts = { ...parts, members }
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
    const open = Object.entries(BESIDE).find(([part]) => part === page.view())
    if (open) {
      const [part, [route, on]] = /** @type {[keyof typeof BESIDE, typeof BESIDE[keyof typeof BESIDE]]} */ (open)
      if (opens || !parts[part] || askedAt.get(part) !== at(on)) readBeside(part, route)
    }
    if (page.view() === 'merges' && (opens || !parts.titles || askedAt.get('titles') !== at(['store', 'prs']))) takeTitles()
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
    askedAt.set('titles', at(['store', 'prs']))
    take('titles', 'page.merge_titles', AbortSignal.any([mine.signal, running.signal]))
      .catch(() => false)
      .then((came) => { if (!came && titling === mine) askedAt.delete('titles') })
  }

  /** When the tasks were last read for a change, and whether they changed since. */
  let paced = -Infinity
  let late = false
  /** Ends the wait of late tasks early. @type {AbortController | undefined} */
  let rest

  const left = () => Math.max(0, paced + (document.hasFocus() ? PACE_MS : BEHIND_MS) - performance.now())
  addEventListener('focus', () => rest?.abort())

  /** The next marks; those held once more when late tasks may be read. @param {AbortSignal} signal */
  async function moves(signal) {
    // After a lost connection nothing may have moved: asked without marks, the server answers at once.
    if (offline) return follow(undefined, signal)
    if (!late || !marks) return follow(marks, signal)
    const over = new AbortController()
    rest = over
    const timer = setTimeout(() => over.abort(), left())
    try {
      return await follow(marks, AbortSignal.any([signal, over.signal]))
    } catch (error) {
      if (signal.aborted || !over.signal.aborted) throw error
      return marks
    } finally {
      clearTimeout(timer)
    }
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
      if (signal.aborted || !parts.members || lost.has('members') || [...reads.values()].some((one) => one.busy())) return
      settled = marks
      page.done()
    }
    const stop = () => reads.forEach((one) => one.stop())
    /** Ends what tells of the members. @type {AbortController | undefined} */
    let telling
    const hear = () => {
      telling = new AbortController()
      void takeStaff(AbortSignal.any([telling.signal, signal]), whole)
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
        const next = await moves(signal)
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
          paced = -Infinity
          if (parts.missed) void readMissed()
        } else if (before && before.unnamed !== next.unnamed) {
          // What may be shown has changed: nothing read before stays, nor what is on its way.
          stop()
          reads.clear()
          lost.clear()
          telling?.abort()
          telling = undefined
          staff = new Things(['staff'])
          asked?.stop.abort()
          titling?.abort()
          missing?.abort()
          missing = undefined
          asking?.abort()
          old = began
          parts = {}
          marks = settled = undefined
          day = undefined
          play()
          page.draw()
          room()
        }
        const has = marks
        const stirs = (/** @type {typeof PARTS[number]} */ [, , on]) => on.some((/** @type {keyof Marks} */ mark) => has?.[mark] !== next[mark])
        const moved = PARTS.filter((one) => parts[one[0]] == null || stirs(one))
        const changed = !!parts.tasks && (late || moved.some(([part]) => part === 'tasks'))
        late = changed && left() > 0
        if (changed && !late) paced = performance.now()
        const now = PARTS.filter((one) => (changed && one[0] === 'tasks' ? !late : moved.includes(one)))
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
        // Only the space shows it. A merge moves the mark of the tasks, and what he has read that of what waits.
        const letters = has?.mail !== next.mail || has?.store !== next.store || has?.waits !== next.waits
        if (page.shape().live && (!parts.mail || letters)) keep('mail', letters, (own) => sure(take('mail', 'page.mail', own)))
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
    void take('mail', 'page.mail', running.signal).catch(() => {})
  }

  return {
    parts: () => parts,
    lost: () => [...lost],
    offline: () => offline,
    since: () => since,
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
