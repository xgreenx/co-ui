// Where he stands in the log of a talk: what he sees stays under his eyes, whatever comes, grows or goes.

import { gentle } from '../gentle.js'
import { still } from '../still.js'

/** @import { Asked } from '../talk.js' */
/** @import { Drawn } from './line.js' */

/** How long the log stands still once a scroll is over. WebKit may tell of one only a quarter of a second after the key. */
const RESTS_MS = 300

/** What a question is called among the lines of the log. No place in a talk begins so. @param {{ key: string }} asked */
export const called = ({ key }) => `?${key}`

/**
 * What stands in the log.
 * @typedef {object} Stands
 * @property {string | undefined} name of its talk
 * @property {Map<string, { line: HTMLElement }>} lines in their order, each by its place in the talk or by what its question is `called`
 * @property {Drawn[]} entries the newest first
 * @property {Asked[]} asks what waits on the owner in it, the oldest first
 * @property {boolean} read whether its first answer is there
 * @property {boolean} more whether older ones can be read
 */

/** @type {Stands} */
const NOTHING = { name: undefined, lines: new Map(), entries: [], asks: [], read: false, more: false }

/**
 * It alone scrolls the log.
 * @param {HTMLElement} log
 * @param {HTMLElement} sign leads to what came below while he read
 * @param {() => void} ended hears that he has seen the end
 */
export function stays(log, sign, ended) {
  const settle = still([log])
  let now = NOTHING
  /** Where each line stood when the log was measured: from its top to the line's, and to its end. @type {[string, number, number][]} */
  let tops = []
  /** How high all of it was then. */
  let tall = 0
  /** What he pressed last, and where it stood. @type {[HTMLElement, number] | undefined} */
  let hand
  /** The innermost part that is cut at the upper edge, or else begins first below it, and where it stood. @type {[HTMLElement, number] | undefined} */
  let edge
  /** How far down the log stood when he last saw it. */
  let stood = 0
  /** His own sentence that was just sent: it alone brings the log to its end. @type {string | undefined} */
  let sentence
  /**
   * Where he left each talk: lines by how far below the upper edge they stood, the newest one, and what he had not seen.
   * No text is in it. @type {Map<string, { lines: [string, number][], last: string | undefined, unseen: string[] }>}
   */
  const left = new Map()
  /** What came below while he read, and he has not seen. @type {Set<string>} */
  const unseen = new Set()
  /** The one of them to go to, by its key. @type {string | undefined} */
  let sought
  /** How far down the page itself is taking the log, until it is there or he scrolls. @type {number | undefined} */
  let jump
  /** Until the log has rested for a moment after a scroll, or after what may begin one. @type {number | undefined} */
  let runs
  /** What waits for that. @type {(() => void)[]} */
  let late = []
  /** Whether it was just opened, so that its first answer still says where it stands. */
  let opens = false

  /** How far `one` stands from the top of all that the log holds. The page may still grow into its place, and is measured smaller than it is. @param {Element} one */
  function top(one) {
    const box = log.getBoundingClientRect()
    // Not `offsetHeight`: it is rounded, which is many pixels for a line that stands far away.
    const height = Number.parseFloat(getComputedStyle(log).height)
    return log.scrollTop + ((one.getBoundingClientRect().top - box.top) * height) / (box.height || 1)
  }

  /** Notes how far he is, and what he has seen. */
  function look() {
    if (!log.clientHeight) return
    const [from, to] = [log.scrollTop, log.scrollTop + log.clientHeight]
    if (from !== stood) hand = undefined
    stood = from
    if (now.read && !opens && log.scrollHeight - to < 24) ended()
    // What a jump went past is not below any more.
    for (const [key, begins] of tops) if (begins < to) unseen.delete(key)
    sign.hidden = !unseen.size
    sign.textContent = `${unseen.size} new below`
    const first = tops.findIndex(([, , ends]) => ends > from)
    edge = first < 0 ? undefined : cut(shows(tops[first][0]), from)
    // While the talk is on its way to where he left it, it stands nowhere yet.
    if (now.name === undefined || opens || !now.read || first < 0) return
    const near = tops.slice(first)
    const said = near.find(([key]) => !key.startsWith('?')) ?? tops.findLast(([key]) => !key.startsWith('?'))
    left.set(now.name, {
      lines: [near[0], ...(said ? [said] : [])].map(([key, begins]) => [key, begins - from]),
      last: now.entries[0]?.place,
      unseen: [...unseen],
    })
  }

  /** The innermost part of `one` that the edge at `from` cuts, or else the first one below it. @param {HTMLElement | undefined} one @param {number} from @returns {[HTMLElement, number] | undefined} */
  function cut(one, from) {
    if (!one) return
    const at = top(one)
    if (at < from) {
      for (const part of one.children) {
        if (part instanceof HTMLElement && part.offsetHeight && top(part) + part.offsetHeight > from) return cut(part, from)
      }
    }
    return [one, at]
  }

  /** Measures where each line stands. */
  function measure() {
    tall = log.scrollHeight
    // Until the first answer the questions stand alone.
    const stands = now.lines.size ? [...now.lines].map(([key, { line }]) => /** @type {const} */ ([key, line])) : now.asks.map((one) => /** @type {const} */ ([called(one), one.place]))
    tops = stands.map(([key, line]) => {
      const at = top(line)
      return [key, at, at + line.offsetHeight]
    })
  }

  /** What stands in the log for `key`, if anything does. @param {string | HTMLElement} key */
  const shows = (key) => (typeof key !== 'string' ? (log.contains(key) ? key : undefined) : (now.lines.get(key)?.line ?? now.asks.find((one) => called(one) === key)?.place))

  /** Puts back what he sees where something above it grew, shrank, came or went. */
  function keep() {
    if (!log.clientHeight) return
    const { scrollTop, scrollHeight, clientHeight } = log
    // A log that shrank under him was already cut to its new end. Where he scrolled further down since, he was near the old one.
    const shrank = scrollHeight < tall && scrollHeight - clientHeight - scrollTop < 1
    const from = !shrank ? scrollTop : scrollTop <= stood ? stood : tall - clientHeight
    const seen = tops.filter(([, begins, ends]) => begins < from + clientHeight && ends > from)
    // What he pressed, then what is cut at the upper edge: he reads on from there, whatever grows below it.
    for (const [key, was] of [...(hand ? [hand] : []), ...(edge && from === stood ? [edge] : []), ...seen]) {
      const one = shows(key)
      if (!one) continue
      const moved = top(one) - was
      // Less is what rounding leaves, and a write would end a scroll that goes on.
      if (Math.abs(moved) >= 2) log.scrollTop = from + moved
      break
    }
    measure()
    look()
    settle()
  }

  /** Goes to the first line that he has not seen. */
  function below() {
    const first = [...now.lines].find(([key]) => unseen.has(key))?.[1].line
    log.focus({ preventScroll: true })
    if (!first) return
    jump = Math.min(top(first) - 12, log.scrollHeight - log.clientHeight)
    log.scrollTo({ top: jump, behavior: gentle.matches ? 'instant' : 'smooth' })
    settle.anew()
  }

  /** Does it at once, or when no scroll goes on: some browsers end one where the page puts back what he sees. @param {() => void} does */
  function rested(does) {
    if (runs === undefined) does()
    else late.push(does)
  }

  /** A scroll goes on, or his hand may begin one. */
  function run() {
    if (runs !== undefined) cancelAnimationFrame(runs)
    let [at, since] = [log.scrollTop, Infinity]
    // Looks at each picture: under load a timer ends, and an event comes, out of step with what he sees. The rest counts
    // from the first one, since a key's scroll begins only with it.
    const rests = () => {
      const now = performance.now()
      if (since === Infinity || log.scrollTop !== at) [at, since] = [log.scrollTop, now]
      if (now - since < RESTS_MS) return void (runs = requestAnimationFrame(rests))
      runs = undefined
      for (const does of late.splice(0)) does()
    }
    runs = requestAnimationFrame(rests)
  }

  log.addEventListener('scroll', () => {
    // Where the page itself put the log, `look` has noted it already.
    if (log.scrollTop !== stood) run()
    if (log.scrollHeight === tall) look()
    else keep()
    if (jump === undefined) return
    settle.anew()
    if (Math.abs(log.scrollTop - jump) < 2) jump = undefined
  }, { passive: true })
  // Once he scrolls himself, neither the first answer nor his own sentence moves anything.
  for (const moves of ['wheel', 'touchmove', 'keydown', 'pointerdown']) {
    log.addEventListener(moves, () => {
      opens = false
      sentence = jump = undefined
      if (moves !== 'pointerdown') run()
    }, { passive: true })
  }
  sign.addEventListener('click', below)
  document.addEventListener('visibilitychange', look)
  // What he presses stays under his hand, also where it unfolds.
  log.addEventListener('click', ({ target }) => {
    look()
    if (target instanceof HTMLElement) hand = [target, top(target)]
  }, { capture: true })
  // What the page changes is made good before it is drawn; a picture that comes, or a window that turns, right after.
  new MutationObserver(keep).observe(log, { subtree: true, childList: true, characterData: true })
  const grows = new ResizeObserver(keep)
  grows.observe(log)

  /** Goes to the question that is sought; else where he left this talk in this visit; the first time to the oldest question that is open, else to the newest sentence. It is false where that line is not read yet. */
  function stand() {
    const { name, lines, asks, read, more } = now
    const was = name === undefined ? undefined : left.get(name)
    const [key, below] = was?.lines.find(([one]) => lines.has(one)) ?? []
    // He read further up than the newest entries reach.
    const named = asks.find((one) => one.key === sought)?.place
    if (!named && was && more && key === undefined) return false
    if (was && key !== undefined && below !== undefined) {
      const order = [...lines.keys()]
      const last = was.last === undefined ? -1 : order.indexOf(was.last)
      for (const one of [...was.unseen, ...(last < 0 ? [] : order.slice(last + 1))]) if (lines.has(one)) unseen.add(one)
      log.scrollTop = named ? top(named) : top(/** @type {{ line: HTMLElement }} */ (lines.get(key)).line) - below
    } else {
      const first = named ?? asks.find(({ open }) => open)?.place
      log.scrollTop = first ? top(first) : log.scrollHeight
    }
    // What comes with the first answer moves it once more.
    if (read) opens = false
    measure()
    look()
    settle.anew()
    return true
  }

  /** Nothing that was drawn stands any more. */
  function forget() {
    tops = []
    edge = undefined
    unseen.clear()
    sign.hidden = true
  }

  return {
    look,
    rested,
    /** Whether he was in the talk of this name in this visit. @param {string} name */
    knows: (name) => left.has(name),
    /** Hears where `line` grows. @param {HTMLElement} line */
    watch: (line) => grows.observe(line, { box: 'border-box' }),
    /** The log was drawn. @param {Stands} drawn @param {string[]} [news] what came at the end @returns {boolean} false where older ones have to be read first */
    drew(drawn, news = []) {
      now = drawn
      const { lines, entries, read } = now
      if (!read) {
        forget()
        return stand()
      }
      for (const key of unseen) if (!lines.has(key)) unseen.delete(key)
      for (const key of news) unseen.add(key)
      keep()
      if (opens) return stand()
      if (!sentence || !entries.some((one) => one.kind === 'word' && one.id === sentence)) return true
      sentence = undefined
      log.scrollTop = log.scrollHeight
      look()
      return true
    },
    /** The talk was opened: it stands at the question of this key, else where `stand` says. @param {Stands} drawn @param {string} [key] @returns {boolean} as `drew` */
    opened(drawn, key) {
      now = drawn
      opens = true
      sought = key
      return stand()
    },
    /** His own sentence was written down, and is what he sees next. @param {string} said @param {boolean} stands whether it stands here already */
    sent(said, stands) {
      if (!stands) sentence = said
      log.scrollTop = log.scrollHeight
      look()
    },
    /** Another talk comes, or none. */
    clear() {
      // The browser may not have told of his last scroll yet.
      if (log.scrollHeight === tall) look()
      now = NOTHING
      sentence = sought = undefined
      opens = false
      if (runs !== undefined) cancelAnimationFrame(runs)
      runs = undefined
      late = []
      forget()
    },
  }
}
