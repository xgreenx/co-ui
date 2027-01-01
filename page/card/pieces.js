// The pieces of a task on its card: who has one, and those that are done.

import { el } from '../dom.js'
import { nameOf } from '../named.js'
import { some } from '../parts.js'
import { plan, reading } from '../source.js'
import { fold, part } from './tile.js'

/** @import { PlanRow, Row, Task } from '../answers.js' */
/** @import { tile } from './tile.js' */

/** Who has a piece, or what it waits for. @param {Row} row */
const state = ({ owners, free_for, on_hold }) =>
  [...owners.map(nameOf), ...(on_hold ? [`on hold: ${on_hold}`] : []), ...(free_for ? [`free for a ${nameOf(free_for)}`] : [])].join(', ') || 'nobody'

/** The pieces that are done, read once the fold is open. */
function finished() {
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

/** @param {Row} row */
export const pieceName = (row) => row.label ?? row.id ?? 'A piece hidden on this page'

/** The points of so many pieces, `without` of which say none, so that there are more; nothing where no piece says any. @param {number} pieces @param {number} [points] @param {number} [without] */
const worth = (pieces, points = 0, without = pieces) => (pieces <= without ? '' : without ? `, ${points}+ points` : `, ${some(points, 'point')}`)

/** What is open and what is done. @param {ReturnType<typeof tile>} pieces */
export function listing(pieces) {
  const rows = part('Open', 'rows')
  /** Says that more of the pieces is on its way, on a line that is there anyway. */
  const reading = el('small', 'quiet')
  reading.role = 'status'
  rows.place.querySelector('h3')?.append(reading)
  const done = finished()
  /** How many say no points, where the sums leave them out. */
  const unsaid = el('p', 'quiet', '')
  /** All that the label of each row says. @type {Map<string | null, string | null>} */
  let texts = new Map()
  /** The rows that are open to be read. @type {Set<string | null>} */
  const unfolded = new Set()
  let drawPieces = () => {}
  return {
    page: [unsaid, rows.place, done.place],
    /** Another task stands on the card: none of its pieces is unfolded. */
    fold: () => unfolded.clear(),
    /** Its plan is on the way. */
    another() {
      texts = new Map()
      reading.textContent = 'Reading what each one says…'
    },
    /** The plan was read. @param {PlanRow[]} rows */
    read(rows) {
      texts = new Map(rows.map((row) => [row.id, row.text]))
      reading.textContent = ''
      drawPieces()
    },
    /** The plan didn't come. */
    lost() {
      if (!texts.size) reading.textContent = 'What each one says can’t be read right now.'
    },
    /** @param {Task} task */
    show(task) {
      const { points, rows: { length: open } } = task
      const ended = task.filled?.done ?? 0
      pieces.fill(
        el('p', '', el('b', '', `${open}`), ' open', el('small', '', worth(open, points?.open, points?.open_without))),
        el('p', 'quiet', `${ended} done${worth(ended, points?.done, points?.done_without)}`),
      )
      const none = [
        ...(points?.open_without && open > points.open_without ? [`${points.open_without} open`] : []),
        ...(points?.done_without && ended > points.done_without ? [`${points.done_without} done`] : []),
      ]
      unsaid.textContent = none.length ? `Without points, so in no sum: ${none.join(', ')}.` : ''
      unsaid.hidden = !none.length
      drawPieces = () => rows.fill(open ? [el('ul', 'pieces', ...task.rows.map((row) => el('li', '', piece(row), el('span', 'quiet', state(row)))))] : [])
      /** The name of a piece with the sentence on it; behind a press all that the plan says. @param {Row} row */
      const piece = (row) => {
        const name = [el('span', '', pieceName(row)), ...(row.says ? [el('small', '', row.says)] : [])]
        const text = texts.get(row.id)
        if (!text || text.length <= pieceName(row).length + (row.says?.length ?? 0) + 2) return el('div', '', ...name)
        const all = el('details', '', el('summary', '', el('div', '', ...name)), el('p', '', text))
        all.open = unfolded.has(row.id)
        all.addEventListener('toggle', () => (all.open ? unfolded.add(row.id) : unfolded.delete(row.id)))
        return all
      }
      drawPieces()
      done.show(task.id, ended)
    },
    clear: done.clear,
  }
}
