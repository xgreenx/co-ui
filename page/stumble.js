// Tells the server of the page's own faults: by kind and place, counted, at most once every 30 s; never a text.

import { pageSum } from './source.js'

/** @import { NoAnswer, Place, Stumble, Stumbles, Sent } from './answers.js' */

/** The least time between two lists. */
export const EVERY_MS = 30_000
/** A press answered later than this is slow. */
const SLOW_MS = 1_000
/** The most of one list the server takes. */
const MOST_BYTES = 4_096
const MOST_ENTRIES = 20
/** Counts and waits beyond these say nothing more. */
const MOST_TIMES = 10_000
const MOST_MS = 600_000
/** The names of the errors the server knows; another is left out. */
const NAMES = new Set(['AggregateError', 'Error', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError'])

/** A script's address, line and column in a line of an error's trace, as each browser writes it. */
const FRAME = /(https?:\/\/[^\s()@]+):(\d+):(\d+)/g
/** How a browser tells that a size changed while it told of sizes: it draws a frame later, and nothing is wrong. */
const LATE_SIZE = 'ResizeObserver loop'

/** What is counted and not yet sent, by kind and place. @type {Map<string, Stumble>} */
let counted = new Map()
/** Whether the server has no `/stumble`: it is asked once a load. */
let unheard = false
/** Whether a list is on its way or waits for its turn. */
let due = false

/** Counts `stumble` as often as it says. @param {Stumble} stumble */
function count(stumble) {
  const key = JSON.stringify({ ...stumble, ms: undefined, times: undefined })
  const was = counted.get(key)
  if (was) {
    was.times = Math.min(was.times + stumble.times, MOST_TIMES)
    if (was.kind === 'slow' && stumble.kind === 'slow') was.ms = Math.max(was.ms, stumble.ms)
  } else if (counted.size < MOST_ENTRIES) counted.set(key, stumble)
  soon()
}

/**
 * The place of a fault in one of the page's own scripts, as the path from its folder; none elsewhere.
 * @param {string | undefined} url
 * @param {number | undefined} line
 * @param {number | undefined} column
 */
function at(url, line, column) {
  if (!url || !line || column === undefined) return undefined
  const { origin, pathname } = new URL(url, location.href)
  if (origin !== location.origin || !pathname.endsWith('.js') || pathname.startsWith('/answers/')) return undefined
  return { file: pathname.slice(1), line, column }
}

/**
 * Where `error` was made: the first of the page's own scripts in its trace. Some browsers begin that with the error's
 * text, which may name an address too.
 * @param {unknown} error
 */
function madeAt(error) {
  if (!(error instanceof Error) || !error.stack) return undefined
  const frames = error.stack.replace(error.message, () => '').matchAll(FRAME)
  for (const [, url, line, column] of frames) {
    const place = at(url, Number(line), Number(column))
    if (place) return place
  }
  return undefined
}

/** @param {Place | undefined} place */
const withAt = (place) => (place ? { at: place } : {})

/** @param {unknown} error */
const named = (error) => (error instanceof Error && NAMES.has(error.name) ? { name: error.name } : {})

/** A press answered `ms` after it went out, counted where it is slow. @param {Sent['send']} press @param {number} ms */
export function answered(press, ms) {
  if (ms > SLOW_MS) count({ kind: 'slow', press, ms: Math.min(Math.round(ms), MOST_MS), times: 1 })
}

/** A press that got no answer, and what came instead. @param {Sent} sent @param {NoAnswer} why */
export const unanswered = (sent, why) =>
  count({ kind: 'unanswered', press: sent.send, ...('word' in sent ? { says: sent.word.says } : {}), why, times: 1 })

/** Sends what is counted once its turn comes. */
function soon() {
  if (due || unheard) return
  due = true
  setTimeout(() => void sends(), EVERY_MS)
}

async function sends() {
  const list = [...counted.values()]
  counted = new Map()
  const page = pageSum()
  /** @type {Stumbles} */
  const sent = { ...(page ? { page } : {}), stumbles: list }
  while (sent.stumbles.length > 1 && JSON.stringify(sent).length > MOST_BYTES) sent.stumbles.pop()
  const status = await fetch('/stumble', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(sent),
    signal: AbortSignal.timeout(EVERY_MS),
  }).then(({ status }) => status, () => 0)
  due = false
  if (status === 404) unheard = true
  // Too many lists, or no answer: what this one held goes with the next.
  else if (status === 429 || status === 0) {
    for (const stumble of list) count(stumble)
  } else if (counted.size > 0) soon()
}

/** Counts the faults of the page in `window` from now on. */
export function heed() {
  addEventListener('error', ({ error, message, filename, lineno, colno }) => {
    if (message.startsWith(LATE_SIZE)) return
    count({ kind: 'error', ...named(error), ...withAt(at(filename, lineno, colno) ?? madeAt(error)), times: 1 })
  })
  addEventListener('unhandledrejection', ({ reason }) =>
    count({ kind: 'promise', ...named(reason), ...withAt(madeAt(reason)), times: 1 }))
  // A canvas's lost picture does not bubble; it passes the window on its way down.
  addEventListener('webglcontextlost', () => count({ kind: 'picture', times: 1 }), { capture: true })
}
