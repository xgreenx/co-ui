// What waits on the owner, one question after another: the stops of that walk.

import { missing, waiting } from './waiting.js'

/** @import { Parts } from './answers.js' */
/** @import { Wait } from './waiting.js' */

/** The last stop, for what belongs to no task that the page shows. */
export const REST = ''

/** Whether it belongs to no task that the page shows; while the tasks are read, one that names a task belongs to it. @param {Parts} parts */
export function loose({ tasks }) {
  const known = new Set(tasks?.tasks.map(({ id }) => id))
  return (/** @type {Wait} */ { task }) => !task || (tasks !== undefined && !known.has(task))
}

/** @typedef {{ at: string, key?: string, many: number }} Stop a question on the card of its task; or all without a task, on one card */

/**
 * The questions that wait, task after task in the order of his list, then the rest, where something is in it.
 * @param {Parts} parts
 * @returns {Stop[]}
 */
export function stops(parts) {
  const all = waiting(parts.waits)
  const apart = loose(parts)
  const tasks = new Set(all.flatMap((wait) => (wait.task && !apart(wait) ? [wait.task] : [])))
  const many = all.filter(apart).length + (parts.waits?.hidden ?? 0)
  return [
    ...[...tasks].flatMap((at) => all.filter(({ task }) => task === at).map(({ key }) => ({ at, key, many: 1 }))),
    ...(many || missing(parts.waits).length ? [{ at: REST, many }] : []),
  ]
}

/**
 * The first question on the card after the one at `at`, or on the card before it; none past the ends.
 * @param {Stop[]} all @param {number} at @param {1 | -1} way @returns {Stop | undefined}
 */
export function nextCard(all, at, way) {
  const here = all[at]?.at
  const other = way > 0 ? all.slice(at + 1).find((one) => one.at !== here) : all.slice(0, at).findLast((one) => one.at !== here)
  return other && all.find((one) => one.at === other.at)
}
