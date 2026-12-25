// A task as a planet: whether it moves, and what is said of it in a line and to a voice.

import { called, el } from '../dom.js'
import { nameOf } from '../named.js'
import { ORBITS } from '../orbits.js'

/** @import { Step, Task } from '../answers.js' */

/** Where a task stands, in words. @type {Record<Step, string>} */
export const STEPS = {
  intake: 'Just came in',
  triage: 'Being sorted',
  discovery: 'Being looked into',
  clarification: 'Its questions come first',
  planning: 'Being planned',
  execution: 'Being built',
  knowledge: 'Being written up',
  learning: 'Being learned from',
  done: 'Done',
}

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
 * Whom it waits for or whether it moves, then its step.
 * @param {Task} task
 * @param {number} asks how many of it wait on the owner
 */
export function standing(task, asks) {
  const to = task.blockers.find((blocker) => blocker.to)?.to
  const now = task.paused ? 'Paused' : asks || to === 'owner' ? 'Waits for you' : to ? `Waits for ${nameOf(to)}` : awake(task, asks) ? 'At work' : 'At rest'
  return `${now} \u00b7 ${STEPS[task.step]}`
}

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
    STEPS[task.step].toLowerCase(),
    orbit ? `on ${orbit}` : 'not placed yet',
    ...(names.length ? [`on it: ${names.map(nameOf).join(', ')}`] : []),
    ...(asks ? [`${asks} ${asks === 1 ? 'waits' : 'wait'} on you`] : []),
  ].join(', ')
}
