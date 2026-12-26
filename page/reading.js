// What the page has read: it alone holds the answers, reads again what changed, and tells the page of each.

import { learn } from './named.js'
import { AGAIN_MS, follow, read, reading } from './source.js'
import { Things } from './stream.js'
import { arrive, leave } from './visit.js'

/** @import { Marks, Parts, Routes, Shape, StreamTopic } from './answers.js' */

/** Each part that co tells by itself, and its topic. */
const STREAMED = /** @type {const} */ ([['tasks', 'table'], ['members', 'staff'], ['runs', 'runs'], ['merges', 'merges'], ['mail', 'mail'], ['asks', 'mail'],
  ['switches', 'switches'], ['traffic', 'messages'], ['day', 'day'], ['notes', 'notes'], ['gripes', 'gripes'], ['wishes', 'wishes'], ['roles', 'roles']])
/** The same of what is the owner's alone, which co tells in an answer of its own. */
const OWNERS = /** @type {const} */ ([['waits', 'waits'], ['disk', 'disk']])
/** The topics that every view needs, and those that only a shape with the members shows beside them. */
const EVERYWHERE = new Set(['table', 'staff', 'mail', 'switches', 'messages'])
const LIVELY = new Set(['day', 'notes'])
/** The parts without which nothing was read. */
const ALWAYS = /** @type {const} */ (['tasks', 'members'])
/** No mark tells of new versions, so their open view asks for them each minute. */
const MINUTE_MS = 60_000
/** By then the stream has told what a move of the store changed. */
const SETTLES_MS = 1_000
/** The store moves with every write, and what the space reads beside the parts is long. */
const PACE_MS = 10_000
/** How long the first picture waits for what the roles are called; later their names replace the keys. */
const NAMES_MS = 2_000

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
  /** The parts whose last read got no answer. @type {Set<keyof Parts>} */
  const lost = new Set()
  /** Whether the marks themselves got none. */
  let offline = false

  /** Has what waits worked out anew, unless that is on its way since the last press. */
  const look = () => owners.anew(false)
  /** The answer to a press. What co told before it may not know of the press. @template T @param {Promise<T>} press */
  const answered = (press) => press.finally(() => void owners.anew())

  /** Settles once the page knows what the roles are called: no other part is drawn before. */
  let naming = Promise.resolve()

  /**
   * Reads a part and draws it.
   * @param {keyof Parts} part
   * @param {keyof Routes} route
   * @param {AbortSignal} signal
   * @returns {Promise<boolean>} whether an answer came
   */
  async function take(part, route, signal) {
    const answer = await read(route, signal).catch(() => null)
    if (part !== 'look') await naming
    signal.throwIfAborted()
    // What is read beside the others is asked for without a change. An equal answer leaves it as it stands, with what is
    // marked in it and a press that has begun.
    if (answer) lost.delete(part)
    else lost.add(part)
    // What was read before stays without an answer.
    const now = answer ?? parts[part] ?? null
    if (JSON.stringify(now) !== JSON.stringify(parts[part])) parts = { ...parts, [part]: now }
    if (part === 'look') learn(parts.look)
    page.draw()
    return !!answer
  }

  /**
   * The parts that co tells by itself, each change alone.
   * @param {typeof STREAMED | typeof OWNERS} all
   * @param {(topic: StreamTopic) => boolean} shown whether the page shows it now
   */
  function hearer(all, shown) {
    let things = new Things()
    /** The ask under way: its topics, and what ends it. @type {{ topics: StreamTopic[], stop: AbortController } | undefined} */
    let hears
    /** Whether the next answer has to be worked out after now, and who waits for it. */
    let owed = false
    /** @type {PromiseWithResolvers<void>} */
    let waited = Promise.withResolvers()
    let wake = () => {}
    const wanted = () => [...new Set(all.map(([, topic]) => topic))].filter(shown)

    return {
      /** Lets go of all it holds. */
      forget() { things = new Things() },
      /** Asks for other parts once the page shows others. */
      turn() {
        if (hears && hears.topics.join() !== wanted().join()) hears.stop.abort()
      },
      /**
       * Has them worked out after now; settled once that is drawn, or got no answer.
       * @param {boolean} [again] whether an ask of this kind that is on its way is too old
       * @returns {Promise<void>}
       */
      anew(again = true) {
        if (again || !owed) {
          owed = true
          hears?.stop.abort()
          wake()
        }
        return waited.promise
      },
      /**
       * Draws them at each change, until `signal` ends it.
       * @param {AbortSignal} signal
       * @param {() => void} drawn hears of each time
       */
      async run(signal, drawn) {
        while (!signal.aborted) {
          const mine = (hears = { topics: wanted(), stop: new AbortController() })
          const news = await things.next(mine.topics, AbortSignal.any([mine.stop.signal, signal]), naming, owed).catch(() => null)
          if (signal.aborted) return
          if (mine.stop.signal.aborted) continue
          const due = waited
          waited = Promise.withResolvers()
          // One after a press also draws what came right before the press was answered.
          const draws = news !== false || owed
          // Without an answer it is owed still.
          if (news !== null) owed = false
          if (draws) {
            const before = parts
            for (const [part, topic] of all) {
              if (!mine.topics.includes(topic)) continue
              if (news === null || things.unread(topic)) lost.add(part)
              else lost.delete(part)
              const now = things[part]() ?? parts[part] ?? null
              // An equal one leaves it as it stands, as in `take`.
              if (JSON.stringify(now) !== JSON.stringify(parts[part])) parts = { ...parts, [part]: now }
            }
            if (before.merges && parts.merges !== before.merges && page.view() === 'merges') takeTitles()
            page.draw()
            if (parts.traffic !== before.traffic || parts.day !== before.day) play()
            drawn()
          }
          due.resolve()
          if (news === null) {
            await new Promise((/** @type {(_: void) => void} */ again) => {
              setTimeout(again, AGAIN_MS)
              wake = again
            })
          }
        }
      },
    }
  }
  const work = hearer(STREAMED, (topic) => EVERYWHERE.has(topic) || page.view() === topic || (LIVELY.has(topic) && !!page.shape().live))
  const owners = hearer(OWNERS, (topic) => topic === 'waits' || page.view() === 'disk')

  function turn() {
    work.turn()
    owners.turn()
  }

  /** Has the members do what happened, where the shape shows them. */
  const play = () => page.shape().live?.({ day: parts.day, moves: parts.traffic })

  /**
   * Reads what is asked for only when its view is open: as it opens, and the titles once a mark of theirs moved.
   * @param {boolean} [opens]
   */
  function readOpened(opens = false) {
    page.tell()
    turn()
    if (page.view() === 'disk') looking?.abort()
    if (page.view() === 'versions' && (opens || !versioned)) readVersions()
    if (page.view() === 'merges' && (opens || !parts.titles || titledAt !== told?.prs)) takeTitles()
    if (page.view() === 'missed' && !parts.missed) void readMissed()
  }

  /** The newest marks, whose parts may still be on their way. @type {Marks | undefined} */
  let told
  /** The mark of the requests when the titles of the merges were last asked for; none where no answer came. @type {number | undefined} */
  let titledAt
  /** When a part beside the others is asked for again that got no answer. @type {ReturnType<typeof setTimeout> | undefined} */
  let later
  function besideAgain() {
    clearTimeout(later)
    later = setTimeout(() => running && readOpened(), AGAIN_MS)
  }
  /** The ask for the versions under way. @type {{ stop: AbortController, signal: AbortSignal } | undefined} */
  let asked
  /** Whether the last one got an answer, or is on its way. */
  let versioned = false

  /** Reads the versions by themselves, since the daemon may look at GitHub first. An ask that is under way stays. */
  function readVersions() {
    if (!running || (asked && !asked.signal.aborted)) return
    const stop = new AbortController()
    const mine = { stop, signal: AbortSignal.any([stop.signal, running.signal]) }
    asked = mine
    versioned = true
    // At once: a page that is back may look before the read has ended.
    mine.signal.onabort = () => { versioned = false }
    void take('versions', 'versions.read', mine.signal)
      .catch(() => null)
      .then((came) => {
        mine.signal.onabort = null
        if (asked !== mine) return
        asked = undefined
        if (!came) versioned = false
        // One that was ended goes again once the page is back.
        if (came === false) besideAgain()
      })
  }

  /** The last ask for the titles of the merges. @type {AbortController | undefined} */
  let titling

  /** Reads them in an ask of their own, so that the list never waits for GitHub. A new ask ends the one before. */
  function takeTitles() {
    if (!running) return
    titling?.abort()
    titling = new AbortController()
    titledAt = told?.prs
    const signal = AbortSignal.any([titling.signal, running.signal])
    signal.onabort = () => { titledAt = undefined }
    take('titles', 'page.merge_titles', signal).then((came) => {
      signal.onabort = null
      if (!came) titledAt = undefined
    }, () => {})
  }

  /** When the page was last told that the store moved, and what tells it of a later move. */
  let toldAt = -Infinity
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let tells
  /** When the first move came that it was not told of yet. */
  let movedAt = Infinity
  /** The mark of the newest write that the page knows of. */
  const stored = () => told && `${told.started} ${told.store}`

  /** Has what is read beside the parts read: at once as the page begins, soon for a first move, then together. */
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
    /** Settles once the names of the roles came, or their ask ended. */
    let first = Promise.withResolvers()
    const looks = reading((own) => sure(take('look', 'page.look', own)).finally(() => first.resolve(undefined)), () => queueMicrotask(whole))
    /** Says when all was read. */
    const whole = () => {
      if (signal.aborted || parts.waits === undefined || ALWAYS.some((part) => !parts[part] || lost.has(part)) || looks.busy()) return
      settled = marks
      page.done()
    }
    /** Ends what tells of those parts. @type {AbortController | undefined} */
    let telling
    const hear = () => {
      telling = new AbortController()
      for (const told of [work, owners]) void told.run(AbortSignal.any([telling.signal, signal]), whole)
    }
    // A page that is back gets what it missed before any mark moves. The first time the names of the roles come first.
    if (parts.look) {
      hear()
      readOpened()
    }
    signal.addEventListener('abort', () => {
      looks.stop()
      marks = settled
    })
    // No mark tells of the room left on the disk. Its view has all of it in one answer.
    const room = () => {
      if (page.view() === 'disk') return void owners.anew()
      looking?.abort()
      looking = new AbortController()
      void take('disk', 'disk.look', AbortSignal.any([looking.signal, signal])).catch(() => {})
    }
    const minutely = setInterval(() => {
      room()
      if (page.view() === 'versions') readVersions()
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
        // Another server counts from its own start: all is read anew, and what stands stays until each answer comes.
        const starts = !!before && before.started !== next.started
        if (starts) {
          marks = settled = undefined
          versioned = false
          titledAt = undefined
          if (parts.missed) void readMissed()
        } else if (before && before.unnamed !== next.unnamed) {
          // What may be shown has changed: nothing read before stays, nor what is on its way.
          looks.stop()
          lost.clear()
          telling?.abort()
          telling = undefined
          work.forget()
          owners.forget()
          asked?.stop.abort()
          titling?.abort()
          missing?.abort()
          missing = undefined
          clearTimeout(tells)
          toldAt = -Infinity
          movedAt = Infinity
          parts = {}
          marks = settled = undefined
          play()
          page.draw()
          room()
        }
        if (!parts.look && !looks.busy()) {
          first = Promise.withResolvers()
          naming = Promise.race([first.promise, new Promise((done) => setTimeout(done, NAMES_MS))]).then(() => {})
          looks.again()
        } else if (starts) looks.again()
        if (!telling) hear()
        readOpened()
        if (marks?.store !== next.store || marks?.mail !== next.mail) page.card()?.again()
        if (marks?.staff !== next.staff) page.card()?.turned()
        if (marks?.deploys !== next.deploys) page.card()?.deployed()
        if (marks?.store !== next.store) tellStored()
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

  /** Reads what only the space shows, once it stands. */
  function space() {
    if (!running) return
    play()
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
    space,
    visible,
  }
}
