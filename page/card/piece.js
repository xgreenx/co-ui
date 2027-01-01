// A piece of a task as its card tells it: by its row of the plan alone, so that nothing of the whole task is taken for its own.

import { called } from '../dom.js'
import { taskOf, unfinished } from '../parts.js'

/** @import { Parts, PlanRow, Task, TaskPr } from '../answers.js' */

/** @typedef {{ name: string, words: string | null, points: number | null, done: boolean, hold: string | null, waits: string[], prs: TaskPr[] }} Piece `words`: what its row says beyond its name; `hold`: why it is on hold; `waits`: the open pieces that come first */

/** The piece of this name; none where the plan has it not, or dropped it. @param {Task} task @param {PlanRow[]} rows all of its plan @param {string} id @param {Parts} [parts] where the names of other tasks are @returns {Piece | undefined} */
export function pieceIn(task, rows, id, parts = {}) {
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
      ...rows.filter((one) => one.id !== null && after.includes(one.id) && unfinished(one)).map((one) => one.label ?? `${one.id}`),
      ...elsewhere.filter(unfinished).map((one) => `${one.row} of ${called(taskOf(parts, one.task) ?? { id: one.task, title: null })}`),
    ],
    prs: task.prs.filter((pr) => pr.rows?.includes(id)),
  }
}
