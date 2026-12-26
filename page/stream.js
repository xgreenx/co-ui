// What co says of the page's things: whole at first, then only what changed. The page holds it here and puts each change
// in.

import { moment, stream } from './source.js'

/** @import { Changes, DiskLook, Gripes, Held, Mail, Members, Merges, Moves, Notes, RecentDay, Roles, StreamEntries, StreamTopic, Switches, OpenAsk, Task, Tasks, TestRuns, TopicChange, Waits, Wishes } from './answers.js' */

/** How far back co tells of the messages between members. */
const LATELY_MS = 30 * 60_000

/**
 * The place of each key in an order, counted from 1; one that the page never shows leaves its place empty.
 * @param {(string | null)[]} order
 */
const places = (order) => new Map(order.flatMap((key, at) => (key === null ? [] : [/** @type {const} */ ([key, at + 1])])))

/** What tells one thing of a kind from the others; a kind that is not here has one thing alone. */
const NAMED = {
  epic: (/** @type {StreamEntries['epic']} */ { id }) => id,
  row: (/** @type {StreamEntries['row']} */ { key }) => key,
  last: (/** @type {StreamEntries['last']} */ { task }) => task,
  decided: (/** @type {StreamEntries['decided']} */ { task }) => task,
  requests: (/** @type {StreamEntries['requests']} */ { task }) => task,
  member: (/** @type {StreamEntries['member']} */ { name }) => name,
  tested: (/** @type {StreamEntries['tested']} */ { pr }) => pr,
  run: (/** @type {StreamEntries['run']} */ { id }) => id,
  hold: (/** @type {StreamEntries['hold']} */ { pr, since, by }) => [pr, since, by],
  merged: (/** @type {StreamEntries['merged']} */ { pr, at }) => [pr, at],
  mail: (/** @type {StreamEntries['mail']} */ { task }) => task,
  ask: (/** @type {StreamEntries['ask']} */ { id, to }) => [id, to],
  item: (/** @type {StreamEntries['item']} */ { n }) => n,
  blocker: (/** @type {StreamEntries['blocker']} */ { blocker }) => blocker,
  pressed: (/** @type {StreamEntries['pressed']} */ { list }) => list,
  disk_kind: (/** @type {StreamEntries['disk_kind']} */ { kind }) => kind,
  note: (/** @type {StreamEntries['note']} */ { id }) => id,
  gripe: (/** @type {StreamEntries['gripe']} */ { id }) => id,
  // In the order in which co names its parts.
  wish: (/** @type {StreamEntries['wish']} */ { section, number, wish }) => ({ section, number, wish }),
  role: (/** @type {StreamEntries['role']} */ { id }) => id,
  message: (/** @type {StreamEntries['message']} */ { id }) => id,
  happened: (/** @type {StreamEntries['happened']} */ { task, at, n }) => [task, at, n],
  unread: (/** @type {StreamTopic} */ topic) => topic,
}

/** What names an entry, as co names it. @param {TopicChange['set'][number]} entry @returns {TopicChange['gone'][number]} */
export function keyOf(entry) {
  const [[kind, thing] = []] = Object.entries(entry)
  const name = /** @type {Record<string, (thing: unknown) => unknown>} */ (NAMED)[kind ?? '']
  return /** @type {any} */ (name ? { [kind ?? '']: name(thing) } : kind)
}

/** The things of the page as co last told them. */
export class Things {
  /** Each entry by its key, in its topic. @type {Map<string, Map<string, TopicChange['set'][number]>>} */
  #all = new Map()
  /** @type {Held | undefined} */
  #held
  /** Since when the messages are counted that it holds: all of the half hour before co last told of them. */
  #since = ''

  /**
   * Waits for the next changes of `topics` and puts them in; whether there were any before co's wait ended. A topic not
   * held comes whole, and so does each after an ask without an answer.
   * @param {StreamTopic[]} topics
   * @param {AbortSignal} signal
   * @param {Promise<void>} [first] what has to come before they can be shown: one ended meanwhile brings them again
   * @param {boolean} [anew] whether co works them out after this ask, and answers at once
   */
  async next(topics, signal, first, anew = false) {
    try {
      const changes = await stream(topics, this.#held, signal, anew)
      await first
      signal.throwIfAborted()
      return this.put(changes)
    } catch (error) {
      if (!signal.aborted) this.#held = undefined
      throw error
    }
  }

  /** Puts changes in; whether they show: a task's last event alone goes with the next that does. @param {Changes} changes */
  put({ held, topics }) {
    for (const topic of this.#all.keys()) if (!held.topics.some((one) => one === topic)) this.#all.delete(topic)
    this.#held = held
    let shows = false
    for (const [topic, { whole, set, gone }] of Object.entries(topics)) {
      const own = (!whole && this.#all.get(topic)) || new Map()
      this.#all.set(topic, own)
      for (const key of gone) own.delete(JSON.stringify(key))
      for (const entry of set) own.set(JSON.stringify(keyOf(entry)), entry)
      if (topic === 'messages') this.#since = moment(Date.now() - LATELY_MS)
      shows ||= whole || !!gone.length || set.some((entry) => !('last' in entry))
    }
    return shows
  }

  /**
   * The one thing of a kind, or that of this name.
   * @template {keyof StreamEntries} K
   * @param {K} kind
   * @param {unknown} [name]
   * @returns {StreamEntries[K] | undefined}
   */
  #one(kind, name) {
    const key = JSON.stringify(name === undefined ? kind : { [kind]: name })
    const own = [...this.#all.values()].find((own) => own.has(key))
    return own && /** @type {Pick<StreamEntries, K>} */ (own.get(key))[kind]
  }

  /** All of a kind. @template {keyof StreamEntries} K @param {K} kind @returns {StreamEntries[K][]} */
  #each(kind) {
    return [...this.#all.values()].flatMap((own) => [...own.values()]).flatMap((entry) => (kind in entry ? [/** @type {Pick<StreamEntries, K>} */ (entry)[kind]] : []))
  }

  /** Whether co could not read a topic: what is held of it is old, or missing. @param {StreamTopic} topic */
  unread(topic) {
    return this.#one('unread', topic) !== undefined
  }

  /** The standing members; none before co told them. @returns {Members | undefined} */
  members() {
    const staff = this.#one('staff')
    return staff && { members: staff.flatMap((name) => this.#one('member', name) ?? []) }
  }

  /** The tests; none before co told them. @returns {TestRuns | undefined} */
  runs() {
    const [head, read] = [this.#one('runs'), this.#one('tests_read')]
    if (!head || !read) return
    const since = Date.now() - head.hours * 60 * 60_000
    const tested = new Map(this.#each('tested').map((request) => [JSON.stringify(request.pr), request]))
    return {
      since: new Date(since).toISOString(),
      requests: read.flatMap(({ pr, read }) => {
        const request = tested.get(JSON.stringify(pr))
        return request ? [{ ...request, read }] : []
      }),
      // co drops an old run once another moves.
      here: head.queue ? this.#each('run').filter(({ ended }) => !ended || Date.parse(ended.at) >= since).sort((a, b) => a.id - b.id) : null,
    }
  }

  /** The requests on hold and those that merged by themselves; none before co told them. @returns {Merges | undefined} */
  merges() {
    const head = this.#one('merges')
    return head && {
      ...head,
      holds: this.#each('hold').sort((a, b) => Date.parse(a.since) - Date.parse(b.since)),
      merged: this.#each('merged').sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
    }
  }

  /** What he has not read in each task. @returns {Mail} */
  mail() {
    return { tasks: this.#each('mail') }
  }

  /** The open asks between members. @returns {OpenAsk[]} */
  asks() {
    return this.#each('ask')
  }

  /** Whether all work is stopped, and how this machine builds; none before co told it. @returns {Switches | undefined} */
  switches() {
    return this.#one('switches')
  }

  /** The notes in force; none before co told them. @returns {Notes | undefined} */
  notes() {
    const head = this.#one('notes')
    return head && { ...head, notes: head.notes.flatMap((id) => this.#one('note', id) ?? []) }
  }

  /** What cost the members time; none before co told it. @returns {Gripes | undefined} */
  gripes() {
    const order = this.#one('gripes')
    return order && { gripes: order.flatMap((id) => this.#one('gripe', id) ?? []) }
  }

  /** What he wished for; none before co told it. @returns {Wishes | undefined} */
  wishes() {
    const head = this.#one('wishes')
    return head && { ...head, wishes: head.wishes.flatMap((name) => this.#one('wish', name) ?? []) }
  }

  /** How the roles are set up; none before co told it. @returns {Roles | undefined} */
  roles() {
    const head = this.#one('roles')
    return head && { ...head, roles: head.roles.flatMap((id) => this.#one('role', id) ?? []) }
  }

  /** The messages between members of the last half hour, the oldest first; none before co told them. @returns {Moves | undefined} */
  traffic() {
    const head = this.#one('messages')
    return head && { ...head, messages: this.#each('message').sort((a, b) => Date.parse(a.at) - Date.parse(b.at)), since: this.#since }
  }

  /** What happened to the tasks in the last minute, the oldest first; none before co told it. @returns {RecentDay | undefined} */
  day() {
    const head = this.#one('day')
    if (!head) return
    const events = this.#each('happened').sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.n - b.n)
    return { titles: head.titles, unread: head.unread, events: events.map(({ n: _, ...event }) => event) }
  }

  /** What waits for him; none before co told it. @returns {Waits | undefined} */
  waits() {
    const head = this.#one('waits')
    if (!head) return
    const item = (/** @type {number} */ n) => this.#one('item', n) ?? []
    return {
      ...head,
      items: head.items.flatMap(item),
      blockers: head.blockers.flatMap((name) => this.#one('blocker', name) ?? []),
      lists: head.lists.flatMap((n) => this.#one('pressed', n) ?? []),
      later: head.later.flatMap(({ item: n, until }) => [item(n)].flat().map((one) => ({ ...one, until }))),
    }
  }

  /** The disk as the last look found it; none before co told it. @returns {DiskLook | undefined} */
  disk() {
    const facts = this.#one('disk')
    return facts && { ...facts, kinds: this.#each('disk_kind') }
  }

  /**
   * The table's own facts, and the open epics with their rows, each at its place counted from 1; one that the page never
   * shows leaves its place empty. None before co told them.
   */
  placed() {
    const [table, order] = [this.#one('table'), this.#one('order')]
    if (!table || !order) return
    const global = places(order)
    const epics = [...places(table.epics)].flatMap(([id, place]) => {
      const found = this.#one('epic', id)
      if (!found) return []
      const { more: facts, ...epic } = found
      const rows = [...places(epic.rows)].flatMap(([key, place]) => {
        const found = this.#one('row', key)
        if (!found) return []
        const { more, ...row } = found
        return [{ ...row, ...more, place, global: global.get(key) ?? null }]
      })
      const { decisions } = this.#one('decided', id) ?? {}
      const { prs } = this.#one('requests', id) ?? {}
      return [{ ...epic, ...facts, decisions, prs, last: this.#one('last', id)?.last, place, rows }]
    })
    return { table, epics }
  }

  /** The open tasks, in the order of the board; none before co told them. @returns {Tasks | undefined} */
  tasks() {
    const { table, epics } = this.placed() ?? {}
    if (!table) return
    const { bases, unread_in, partly_in = [] } = table
    const all = [...unread_in, ...partly_in]
    // Of one that came or went between co's two reads the next change tells the rest.
    const whole = epics?.filter((task) => 'orbit' in task && task.last)
    return { tasks: /** @type {Task[]} */ (whole), bases, unread: all.length, unread_in: all }
  }
}
