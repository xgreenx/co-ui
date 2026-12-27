// The only file that sends what the owner presses or says, and the files that go with it.

import { keeps } from './fresh.js'
import { answered, unanswered } from './stumble.js'

/** A press is answered before its act ends, but GitHub is read first, for a list item by item; the server waits 60 s. */
const PRESS_MS = 65_000
/** Where the pass stays that goes with each press. */
const PRESS = 'press'

/** How many presses and files are on their way, from the click to the answer: the passkey is asked for in between. */
let going = 0
keeps(() => going > 0)
/** @template T @param {() => Promise<T>} sends @returns {Promise<T>} */
async function counted(sends) {
  going++
  try {
    return await sends()
  } finally {
    going--
  }
}

/** @import { AskedWord, Switched, Switching, DockerAsked, DockerWish, Freeing, ListSent, Measuring, Press, PressedList, Picked, Refused, SaidWord, Sent, Stand, Stored, Word, WordSent } from './answers.js' */

/**
 * Sends `sent` to `path` with the browser's pass.
 * @param {string} path
 * @param {Sent} sent
 * @param {string} [signed] what his passkey says to it
 */
function posted(path, sent, signed) {
  // From the request to its answer: the wait for the passkey stands before it.
  const since = performance.now()
  return fetch(path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'press-pass': localStorage.getItem(PRESS) ?? '',
      ...(signed ? { 'press-signed': signed } : {}),
    },
    body: JSON.stringify(sent),
    signal: AbortSignal.timeout(PRESS_MS),
  }).then(
    (answer) => {
      // Who has to sign in anew is sent to the door.
      if (!answer.ok && answer.status !== 403) unanswered(sent, answer.status === 400 ? 'unfit' : 'unserved')
      return answer
    },
    (failed) => {
      unanswered(sent, failed.name === 'TimeoutError' ? 'late' : 'lost')
      throw failed
    },
  ).finally(() => answered(sent.send, performance.now() - since))
}

/** What stands in place of an answer where the server could not read what came: it took nothing. */
const UNFIT = { refused: 'Our tool could not read what this page sent, so nothing went out.' }

/** Sends what the owner presses, and gives the answer; it throws when there is none. A browser whose pass is gone signs in anew. @type {(...sent: Parameters<typeof posted>) => Promise<any>} */
async function post(...sent) {
  const answer = await posted(...sent)
  if (answer.status === 403) location.replace('/door.html')
  if (!answer.ok) throw new Error(`press: ${answer.status}`, { cause: answer.status })
  return answer.json()
}

/** What signs the presses, loaded for the first one that takes the passkey. @type {Promise<ReturnType<typeof import('./passkey.js').touches>> | undefined} */
let touch
const signs = () =>
  (touch ??= import('./passkey.js').then(
    ({ touches }) => touches((sent) => post('/press/challenge', sent)),
    (failed) => {
      touch = undefined
      throw failed
    },
  ))

/** Gets ready for a press that takes the passkey over the internet, for as long as its button is `there`. @param {Sent} sent @param {() => boolean} there */
export const expectPress = (sent, there) => void signs().then((touch) => touch.expect(sent, there), () => {})

/** @param {Sent} sent @param {boolean} [passkey] whether it takes the passkey over the internet */
const send = (sent, passkey = false) =>
  counted(async () => {
    try {
      const signed = passkey ? await (await signs()).of(sent) : ''
      return signed === null ? { refused: 'your passkey was not shown' } : await post('/press', sent, signed)
    } catch (failed) {
      if (failed instanceof Error && failed.cause === 400) return UNFIT
      throw failed
    }
  })

/**
 * One button; the answer says where it stands then.
 * @param {Press} press
 * @param {boolean} passkey
 * @returns {Promise<Stand | Refused>}
 */
export const press = (press, passkey) => send({ send: 'press', ...press }, passkey)

/** Takes the press on an item back while it waits. It starts nothing, so it takes no passkey. @param {number} item @returns {Promise<Stand | Refused>} */
export const takeBack = (item) => send({ send: 'take_back', item })

/**
 * Several at once, or how a list that stopped goes on.
 * @param {ListSent} sent
 * @param {boolean} passkey
 * @returns {Promise<PressedList | Refused>}
 */
export const pressList = (sent, passkey) => send(sent, passkey)

/** Deletes the kinds with these marks from the disk. @param {string[]} marks @returns {Promise<Freeing | Refused>} */
export const freeDisk = (marks) => send({ send: 'free_disk', marks })

/** Has the disk measured anew. @returns {Promise<Measuring | Refused>} */
export const measureDisk = () => send({ send: 'measure_disk' })

/** @param {DockerWish['wish']} wish @returns {Promise<DockerAsked | Refused>} */
export const wishDocker = (wish) => send({ send: 'docker', wish })

/** What turns merging by itself `to`. @param {Switching['switch']} to @returns {Sent} */
const switching = (to) => ({ send: 'self_merge', switch: to })

/** Turns merging by itself on, which takes the passkey over the internet, or off. @param {Switching['switch']} to @returns {Promise<Switched | Refused>} */
export const switchMerges = (to) => send(switching(to), to === 'on')

/** Gets ready to turn it on. */
export const expectMerges = () => expectPress(switching('on'), () => !!document.querySelector('#self-merge[data-to="on"]')?.getClientRects().length)

/**
 * The sentence of a word. It goes as a body: an address is kept in more places than the owner's words belong in.
 * @param {Word} word @param {Picked[]} [files] that go with it
 * @returns {Promise<AskedWord>}
 */
export const askWord = (word, files = []) => send({ send: 'ask', word, ...(files.length ? { files } : {}) })

/** The owner's word, with the mark of its sentence. @param {WordSent} sent @returns {Promise<SaidWord>} */
export const say = (sent) => send({ send: 'word', ...sent })

/**
 * How far he has seen the talk of a task, or that at one row of its plan: `place` is that of its newest entry. He only reads, so nothing sends him to the door.
 * @param {string} task @param {string} place @param {string} [row]
 */
export async function seen(task, place, row) {
  const { ok, status } = await posted('/press', { send: 'seen', task, ...(row && { row }), place })
  if (!ok) throw new Error(`seen: ${status}`)
}

/** A file may take minutes over a phone; the server waits ten. */
const FILE_MS = 600_000
/** Why the server keeps none, by its answer. @type {Record<number, string>} */
const NOT_KEPT = { 503: 'Other files are still uploading. Try again in a moment.', 507: 'There is no room for it now.' }

/**
 * Has the server keep a file for a word; it throws when it did not arrive.
 * @param {File} file @param {AbortSignal} signal
 * @returns {Promise<Stored | Refused>}
 */
export async function keep(file, signal) {
  const answer = await counted(() =>
    fetch('/files', {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream', 'press-pass': localStorage.getItem(PRESS) ?? '' },
      body: file,
      signal: AbortSignal.any([signal, AbortSignal.timeout(FILE_MS)]),
    }),
  )
  if (answer.status === 403) location.replace('/door.html')
  const refused = NOT_KEPT[answer.status]
  if (refused) return { refused }
  if (!answer.ok) throw new Error(`files: ${answer.status}`)
  return answer.json()
}

/** A file that went with a word or an answer. @param {string} sum */
export async function bytes(sum) {
  const answer = await fetch(`/files/${sum}`, { signal: AbortSignal.timeout(FILE_MS) })
  if (answer.status === 403) location.reload()
  if (!answer.ok) throw new Error(`files: ${answer.status}`)
  return answer.blob()
}
