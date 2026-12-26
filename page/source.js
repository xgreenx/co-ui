// The only file that asks for data, but for the microphone's sound, which `say/speak.js` sends once a form opens.

import { lifted } from './finger.js'

/** The server gives an answer 10 s; a longer wait hangs on a network that is gone. */
const ANSWER_MS = 15_000
/** The wait before a read that got no answer goes out again: nothing announces when one can come. */
export const AGAIN_MS = 5_000
/** The server ends its wait after 60 s; a longer one hangs on a network that is gone. */
const LONGEST_WAIT_MS = 75_000

/** @import { Changes, Held, Marks, Moves, Routes, StreamTopic } from './answers.js' */

/** The sum of the server's files, as the first answer named it. @type {string | null} */
let first = null
/** The sum of the server's files, once an answer named it. */
export const pageSum = () => first
/** Hears of each answer from a server with other files than those this page came from. */
let changed = () => {}
/** @param {() => void} hears */
export const onOtherFiles = (hears) => { changed = hears }

/** Whether the server writes down what the owner says: only one without a speech program says that it doesn't. */
let writes = true
export const writesSpeech = () => writes

/**
 * The text of each route's last answer, with its address and the server's tag: in this page's memory alone, so none
 * outlives it.
 * @type {Map<string, { address: string, tag: string, text: string }>}
 */
const held = new Map()

/**
 * The answer of a route; it throws when there is none in time. One that comes while he presses something waits until he
 * lets go. Each read gives an object of its own, also where nothing
 * changed: another one tells its callers that they read again. A browser whose sign-in ended loads the page anew, which
 * then shows the door.
 * @template {keyof Routes} R
 * @param {R} route
 * @param {AbortSignal} signal
 * @param {Record<string, string>} [fields] of its ask
 * @param {number} [within] how long it may take
 * @returns {Promise<Routes[R]>}
 */
export async function read(route, signal, fields = {}, within = ANSWER_MS) {
  const query = `${new URLSearchParams(fields)}`
  const address = `/answers/${route}${query && `?${query}`}`
  const last = held.get(route)
  const same = last?.address === address ? last : undefined
  const answer = await fetch(address, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(within)]),
    ...(same && { headers: { 'If-None-Match': same.tag } }),
  })
  if (answer.status === 403) {
    held.clear()
    location.reload()
  }
  const unchanged = same && answer.status === 304
  if (!answer.ok && !unchanged) throw new Error(`${route}: ${answer.status}`)
  const sum = answer.headers.get('page-sum')
  first ??= sum
  if (sum !== null && sum !== first) changed()
  writes = answer.headers.get('speech') !== 'none'
  const tag = answer.headers.get('etag')
  const text = unchanged ? same.text : await answer.text()
  if (tag && !unchanged) held.set(route, { address, tag, text })
  await lifted()
  return JSON.parse(text)
}

/**
 * One thing that is read whenever it changed. A read on its way stays, since one that hangs would else begin again at each
 * change and never end; what changed meanwhile is read after it. One without an answer goes out again by itself.
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} ask
 * @param {(answer: T) => void} came
 * @param {() => void} [lost] hears of each ask that got no answer
 */
export function reading(ask, came, lost = () => {}) {
  /** @type {AbortController | undefined} */
  let mine
  let more = false
  let wake = () => {}

  /** @param {AbortSignal} signal */
  async function run(signal) {
    do {
      more = false
      const answer = await ask(signal).then((answer) => ({ answer }), () => null)
      if (signal.aborted) return
      if (answer) came(answer.answer)
      else {
        lost()
        await new Promise((/** @type {(_: void) => void} */ done) => {
          const timer = setTimeout(done, AGAIN_MS)
          wake = () => {
            clearTimeout(timer)
            done()
          }
        })
        if (signal.aborted) return
        more = true
      }
    } while (more)
    mine = undefined
  }

  return {
    /** Reads it, now or once the read on its way has ended. */
    again() {
      if (mine) {
        more = true
        return wake()
      }
      mine = new AbortController()
      void run(mine.signal)
    },
    stop() {
      mine?.abort()
      mine = undefined
      wake()
    },
    /** Whether it is being read. */
    busy: () => !!mine,
  }
}

/** A moment as the daemon reads it: to the second and with its offset, never with a Z. @param {string | number} at */
export const moment = (at) => new Date(at).toISOString().replace(/\.\d+Z$/, '+00:00')

/** The plan of a task, its done rows too. @param {string} task @param {AbortSignal} signal */
export const plan = (task, signal) => read('page.rows', signal, { task })

/** What was done in a task, below `before` where that is given. @param {string} task @param {string | undefined} before @param {AbortSignal} signal */
export const history = (task, before, signal) => read('page.history', signal, { task, ...(before && { before }) })

/** The deployments of a task. @param {string} task @param {AbortSignal} signal */
export const deploys = (task, signal) => read('page.deploys', signal, { task })

/** How far back the messages between members are read. */
const LATELY_MS = 30 * 60_000

/**
 * The open asks and the messages of the last half hour, with the moment it began. Of the messages only those after the
 * last that `held` has are asked for.
 * @param {AbortSignal} signal
 * @param {Moves | null} [held] the answer before
 * @returns {Promise<Moves & { since: string }>}
 */
export async function lately(signal, held) {
  const from = Date.now() - LATELY_MS
  const since = moment(from)
  // Behind an answer that was cut short some may be missing.
  const kept = held && !held.more ? held.messages.filter(({ at }) => Date.parse(at) >= from) : []
  const last = kept.at(-1)
  const next = await read('msg.traffic', signal, last ? { after: last.id } : { since })
  return { ...next, messages: [...kept, ...next.messages], since }
}

/**
 * What was said about a task, the newest first.
 * @param {string} task
 * @param {string | undefined} before the place below which the answer starts
 * @param {AbortSignal} signal
 */
export const said = (task, before, signal) =>
  read('page.talk', signal, { task, ...(before && { before }) })

/**
 * The marks as soon as one differs from those held, or the same ones when the server's wait ends.
 * @param {Marks | undefined} held
 * @param {AbortSignal} signal
 * @returns {Promise<Marks>}
 */
export function follow(held, signal) {
  const fields = Object.fromEntries(Object.entries(held ?? {}).map(([mark, at]) => [mark, `${at}`]))
  return read('page.follow', signal, fields, LONGEST_WAIT_MS)
}

/**
 * What changed of `topics` since `held`, as soon as something did, or nothing when the server's wait ends; the whole of
 * each that is not held.
 * @param {StreamTopic[]} topics
 * @param {Held | undefined} held
 * @param {AbortSignal} signal
 * @param {boolean} anew whether it has to be worked out after this ask; it then comes at once, also without a change
 */
export const stream = (topics, held, signal, anew) =>
  /** @type {Promise<Changes>} */ (read('page.stream', signal, {
    topics: topics.join(),
    by_topic: 'true',
    ...(held && { started: held.started, change: `${held.change}`, of: held.topics.join() }),
    ...(anew && { anew: 'true' }),
    // The whole comes at once.
  }, !anew && topics.every((topic) => held?.topics.includes(topic)) ? LONGEST_WAIT_MS : ANSWER_MS))
