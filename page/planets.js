// The kinds of planets, and which one a task is.

export const KINDS = /** @type {const} */ ([
  'gas', 'ice', 'cracked', 'ocean', 'violet', 'geode', 'craters', 'desert', 'stripes', 'halves', 'rivers', 'scales',
  'crown', 'storm', 'spots', 'sash', 'bubble', 'magma', 'veins', 'halo', 'hoop', 'cross', 'beads', 'disc', 'rubble',
  'mother', 'three', 'swarm', 'double', 'snowman', 'bridge', 'crystal', 'shattered', 'split', 'lump', 'lens',
  'hollow', 'comet', 'spikes', 'cubes',
])

/** @typedef {(typeof KINDS)[number]} Kind */

const KEPT = 'planets'

/** What this browser has given out: a task keeps its planet for good. @type {Map<string, Kind>} */
const given = new Map()
try {
  for (const [id, one] of Object.entries(JSON.parse(localStorage.getItem(KEPT) ?? '{}')))
    if (KINDS.includes(/** @type {Kind} */ (one))) given.set(id, /** @type {Kind} */ (one))
} catch {
  // What can't be read is given out anew.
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
  try {
    localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(given)))
  } catch {
    // Without a store they hold until the page is closed.
  }
}

/** The kind of a task's planet. @param {string} id */
export const kind = (id) => given.get(id) ?? KINDS[first(id)]
