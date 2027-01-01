// Who works on a task: each with their role, what they have in hand and since when.

import { lasted } from './deploys.js'
import { short, standing } from './doing.js'
import { el, moment } from './dom.js'
import { nameOf } from './named.js'
import { sigil } from './sigils.js'

/** @import { Member, Parts, Row, Task } from './answers.js' */

/** @typedef {{ name: string, member?: Member, row?: Row, works: boolean, sure: boolean, unable: boolean, waits: boolean, whom?: string, since: string | null }} Mate `sure`: the row is what they work on now; `unable`: they can't work until somebody or something frees them; `whom`: the member they wait for */

/** Sorts behind every moment. */
const LAST = '9999'

/**
 * Those of a task: at work first, the longest first, then who waits, then who is free, then who can't work.
 * @param {Task} task @param {Parts} parts @param {Map<string | null, string | null>} taken since when each row is taken
 * @param {Row[]} [rows] those of them whose members are told, as for the card of one piece
 * @returns {Mate[]}
 */
export function mates(task, { members, tasks, asks: open }, taken, rows = task.rows) {
  const at = (/** @type {Row} */ row) => taken.get(row.id) ?? ''
  const all = [...new Set(rows.flatMap(({ owners }) => owners))].map((name) => {
    const member = members?.members.find((one) => one.name === name)
    const works = !task.paused && member?.state === 'working'
    const held = works ? null : member?.stands
    const unable = held?.is === 'unable'
    const stuck = held === undefined && member?.state === 'stuck'
    const own = task.rows.filter(({ owners }) => owners.includes(name))
    const holds = member?.holds
    const inChat = holds?.task === task.id ? own.find(({ id }) => id !== null && id === holds.row) : undefined
    // Who took two has the later one in hand, where their chat does not tell.
    const hand = inChat ?? own.sort((a, b) => at(b).localeCompare(at(a)))[0]
    const row = rows.includes(hand) ? hand : rows.find(({ owners }) => owners.includes(name))
    // One with pieces of several tasks may work on any of them.
    const sure = works && row === hand && (holds ? !!inChat : !tasks?.tasks.some((other) => other.id !== task.id && other.rows.some(({ owners }) => owners.includes(name))))
    const asks = open?.filter((ask) => ask.from === name && ask.task === task.id && ask.state === 'waiting') ?? []
    const [ask] = works || stuck || held !== undefined ? [] : asks.sort((a, b) => a.since.localeCompare(b.since))
    const waits = held?.is === 'waits' || stuck || !!ask
    const whom = held?.is === 'waits' ? held.whom[0] : ask?.to
    return { name, member, row, works, sure, unable, waits, whom, since: unable || stuck ? member?.since ?? null : held?.is === 'waits' ? held.since : ask?.since ?? (sure && row ? at(row) || null : null) }
  })
  const place = (/** @type {Mate} */ { works, unable, waits }) => (works ? 0 : waits ? 1 : unable ? 3 : 2)
  return all.sort((a, b) => place(a) - place(b) || (a.since ?? LAST).localeCompare(b.since ?? LAST))
}

/** The role in words; nothing for a member that nobody knows. @param {Mate} mate */
const role = ({ member }) => (member?.role ? nameOf(member.role).replaceAll('-', ' ') : '')

/** @param {Mate} mate */
const state = ({ works, unable, waits }) => (works ? 'works' : waits ? 'waits' : unable ? 'unable' : 'rests')

/** How long already; nothing where nobody can tell. @param {Mate} mate */
const long = ({ since }) => (since ? lasted(Math.max(60_000, Date.now() - Date.parse(since))) : '')

/** The emblem of their role, if it has one. @param {Mate} mate @param {Parts} parts @param {number} size */
const emblem = ({ member }, { look }, size) => sigil(member && look?.sigils[member.role ?? ''], size) ?? ''

/** The tile: the emblem of each kind of worker with how many there are, the most first. @param {Mate[]} all @param {Parts} parts */
export function crew(all, parts) {
  if (!all.length) return el('p', 'quiet', 'nobody')
  /** @type {Map<string, Mate[]>} */
  const kinds = new Map()
  for (const mate of all) kinds.set(role(mate), [...(kinds.get(role(mate)) ?? []), mate])
  const list = [...kinds].sort(([a, some], [b, more]) => more.length - some.length || a.localeCompare(b))
  const one = el('div', 'kinds', ...list.map(([name, some]) => el('span', '', emblem(some[0], parts, 32) || el('small', '', name || 'not known'), el('b', '', `${some.length}`))))
  one.role = 'img'
  one.ariaLabel = list.map(([name, { length }]) => `${length} ${name ? `${name}${length > 1 ? 's' : ''}` : 'not known here'}`).join(', ')
  return one
}

/** The page of the tile: who waits for another hangs below them. @param {Mate[]} all @param {Parts} parts */
export function everyone(all, parts) {
  if (!all.length) return el('ul', '', el('li', 'quiet', 'Nobody is on it.'))
  const under = (/** @type {Mate} */ { whom }) => all.find(({ name, works }) => works && name === whom)
  const list = all.filter((mate) => !under(mate)).flatMap((mate) => [mate, ...all.filter((one) => under(one) === mate)])
  return el('ul', '', ...list.map((mate) => {
    const { name, member, row, works, sure, whom, since } = mate
    const now = works ? ((sure && (row?.label ?? row?.id)) || 'At work') : whom && !member?.stands ? `Waits for ${nameOf(whom)}` : member ? standing(member) : 'Not known here'
    const has = !sure && row ? `has ${row.label ?? row.id ?? 'a piece hidden on this page'}` : ''
    const from = since ? `since ${moment(since)}` : ''
    const piece = row && (sure || !works) ? short(row) : ''
    return el('li', `${state(mate)}${under(mate) ? ' under' : ''}`,
      emblem(mate, parts, 40),
      el('div', '', el('small', '', [role(mate), nameOf(name)].filter(Boolean).join(', ')), el('b', '', now), el('small', '', [from, has, piece].filter(Boolean).join(', '))),
      el('span', 'long', long(mate)))
  }))
}
