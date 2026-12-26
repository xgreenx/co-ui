// What co says of the page's things: whole at first, then only what changed. The page holds it here and puts each change
// in.

import { stream } from './source.js'

/** @import { Changes, Held, StreamEntries, Table, TableRow, TableSum } from './answers.js' */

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

/**
 * The place of each key in an order, counted from 1; one that the page never shows leaves its place empty.
 * @param {(string | null)[]} order
 */
const places = (order) => new Map(order.flatMap((key, at) => (key === null ? [] : [/** @type {const} */ ([key, at + 1])])))

/** The things of the page as co last told them. */
export class Things {
  /** @type {Partial<StreamEntries>} */
  #one = {}
  /** @type {Map<string, StreamEntries['epic']>} */
  #epics = new Map()
  /** @type {Map<string, StreamEntries['row']>} */
  #rows = new Map()
  /** @type {Held | undefined} */
  #held

  /** Waits for the next changes and puts them in; whether there were any before co's wait ended. @param {AbortSignal} signal */
  async next(signal) {
    return this.put(await stream(this.#held, signal))
  }

  /** Puts changes in; whether there are any. @param {Changes} changes */
  put({ held, whole, set, gone }) {
    if (whole) {
      this.#epics.clear()
      this.#rows.clear()
    }
    for (const key of gone) {
      if (key === 'table' || key === 'order') continue
      if ('epic' in key) this.#epics.delete(key.epic)
      else this.#rows.delete(key.row)
    }
    for (const entry of set) {
      if ('epic' in entry) this.#epics.set(entry.epic.id, entry.epic)
      else if ('row' in entry) this.#rows.set(entry.row.key, entry.row)
      else Object.assign(this.#one, entry)
    }
    this.#held = held
    return whole || !!set.length || !!gone.length
  }

  /** The table of all unfinished work; none before co told it. @returns {Table | undefined} */
  table() {
    const { table, order } = this.#one
    if (!table || !order) return
    const global = places(order)
    const epics = [...places(table.epics)].flatMap(([id, place]) => {
      const epic = this.#epics.get(id)
      if (!epic) return []
      const rows = [...places(epic.rows)].flatMap(([key, place]) => {
        const row = this.#rows.get(key)
        return row ? [{ ...row, place, global: global.get(key) ?? null }] : []
      })
      return [{ ...epic, place, rows, sum: sumOf(rows) }]
    })
    return { ...table, epics, sum: sumOf(epics.flatMap(({ rows }) => rows)) }
  }
}
