// The pieces of a task on its card: who has one, and those that are done.

import { el } from '../dom.js'
import { nameOf } from '../named.js'
import { plan, reading } from '../source.js'
import { fold } from './tile.js'

/** @import { Row } from '../answers.js' */

/** Who has a piece, or what it waits for. @param {Row} row */
export const state = ({ owners, free_for, on_hold }) =>
  [...owners.map(nameOf), ...(on_hold ? [`on hold: ${on_hold}`] : []), ...(free_for ? [`free for a ${nameOf(free_for)}`] : [])].join(', ') || 'nobody'

/** The pieces that are done, read once the fold is open. */
export function finished() {
  const all = fold()
  /** Whose they are, and how many. @type {{ task: string, done: number } | undefined} */
  let of
  /** For how many the names here were read; none while none stand. @type {number | undefined} */
  let stands
  /** @param {HTMLElement} lines */
  const put = (lines) => all.fill(`${of?.done} done`, [lines])
  const reads = reading(async (signal) => {
    const { task, done } = /** @type {NonNullable<typeof of>} */ (of)
    return { done, ...(await plan(task, signal)) }
  }, ({ done, rows }) => {
    const names = rows.filter((row) => row.state === 'done').map((row) => el('li', '', row.label ?? row.id ?? 'A piece hidden on this page'))
    put(el('ul', 'pieces', ...names))
    stands = done
  }, () => {
    if (stands === undefined) put(el('p', 'quiet', 'The plan can’t be read right now.'))
  })
  function draw() {
    if (!all.place.open) reads.stop()
    else if (of && stands !== of.done) reads.again()
  }
  all.place.addEventListener('toggle', draw)
  return {
    place: all.place,
    /** @param {string} task @param {number} done */
    show(task, done) {
      if (of?.task !== task) {
        this.clear()
        all.place.open = false
      }
      const moved = of?.done !== done
      of = { task, done }
      if (all.place.open) return void (moved && draw())
      if (!moved) return
      stands = undefined
      all.fill(`${done} done`, done ? [el('p', 'quiet', 'Reading the plan…')] : [])
    },
    clear() {
      reads.stop()
      of = stands = undefined
      all.fill('', [])
    },
  }
}
