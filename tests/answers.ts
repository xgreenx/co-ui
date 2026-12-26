// The sample company's answers, as each test starts with them.

import type { Changes, Members, Routes, StreamEntries, Table } from '../page/answers.js'
import { Things } from '../page/stream.js'
import { samples } from './samples.js'

/** The routes that answer with a sample; the test speaks for the others. */
export type Answers = Omit<Routes, 'page.follow' | 'page.stream'>

export const sample = (): Answers => structuredClone(samples)

/** The table of the sample company. */
export function table(): Table {
  const things = new Things(['table'])
  things.put(structuredClone(samples['page.stream']))
  return things.table()!
}

/** What co says at first of these members. */
export const crew = ({ members }: Members): Changes['set'] => [{ staff: members.map(({ name }) => name) }, ...members.map((member) => ({ member }))]

/** What co says at first of a company with this table. */
export function told({ epics, sum: _, ...head }: Table): Changes['set'] {
  const placed = <T>(all: T[], place: (one: T) => number | null, key: (one: T) => string) => {
    const order: (string | null)[] = []
    for (const one of all) order[(place(one) ?? all.length) - 1] = key(one)
    return Array.from(order, (key) => key ?? null)
  }
  const rows = epics.flatMap(({ rows }) => rows)
  return [
    { table: { ...head, epics: placed(epics, ({ place }) => place, ({ id }) => id) } },
    { order: placed(rows, ({ global }) => global, ({ key }) => key) },
    ...epics.map(({ place: _, sum: __, rows, ...epic }) =>
      ({ epic: { ...epic, rows: placed(rows, ({ place }) => place, ({ key }) => key) } })),
    ...rows.map(({ place: _, global: __, ...row }) => ({ row })),
  ]
}

/** What names an entry. */
export function keyOf(entry: Changes['set'][number]): Changes['gone'][number] {
  if ('epic' in entry) return { epic: entry.epic.id }
  if ('row' in entry) return { row: entry.row.key }
  if ('member' in entry) return { member: entry.member.name }
  if ('unread' in entry) return entry
  return 'table' in entry ? 'table' : 'order' in entry ? 'order' : 'staff'
}

export const marks = samples['page.follow']
