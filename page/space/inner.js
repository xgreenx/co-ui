// The inside of a big task: its pieces as planets round the task, by the same rules as the tasks round the company.
// Inmost what is under way or can begin, further out what waits for another piece, outmost what is finished.

import { called } from '../dom.js'
import { asksOf } from '../waiting.js'

/** @import { Orbit, Parts, PlanRow, Task } from '../answers.js' */

/** From so many pieces, done or open, a task is a system of its own: a press flies into it. */
const BIG = 2

/** @param {Task} task */
export const big = ({ filled }) => (filled?.all ?? 0) >= BIG

/** What stands between a task's id and its piece's in the id of a planet. */
const OF = '/'

/** The task and the piece that a planet inside stands for. @param {string} id */
export function pieceOf(id) {
  const at = id.indexOf(OF)
  return at < 0 ? undefined : { task: id.slice(0, at), piece: id.slice(at + OF.length) }
}

/** The pieces that are not finished. @param {PlanRow[]} rows */
const open = (rows) => rows.filter(({ state }) => state === 'waiting' || state === 'held')

/** Whether a piece comes after one that is still open, here or in another task. @param {PlanRow} row @param {Set<string | null>} ahead */
const blocked = ({ after, elsewhere }, ahead) =>
  after.some((id) => ahead.has(id)) || elsewhere.some(({ state }) => state === 'waiting' || state === 'held')

/**
 * The pieces of `task` as tasks of their own. A dropped one is left out.
 * @param {Task} task @param {PlanRow[]} rows all of its plan @returns {Task[]}
 */
export function inner(task, rows) {
  const ahead = new Set(open(rows).map(({ id }) => id))
  return rows.flatMap((row, i) => {
    if (row.state === 'dropped') return []
    const done = row.state === 'done'
    /** @type {Orbit} */
    const orbit = done ? 'later' : blocked(row, ahead) ? 'next' : 'now'
    const { id, label, owners, taken } = row
    const own = task.rows.find((one) => one.id !== null && one.id === id)
    return [{
      ...task,
      id: `${task.id}${OF}${id ?? `row ${i + 1}`}`,
      title: label ?? id ?? 'A piece not shown here',
      number: undefined,
      goal: null,
      step: done ? 'done' : 'execution',
      paused: own?.on_hold ? task.last : null,
      orbit,
      placed: null,
      rows: done ? [] : [own ?? { id, label, says: null, owners, taken, written: null, free_for: null, on_hold: null }],
      filled: { done: done ? 1 : 0, all: 1 },
      prs: [],
      decisions: [],
      blockers: [],
    }]
  })
}

/**
 * Shows the company's tasks or the pieces of one of them in `space`, which knows neither from the other.
 * @param {object} does
 * @param {(parts: Parts) => void} does.show the planets to show, and what is their sun
 * @param {(task: string) => Promise<PlanRow[] | null>} does.read all rows of a task's plan
 * @param {(task: string, page?: 'needs') => void} does.open the card of a task
 * @param {(task: string) => void} [does.went] he goes into a task
 * @param {() => void} [does.returned] the task he was in can't be shown again
 * @param {(task?: string) => void} [does.comes] whose pieces are on their way, or none's
 * @param {string} [does.into] the task he was in before the page loaded anew
 */
export function systems({ show, read, open, went, returned, comes, into }) {
  /** @type {Parts | undefined} */
  let company
  /** The task whose inside is shown, or was asked for last. @type {string | undefined} */
  let inside
  /** @type {PlanRow[] | undefined} */
  let rows

  const tell = () => comes?.(rows ? undefined : inside)

  function draw() {
    tell()
    if (!company) return
    const task = company.tasks?.tasks.find(({ id }) => id === inside)
    if (!task || !rows) return show(company)
    const asks = asksOf(company.waits, task.id)
    const sun = { asks, says: called(task), pieces: task.filled?.all ?? 0, press: () => open(task.id, asks ? 'needs' : undefined) }
    show({ ...company, mail: null, system: task.id, sun, tasks: { tasks: inner(task, rows), unread: 0 } })
  }
  /** @param {string} id @param {boolean} [again] he was in it already */
  async function enter(id, again) {
    inside = id
    rows = undefined
    tell()
    const came = await read(id)
    // He may have gone elsewhere while they came.
    if (inside !== id) return
    if (!came) {
      inside = undefined
      tell()
      return again ? returned?.() : open(id)
    }
    rows = came
    went?.(id)
    draw()
  }
  return {
    /** @param {Parts} parts */
    async update(parts) {
      const same = company?.tasks === parts.tasks
      company = parts
      const task = inside
      if (task && !parts.tasks?.tasks.some(({ id }) => id === task)) inside = rows = undefined
      else if (task && rows && !same) {
        const came = await read(task)
        if (inside === task && came) rows = came
      }
      draw()
      if (!into || !parts.tasks) return
      const was = parts.tasks.tasks.find(({ id }) => id === into)
      into = undefined
      if (was && big(was)) await enter(was.id, true)
      else returned?.()
    },
    /** A press or Enter on a planet; with a page, on the sign at it. @param {string} id @param {'needs'} [page] */
    async press(id, page) {
      const piece = pieceOf(id)
      if (piece) return open(piece.task)
      const task = company?.tasks?.tasks.find((one) => one.id === id)
      if (!task || !big(task) || page) return open(id, page)
      // They are on their way already.
      if (inside === id) return
      await enter(id)
    },
    inside: () => inside !== undefined,
    /** Back to the company; whether there was a way out. */
    out() {
      const was = inside !== undefined
      inside = rows = into = undefined
      if (was) draw()
      return was
    },
  }
}
