// The table of all unfinished work, as co last told it, with how much work it is.

/** @import { Things } from './stream.js' */
/** @import { Table, TableRow, TableSum } from './answers.js' */

/** How much work `rows` are. @param {TableRow[]} rows @returns {TableSum} */
function sumOf(rows) {
  /** @type {TableSum} */
  const sum = { rows: rows.length, points: 0, without_points: 0, stages: {} }
  for (const { points, stage } of rows) {
    if (points === null) sum.without_points++
    else sum.points += points
    if (stage) sum.stages[stage] = (sum.stages[stage] ?? 0) + 1
  }
  return sum
}

/** None before co told it. @param {Things} things @returns {Table | undefined} */
export function summed(things) {
  const placed = things.placed()
  if (!placed) return
  const epics = placed.epics.map((epic) => ({ ...epic, sum: sumOf(epic.rows) }))
  return { ...placed.table, epics, sum: sumOf(epics.flatMap(({ rows }) => rows)) }
}
