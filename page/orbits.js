// The orbits: each is a priority, and what another orbit for a task would change.

/** @import { Orbit, Task, Tasks } from './answers.js' */

/** Every orbit with its name, the most urgent first. A task on none is not placed yet. */
export const ORBITS = /** @type {const} */ ([
  ['now', 'Now'],
  ['next', 'Next'],
  ['later', 'Later'],
])

/**
 * The tasks as they would stand after these moves: a moved task comes last on its orbit.
 * @param {Task[]} tasks in their order
 * @param {ReadonlyMap<string, Orbit | null>} moves by task, the latest last
 */
export function after(tasks, moves) {
  const stay = tasks.filter((task) => !moves.has(task.id))
  const moved = [...moves].flatMap(([id, orbit]) => {
    const task = tasks.find((one) => one.id === id)
    return task ? [{ ...task, orbit }] : []
  })
  const all = [...stay, ...moved]
  return [...ORBITS.map(([orbit]) => orbit), null].flatMap((orbit) => all.filter((task) => task.orbit === orbit))
}

/** @typedef {{ id: string, to: Orbit | null }} Moving a task on its way to another orbit */

/** The tasks on their way to another orbit, the same for all that show them. Each has one move, the latest. */
export function underWay() {
  /** By task, the latest last. @type {Map<string, Moving>} */
  const moves = new Map()
  /** Those that were written down, or may have been, since the tasks were last read. @type {Set<Moving>} */
  const written = new Set()
  /** @type {Set<() => void>} */
  const follows = new Set()
  /** @type {Tasks | null | undefined} */
  let read
  const tell = () => { for (const hears of follows) hears() }

  /** The task is where the answers have it. A later move of the same task stands. @param {Moving} move */
  function drop(move) {
    if (moves.get(move.id) !== move) return
    moves.delete(move.id)
    tell()
  }

  return {
    /** @param {string} id @returns {Moving | undefined} */
    of: (id) => moves.get(id),
    /** The tasks as they stand with these moves. @param {Task[]} tasks */
    after: (tasks) => (moves.size ? after(tasks, new Map([...moves].map(([id, { to }]) => [id, to]))) : tasks),
    /** @param {string} id @param {Orbit | null} to */
    start(id, to) {
      const move = { id, to }
      moves.delete(id)
      moves.set(id, move)
      tell()
      return move
    },
    /** Tasks read after this say themselves where it stands; those that came before may have it already. @param {Moving} move */
    written(move) {
      written.add(move)
      if (read?.tasks.find(({ id }) => id === move.id)?.orbit === move.to) drop(move)
    },
    drop,
    /** Hears what was read, before any that shows it. @param {Tasks | null | undefined} tasks none when they may no longer be shown */
    read(tasks) {
      if (!tasks) moves.clear()
      else if (tasks !== read) for (const move of written) if (moves.get(move.id) === move) moves.delete(move.id)
      if (tasks !== read) written.clear()
      read = tasks
    },
    /** @param {() => void} hears of each move that begins or is dropped @param {AbortSignal} [until] */
    follow(hears, until) {
      follows.add(hears)
      until?.addEventListener('abort', () => follows.delete(hears))
    },
  }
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
