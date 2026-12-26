// What co says of the page's things: whole at first, then only what changed. The page holds it here and puts each change
// in.

import { stream } from './source.js'

/** @import { Changes, Held, Members, StreamEntries, StreamTopic, Table, TableRow, TableSum } from './answers.js' */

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
  #topics
  /** @type {Partial<StreamEntries>} */
  #one = {}
  /** @type {{ [K in 'epic' | 'row' | 'member']: Map<string, StreamEntries[K]> }} */
  #each = { epic: new Map(), row: new Map(), member: new Map() }
  /** The topics that co could not read: what is held of them is old. @type {Set<StreamTopic>} */
  #unread = new Set()
  /** @type {Held | undefined} */
  #held

  /** @param {StreamTopic[]} topics what they are about */
  constructor(topics) {
    this.#topics = topics
  }

  /**
   * Waits for the next changes and puts them in; whether there were any before co's wait ended. After an ask without an
   * answer the next one brings the whole at once.
   * @param {AbortSignal} signal
   */
  async next(signal) {
    try {
      const changes = await stream(this.#topics, this.#held, signal)
      signal.throwIfAborted()
      return this.put(changes)
    } catch (error) {
      if (!signal.aborted) this.#held = undefined
      throw error
    }
  }

  /** Puts changes in; whether there are any. @param {Changes} changes */
  put({ held, whole, set, gone }) {
    const { epic, row, member } = this.#each
    if (whole) {
      this.#one = {}
      for (const each of [epic, row, member, this.#unread]) each.clear()
    }
    for (const key of gone) {
      if (typeof key === 'string') delete this.#one[key]
      else if ('epic' in key) epic.delete(key.epic)
      else if ('row' in key) row.delete(key.row)
      else if ('member' in key) member.delete(key.member)
      else this.#unread.delete(key.unread)
    }
    for (const entry of set) {
      if ('epic' in entry) epic.set(entry.epic.id, entry.epic)
      else if ('row' in entry) row.set(entry.row.key, entry.row)
      else if ('member' in entry) member.set(entry.member.name, entry.member)
      else if ('unread' in entry) this.#unread.add(entry.unread)
      else Object.assign(this.#one, entry)
    }
    this.#held = held
    return whole || !!set.length || !!gone.length
  }

  /** Whether co could not read a topic: what is held of it is old, or missing. @param {StreamTopic} topic */
  unread(topic) {
    return this.#unread.has(topic)
  }

  /** The standing members; none before co told them. @returns {Members | undefined} */
  staff() {
    const { staff } = this.#one
    return staff && { members: staff.flatMap((name) => this.#each.member.get(name) ?? []) }
  }

  /** The table of all unfinished work; none before co told it. @returns {Table | undefined} */
  table() {
    const { table, order } = this.#one
    if (!table || !order) return
    const global = places(order)
    const epics = [...places(table.epics)].flatMap(([id, place]) => {
      const epic = this.#each.epic.get(id)
      if (!epic) return []
      const rows = [...places(epic.rows)].flatMap(([key, place]) => {
        const row = this.#each.row.get(key)
        return row ? [{ ...row, place, global: global.get(key) ?? null }] : []
      })
      return [{ ...epic, place, rows, sum: sumOf(rows) }]
    })
    return { ...table, epics, sum: sumOf(epics.flatMap(({ rows }) => rows)) }
  }
}
