// A task as a planet: whether it moves, and what it says to a voice.

import { called, el } from '../dom.js'
import { nameOf } from '../named.js'
import { ORBITS } from '../orbits.js'

/** @import { Task } from '../answers.js' */

/** @param {Task} task */
const people = (task) => [...new Set(task.rows.flatMap((row) => row.owners))]

/**
 * @param {Task} task
 * @param {number} asks how many of it wait on the owner
 */
function tone(task, asks) {
  if (!task.filled) return 'pending'
  if (task.filled.done >= task.filled.all) return 'idle'
  if (task.prs.some((pr) => pr.move === 'reviewers')) return 'review'
  return !asks && !task.prs.length && !people(task).length ? 'stale' : 'work'
}

/** Whether somebody is on it, or it moves some other way. @param {Task} task @param {number} asks */
export const awake = (task, asks) => ['work', 'review'].includes(tone(task, asks))

/** How many of its rows are done, none without a plan. @param {Task} task */
const part = ({ filled }) => (filled ? filled.done / filled.all : undefined)

/**
 * The task in one sentence, for a voice.
 * @param {Task} task
 * @param {number} asks
 */
export function spoken(task, asks) {
  const names = people(task)
  const share = part(task)
  const orbit = ORBITS.find(([one]) => one === task.orbit)?.[1]
  return [
    called(task),
    share === undefined ? 'no plan to count' : `${Math.floor(share * 100)} percent done`,
    orbit ? `on ${orbit}` : 'not placed yet',
    ...(names.length ? [`on it: ${names.map(nameOf).join(', ')}`] : []),
    ...(asks ? [`${asks} ${asks === 1 ? 'waits' : 'wait'} on you`] : []),
  ].join(', ')
}
