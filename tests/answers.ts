// The sample company's answers, as each test starts with them.

import type { Gripes, Mail, Members, Merges, Moves, Notes, OpenAsk, Roles, Routes, StreamEntries, StreamTopic, Switches, Table, Tasks, TestRuns, TopicChange, Waits, Wishes } from '../page/answers.js'
import { Things } from '../page/stream.js'
import { summed } from '../page/summed.js'
import { samples } from './samples.js'
import { tasks } from './tasks.js'

/** The routes that answer with a sample, and the topics that no other route has; the test speaks for the others. */
export type Answers = Omit<Routes, 'page.follow' | 'page.stream' | 'page.stream.by_topic'>
  & { tasks: Tasks; members: Members; mail: Mail; waits: Waits; runs: TestRuns; merges: Merges; asks: OpenAsk[]
    switches: Switches; notes: Notes; gripes: Gripes; wishes: Wishes; roles: Roles; traffic: Omit<Moves, 'since'> }

/** All that the sample company's stream says. */
function things() {
  const things = new Things()
  things.put(structuredClone(samples['page.stream.by_topic']))
  return things
}

export function sample(): Answers {
  const all = things()
  // The page leaves out what ended hours ago, by a clock that only a test's page has.
  const here = samples['page.stream.by_topic'].topics.runs!.set.flatMap((entry) => ('run' in entry ? [entry.run] : []))
  return structuredClone({
    ...samples,
    tasks, members: all.members()!, mail: all.mail(), waits: all.waits()!,
    runs: { ...all.runs()!, here }, merges: all.merges()!, asks: all.asks(),
    switches: all.switches()!, notes: all.notes()!, gripes: all.gripes()!, wishes: all.wishes()!, roles: all.roles()!, traffic: all.traffic()!,
  })
}

/** The table of the sample company. */
export const table = (): Table => summed(things())!

/** What co says at first of each topic, by the answer that a test gives it; the table's own page has its table. */
export const said = {
  staff: ({ members: crew }) => crew && [{ staff: crew.members.map(({ name }) => name) }, ...crew.members.map((member) => ({ member }))],
  runs: ({ runs }) => runs && [
    { runs: { hours: 3, queue: !!runs.here } },
    { tests_read: runs.requests.map(({ pr, read }) => ({ pr, read })) },
    ...runs.requests.map(({ read: _, ...tested }) => ({ tested })),
    ...(runs.here ?? []).map((run) => ({ run })),
  ],
  merges({ merges }) {
    if (!merges) return
    const { holds, merged, ...head } = merges
    return [{ merges: head }, ...holds.map((hold) => ({ hold })), ...merged.map((merged) => ({ merged }))]
  },
  mail: ({ mail, asks = [] }) => mail && [...mail.tasks.map((mail) => ({ mail })), ...asks.map((ask) => ({ ask }))],
  waits({ waits }) {
    if (!waits) return
    const { items, blockers, lists, later, ...head } = waits
    const off = later.map(({ until: _, ...item }) => item)
    return [
      { waits: { ...head, items: items.map(({ n }) => n), blockers: blockers.map(({ blocker }) => blocker), lists: lists.map(({ list }) => list), later: later.map(({ n, until }) => ({ item: n, until })) } },
      ...[...items, ...off].map((item) => ({ item })),
      ...blockers.map((blocker) => ({ blocker })),
      ...lists.map((pressed) => ({ pressed })),
    ]
  },
  switches: ({ switches }) => switches && [{ switches }],
  notes: ({ notes: all }) => all && [{ notes: { ...all, notes: all.notes.map(({ id }) => id) } }, ...all.notes.map((note) => ({ note }))],
  gripes: ({ gripes: all }) => all && [{ gripes: all.gripes.map(({ id }) => id) }, ...all.gripes.map((gripe) => ({ gripe }))],
  wishes: ({ wishes: all }) => all && [
    { wishes: { ...all, wishes: all.wishes.map(({ section, number, wish }) => ({ section, number, wish })) } },
    ...all.wishes.map((wish) => ({ wish })),
  ],
  roles: ({ roles: all }) => all && [{ roles: { ...all, roles: all.roles.map(({ id }) => id) } }, ...all.roles.map((role) => ({ role }))],
  messages: ({ traffic }) => traffic && [{ messages: { more: traffic.more } }, ...traffic.messages.map((message) => ({ message }))],
  day({ 'page.day': day }) {
    if (!day) return
    const { events, titles, next, unread } = day
    const same = new Map<string, number>()
    return [{ day: { titles, more: !!next, unread } }, ...events.map((event) => {
      const at = `${event.task} ${event.at}`
      const n = same.get(at) ?? 0
      same.set(at, n + 1)
      return { happened: { ...event, n } }
    })]
  },
  disk({ 'disk.look': disk }) {
    if (!disk) return
    const { kinds, ...facts } = disk
    return [{ disk: facts }, ...kinds.map((kind) => ({ disk_kind: kind }))]
  },
  table({ tasks: all }) {
    if (!all) return
    // The orders name a row by its task and its first word. A test's row without such a name, or with that of the row it
    // was copied from, gets one.
    const keyed = all.tasks.map(({ rows, ...task }) => {
      const names = new Set<string>()
      return {
        task,
        rows: rows.map((row, n) => {
          const own = `${task.id}/${row.id ?? n}`
          const key = [row.key, own].find((key) => key?.startsWith(`${task.id}/`) && !names.has(key)) ?? `${own}~${n}`
          names.add(key)
          return { ...row, key }
        }),
      }
    })
    const order = keyed.flatMap(({ rows }) => rows).sort((a, b) => (a.global ?? Infinity) - (b.global ?? Infinity))
    // A test says how many can't be read, and their names only where it asks for them.
    const partly_in = Array.from({ length: all.unread }, (_, n) => all.unread_in?.[n] ?? `T-009${n}`)
    return [
      { table: { epics: keyed.map(({ task }) => task.id), bases: all.bases ?? { board: 0, global: 0 }, hidden: 0, unread_in: [], partly_in } },
      { order: order.map(({ key }) => key) },
      ...keyed.map(({ task: { last: _, goal, orbit, placed, merges_without_owner, filled, points, chain, spec, decisions, prs, blockers, ...task }, rows }) =>
        ({ epic: { ...task, new: task.new ?? false, base: task.base ?? 0, cancelled: [], rows: rows.map(({ key }) => key),
          more: { goal, orbit, placed, merges_without_owner, filled, points, chain, spec, blockers } } })),
      ...keyed.map(({ task: { id, decisions } }) => ({ decided: { task: id, decisions } })),
      ...keyed.map(({ task: { id, prs } }) => ({ requests: { task: id, prs } })),
      ...keyed.map(({ task: { id, last } }) => ({ last: { task: id, last } })),
      ...keyed.flatMap(({ rows }) => rows.map(({ says, taken, written, on_hold, state, ...row }) =>
        ({ row: { ...row, more: { says, taken, written, on_hold, state } } as unknown as StreamEntries['row'] }))),
    ]
  },
} satisfies Record<StreamTopic, (answers: Partial<Answers>) => TopicChange['set'] | undefined>

/** What co says at first of a company with this table. */
export function told({ epics, sum: _, ...head }: Table): TopicChange['set'] {
  const placed = <T>(all: T[], place: (one: T) => number | null, key: (one: T) => string) => {
    const order: (string | null)[] = []
    for (const one of all) order[(place(one) ?? all.length) - 1] = key(one)
    return Array.from(order, (key) => key ?? null)
  }
  const rows = epics.flatMap(({ rows }) => rows)
  return [
    { table: { ...head, epics: placed(epics, ({ place }) => place, ({ id }) => id) } },
    { order: placed(rows, ({ global }) => global, ({ key }) => key) },
    // What co reads beside the table comes in `more`, where a test gives some of it.
    ...epics.map(({ place: _, sum: __, rows, filled, points, chain, ...epic }) => {
      const more = filled || chain
        ? { goal: null, orbit: null, placed: null, merges_without_owner: false, filled: filled ?? null, points, chain, blockers: [] }
        : null
      return { epic: { ...epic, rows: placed(rows, ({ place }) => place, ({ key }) => key), more } }
    }),
    ...rows.map(({ place: _, global: __, ...row }) => ({ row: { ...row, more: null } })),
  ]
}

export const marks = samples['page.follow']
