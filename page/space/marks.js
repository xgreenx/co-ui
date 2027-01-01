// A red mark beside a planet: a plate that beats where something waits on the owner, a bare one where the task is blocked.

import { el } from '../dom.js'
import { within } from '../map/camera.js'
import { svg } from '../svg.js'

/** @import { Task } from '../answers.js' */
/** @import { Thing } from './hands.js' */
/** @import { Title } from './titles.js' */

/** @typedef {{ task: Task, asks: number, mark: HTMLElement }} Marked */

/** The side of a mark, px. */
const SIZE = 16
/** The least way from a planet's middle to its mark, px each way, and the gap between them. */
const LEAST = 4
const GAP = 1
/** Seconds from beat to beat, and how much the plate grows. */
const BEAT = 1.8
const GROWS = 0.2

export function mark() {
  const one = el('i', 'space-mark space-unseen', '!')
  one.role = 'img'
  one.hidden = true
  return one
}

/** Whether a mark stands beside the task's planet, and which. @param {Marked} of */
export function marked({ task, asks, mark }) {
  mark.ariaLabel = asks ? 'Waits for you' : 'Blocked'
  const hidden = !asks && !task.blockers.length
  // Written only where it changes: some rules of the page ask for it, and Safari takes long to look through them for many.
  if (mark.hidden !== hidden) mark.hidden = hidden
  mark.classList.toggle('space-asks', !!asks)
}

/** From a planet's middle to where its mark begins, px each way. @param {Thing} one */
const out = ({ px }) => Math.max(LEAST, px * Math.SQRT1_2) + GAP

/**
 * Where the marks in the picture stand: at their planet's upper left, so near that each is no other's.
 * @param {(Thing & Marked)[]} all @param {(one: Thing) => boolean} inside
 * @param {{ right: number, top: number }} view the edges that the mark of a planet in the picture stays within
 * @returns {Title[]}
 */
export const spots = (all, inside, { right, top }) =>
  all
    .filter(({ mark }) => !mark.hidden)
    .map((one) => {
      const at = { x: within(one.x - out(one), SIZE, right), y: within(one.y - 1, top + SIZE, Infinity), up: 1, side: -1 }
      return { element: one.mark, spots: inside(one) ? [at] : [], always: true }
    })

/** The sign of what he has not read. @param {number} count */
export function letter(count) {
  const one = svg('svg', { viewBox: '0 0 16 12', 'aria-hidden': 'true' }, svg('path', { d: 'M1 1h14v10H1zM1 1l7 6 7-6' }))
  const sign = el('i', 'space-mail space-unseen', one)
  sign.role = 'img'
  sign.ariaLabel = `${count} new to read`
  return sign
}

/** The sign that the pieces of a task are on their way. */
export function dots() {
  const sign = el('i', 'space-comes space-unseen', el('b', ''), el('b', ''), el('b', ''))
  sign.role = 'img'
  sign.ariaLabel = 'Its pieces are on their way'
  sign.hidden = true
  return sign
}

/**
 * Those signs stand at the lower left, that of the pieces in the letter's place.
 * @param {(Thing & { id: string, mail: HTMLElement | null })[]} all @param {(one: Thing) => boolean} inside
 * @param {{ task: string | undefined, sign: HTMLElement }} coming whose pieces are on their way @returns {Title[]}
 */
export const letters = (all, inside, { task, sign }) =>
  all.flatMap((one) => {
    const spots = inside(one) ? [{ x: one.x - out(one), y: one.y + 1, up: 0, side: -1 }] : []
    const comes = one.id === task
    return [
      ...(comes ? [{ element: sign, spots, always: true }] : []),
      ...(one.mail ? [{ element: one.mail, spots: comes ? [] : spots, always: true }] : []),
    ]
  })

/** Goes with the pictures of the space, so it asks for none of its own. @param {Marked[]} all @param {number} seconds */
export function beat(all, seconds) {
  const size = 1 + GROWS * Math.max(0, Math.sin((seconds / BEAT) * 2 * Math.PI))
  for (const { asks, mark } of all) if (asks) mark.style.setProperty('--beat', size.toFixed(2))
}
