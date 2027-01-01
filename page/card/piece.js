// A piece of a task as its card tells it: by its row of the plan alone, so that nothing of the whole task is taken for its own.

import { called } from '../dom.js'

/** @import { PlanRow, Task, TaskPr } from '../answers.js' */

/** @typedef {{ name: string, words: string | null, points: number | null, done: boolean, hold: string | null, waits: string[], prs: TaskPr[] }} Piece `words`: what its row says beyond its name; `hold`: why it is on hold; `waits`: the open pieces that come first */

/** @param {Pick<PlanRow, 'state'>} row */
const open = ({ state }) => state === 'waiting' || state === 'held'

/** The piece of this name; none where the plan has it not, or dropped it. @param {Task} task @param {PlanRow[]} rows all of its plan @param {string} id @param {Task[]} [tasks] those whose names are known @returns {Piece | undefined} */
export function pieceIn(task, rows, id, tasks = []) {
  const row = rows.find((one) => one.id === id)
  if (!row || row.state === 'dropped') return undefined
  const { label, text, points = null, state, after, elsewhere } = row
  const done = state === 'done'
  return {
    name: label ?? id,
    words: text && text !== label ? text : null,
    points,
    done,
    hold: task.rows.find((one) => one.id === id)?.on_hold ?? null,
    waits: done ? [] : [
      ...rows.filter((one) => one.id !== null && after.includes(one.id) && open(one)).map((one) => one.label ?? `${one.id}`),
      ...elsewhere.filter(open).map((one) => `${one.row} of ${called(tasks.find((other) => other.id === one.task) ?? { id: one.task, title: null })}`),
    ],
    prs: task.prs.filter((pr) => pr.rows?.includes(id)),
  }
}
