// The orbits: each is a priority, and what another orbit for a task would change.

/** @import { Orbit, Task, Tasks } from './answers.js' */

/** Every orbit with its name, the most urgent first. A task on none is not placed yet. */
export const ORBITS = /** @type {const} */ ([
  ['now', 'Now'],
  ['next', 'Next'],
  ['later', 'Later'],
])

/**
 * A task on its way to another orbit. It is over with `left`, or once the tasks are read after `said`.
 * @typedef {{ to: Orbit | null, said: () => void, left: () => void }} Way said: the move was written down, or may have been; left: it was not
 */

/** Every task on its way, the latest last. @type {Map<string, Way>} */
const ways = new Map()
/** The ways that the next answer of the tasks ends. @type {Set<Way>} */
const written = new Set()
/** The tasks as they were read last. @type {Tasks | null | undefined} */
let known
/** @type {() => void} */
let changed = () => {}

/** @param {() => void} hear runs when a task begins a way, and when one ends before the tasks are read again */
export const onWay = (hear) => void (changed = hear)

/** @param {string} id @returns {Way | undefined} */
export const wayOf = (id) => ways.get(id)

/** Shows a task on another orbit from now on; a later way of the same task takes the place of this one. @param {string} id @param {Orbit | null} to */
export function moving(id, to) {
  /** @type {Way} */
  const way = {
    to,
    said() {
      written.add(way)
      // The answer may have come before the word that it was written down.
      if (known?.tasks.some((task) => task.id === id && task.orbit === to)) way.left()
    },
    left() {
      if (ways.get(id) !== way) return
      ways.delete(id)
      changed()
    },
  }
  ways.delete(id)
  ways.set(id, way)
  changed()
  return way
}

/** Tasks read after a move was written down say themselves where it stands. @param {Tasks | null | undefined} tasks */
export function arrived(tasks) {
  if (tasks === known) return
  known = tasks
  for (const [id, way] of ways) if (!tasks || written.has(way)) ways.delete(id)
  written.clear()
}

/**
 * The tasks with each one on its way where it goes: it comes last on its orbit.
 * @param {Task[]} tasks in their order
 */
export function after(tasks) {
  if (!ways.size) return tasks
  const stay = tasks.filter((task) => !ways.has(task.id))
  const moved = [...ways].flatMap(([id, { to }]) => {
    const task = tasks.find((one) => one.id === id)
    return task ? [{ ...task, orbit: to }] : []
  })
  const all = [...stay, ...moved]
  return [...ORBITS.map(([orbit]) => orbit), null].flatMap((orbit) => all.filter((task) => task.orbit === orbit))
}

/**
 * Each member's first task: the first in this order with an open row of theirs.
 * @param {Task[]} tasks
 * @returns {Map<string, Task>}
 */
export function firstTasks(tasks) {
  const first = new Map()
  for (const task of tasks) {
    for (const owner of task.rows.flatMap((row) => row.owners)) if (!first.has(owner)) first.set(owner, task)
  }
  return first
}
