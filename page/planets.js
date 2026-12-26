// The kinds of planets, and which one a task is.

export const KINDS = /** @type {const} */ ([
  'gas', 'ice', 'cracked', 'ocean', 'violet', 'geode', 'craters', 'desert', 'stripes', 'halves', 'rivers', 'scales',
  'crown', 'storm', 'spots', 'sash', 'bubble', 'magma', 'veins', 'halo', 'hoop', 'cross', 'beads', 'disc', 'rubble',
  'mother', 'three', 'swarm', 'double', 'snowman', 'bridge', 'crystal', 'shattered', 'split', 'lump', 'lens',
  'hollow', 'comet', 'spikes', 'cubes',
])

/** @typedef {(typeof KINDS)[number]} Kind */

const KEPT = 'planets'

/** Reads a JSON value from this browser's store; `null` when absent, broken, or unavailable. @param {string} key @returns {unknown} */
export function stored(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** Writes a JSON value to this browser's store, ignoring a full or closed store. @param {string} key @param {unknown} value */
export function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Without a store values hold until the page is closed.
  }
}

/** What this browser has given out: a task keeps its planet for good. @type {Map<string, Kind>} */
const given = new Map()
const kept = stored(KEPT)
if (kept && typeof kept === 'object')
  for (const [id, one] of Object.entries(kept))
    if (KINDS.includes(/** @type {Kind} */ (one))) given.set(id, /** @type {Kind} */ (one))

/** The number the company gives each open task: it picks the same planet on every device. @type {Map<string, number>} */
const numbers = new Map()

/** Takes the numbers of `tasks`; one without a number keeps what this browser gives it. @param {{ id: string, number?: number }[]} tasks */
export function numbered(tasks) {
  numbers.clear()
  for (const { id, number } of tasks) if (Number.isInteger(number)) numbers.set(id, /** @type {number} */ (number))
}

/** The company's number of a task; none where it gave none. @param {string} id */
export const numberOf = (id) => numbers.get(id)

/** The planet of a task's number; none for a task without one. @param {string} id */
function ofNumber(id) {
  const number = numbers.get(id)
  return number === undefined ? undefined : KINDS[number % KINDS.length]
}

/** Where the search for a task's planet begins: always at the same one, and near ids give no pattern. @param {string} id */
function first(id) {
  let mixed = 0x811c9dc5
  for (const letter of id) mixed = Math.imul(mixed ^ letter.charCodeAt(0), 0x01000193)
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x2c1b3c6d)
  return ((mixed ^ (mixed >>> 13)) >>> 0) % KINDS.length
}

/** Those that this page has shown, whose planet no longer changes under the eye. @type {Set<string>} */
const shown = new Set()

/**
 * Gives each of those that are seen together a planet of its own; of more than there are kinds, each kind is had by as
 * few as can be.
 * @param {string[]} ids
 */
export function settle(ids) {
  const most = Math.ceil(ids.length / KINDS.length)
  const had = new Map(KINDS.map((kind) => [kind, 0]))
  const held = (/** @type {Kind} */ kind) => had.get(kind) ?? 0
  const take = (/** @type {Kind} */ kind) => had.set(kind, held(kind) + 1)
  const homeless = []
  // What is shown already comes first, so that a new one gives way to it.
  for (const id of [...ids].sort((a, b) => Number(shown.has(b)) - Number(shown.has(a)) || (a < b ? -1 : 1))) {
    const own = ofNumber(id)
    if (own) {
      take(own)
      continue
    }
    const one = given.get(id)
    if (one && (shown.has(id) || held(one) < most)) take(one)
    else homeless.push(id)
    shown.add(id)
  }
  for (const id of homeless) {
    const least = Math.min(...had.values())
    let at = first(id)
    while (held(KINDS[at]) > least) at = (at + 1) % KINDS.length
    given.set(id, KINDS[at])
    take(KINDS[at])
  }
  if (!homeless.length) return
  store(KEPT, Object.fromEntries(given))
}

/** The kind of a task's planet. @param {string} id */
export const kind = (id) => ofNumber(id) ?? given.get(id) ?? KINDS[first(id)]
