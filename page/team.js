// Who works on a task: each with their role, what they have in hand and since when.

import { lasted } from './deploys.js'
import { AT_WORK, short, standing, why } from './doing.js'
import { el, moment } from './dom.js'
import { elsewhere, works as atWork } from './life.js'
import { nameOf } from './named.js'
import { sigil } from './sigils.js'

/** @import { Member, Parts, Row, Task } from './answers.js' */

/** @typedef {{ name: string, member?: Member, row?: Row, works: boolean, here: boolean, sure: boolean, has: Row[], act?: string, unable: boolean, waits: boolean, whom?: string, since: string | null }} Mate `here`: they work, and nothing says that it is for another task; `sure`: the row is what they work on now; `has`: the rows that are theirs, also while they wait or do something else, for a whole task without those on hold; `act`: what of the task their chat holds that is no row of theirs, such as a review; `unable`: they can't work until somebody or something frees them; `whom`: the member they wait for */

/** Sorts behind every moment. */
const LAST = '9999'

/**
 * Those of a task, who reviews in it among them: at work first, the longest first, then who waits, then who is free, then
 * who can't work. A row is a member's from the take of it on, and where their chat holds it; where neither tells, while
 * they are at work.
 * @param {Task} task @param {Parts} parts @param {Map<string | null, string | null>} taken since when each row is taken
 * @param {Row[]} [rows] those of them whose members are told, as for the card of one piece
 * @returns {Mate[]}
 */
export function mates(task, { members, tasks, asks: open }, taken, rows = task.rows) {
  const at = (/** @type {Row} */ row) => taken.get(row.id) ?? ''
  const whole = rows === task.rows
  const guests = whole ? (members?.members ?? []).filter(({ holds }) => holds?.task === task.id).map(({ name }) => name) : []
  const all = [...new Set([...rows.flatMap(({ owners }) => owners), ...guests])].map((name) => {
    const member = members?.members.find((one) => one.name === name)
    const works = !task.paused && !!member && atWork(member)
    const held = works || (member && elsewhere(member)) ? null : member?.stands
    const unable = held?.is === 'unable'
    const stuck = held === undefined && member?.state === 'stuck'
    const own = task.rows.filter(({ owners }) => owners.includes(name))
    const holds = member?.holds
    const inChat = holds?.task === task.id ? own.find(({ id }) => id !== null && id === holds.row) : undefined
    // Who took two has the later one in hand, where their chat does not tell.
    const hand = inChat ?? own.sort((a, b) => at(b).localeCompare(at(a)))[0]
    const row = rows.includes(hand) ? hand : rows.find(({ owners }) => owners.includes(name))
    // One with pieces of several tasks may work on any of them.
    const sure = works && !!row && row === hand && (holds ? !!inChat : !tasks?.tasks.some((other) => other.id !== task.id && other.rows.some(({ owners }) => owners.includes(name))))
    const asks = open?.filter((ask) => ask.from === name && ask.task === task.id && ask.state === 'waiting') ?? []
    const [ask] = works || stuck || held !== undefined ? [] : asks.sort((a, b) => a.since.localeCompare(b.since))
    const here = works && (!holds || holds.task === task.id)
    const has = rows.filter((row) => row.owners.includes(name) && !(whole && row.on_hold) && (row.taken || row === inChat || (!holds && works && (whole || sure))))
    const act = whole && holds?.task === task.id && !inChat ? holds.action : undefined
    const waits = held?.is === 'waits' || stuck || !!ask || (!works && !unable && !!holds?.waits)
    const whom = held?.is === 'waits' ? held.whom[0] : ask?.to
    return { name, member, row, works, here, sure, has, act, unable, waits, whom, since: unable || stuck ? member?.since ?? null : held?.is === 'waits' ? held.since : ask?.since ?? (sure && row ? at(row) || null : null) }
  })
  const place = (/** @type {Mate} */ { works, unable, waits }) => (works ? 0 : waits ? 1 : unable ? 3 : 2)
  return all.sort((a, b) => place(a) - place(b) || (a.since ?? LAST).localeCompare(b.since ?? LAST))
}

/** How a member stands with a row of theirs, or with what else of the task their chat holds: `AT_WORK`, or why not right now. @param {Mate} mate @param {Row | null} row @param {Task} task */
export function stance({ member, works }, row, task) {
  if (!member) return 'Not known here'
  const { state, stands, holds } = member
  /** @param {{ task: string | null, row: string | null }} of */
  const its = (of) => (row ? row.id !== null && of.row === row.id : of.row === null) && (of.task ?? task.id) === task.id
  if (state !== 'working' && stands && (stands.is === 'unable' || its(stands))) return why(stands)
  if (holds && !its(holds)) return 'Has something else in hand'
  if (works) return AT_WORK
  if (!holds && stands?.is === 'waits' && (stands.row ?? stands.task ?? task.id) !== task.id) return `${why(stands)} for ${stands.row ?? 'something else'}`
  return stands === null && !holds && row?.taken ? 'At rest' : standing(member)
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

/** The page of the tile: who waits for another hangs below them. @param {Mate[]} all @param {Parts} parts @param {Task} task */
export function everyone(all, parts, task) {
  if (!all.length) return el('ul', '', el('li', 'quiet', 'Nobody is on it.'))
  const under = (/** @type {Mate} */ { whom }) => all.find(({ name, works }) => works && name === whom)
  const list = all.filter((mate) => !under(mate)).flatMap((mate) => [mate, ...all.filter((one) => under(one) === mate)])
  return el('ul', '', ...list.map((mate) => {
    const { name, member, row, works, sure, act, whom, since } = mate
    const doing = works && ((sure && (row?.label ?? row?.id)) || act)
    const now = doing || (whom && !member?.stands ? `Waits for ${nameOf(whom)}` : stance(mate, act ? null : row ?? null, task))
    const has = act && !works ? act : !sure && row ? `has ${row.label ?? row.id ?? 'a piece hidden on this page'}` : ''
    const from = since ? `since ${moment(since)}` : ''
    const piece = row && (sure || (!works && !act)) ? short(row) : ''
    return el('li', `${state(mate)}${under(mate) ? ' under' : ''}`,
      emblem(mate, parts, 40),
      el('div', '', el('small', '', [role(mate), nameOf(name)].filter(Boolean).join(', ')), el('b', '', now), el('small', '', [from, has, piece].filter(Boolean).join(', '))),
      el('span', 'long', long(mate)))
  }))
}
