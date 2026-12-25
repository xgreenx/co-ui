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

/** Gives each of those that are seen together a planet of its own, as long as there are enough kinds. @param {string[]} ids */
export function settle(ids) {
  /** @type {Set<Kind>} */
  const taken = new Set()
  const homeless = []
  for (const id of [...ids].sort()) {
    const one = given.get(id)
    if (one && !taken.has(one)) taken.add(one)
    else homeless.push(id)
  }
  for (const id of homeless) {
    if (taken.size === KINDS.length) taken.clear()
    let at = first(id)
    while (taken.has(KINDS[at])) at = (at + 1) % KINDS.length
    given.set(id, KINDS[at])
    taken.add(KINDS[at])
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
