// What a member does right now: the piece they hold, since when, and whether they are at work.

import { lasted } from './deploys.js'
import { called, el, moment } from './dom.js'
import { elsewhere, works } from './life.js'
import { nameOf } from './named.js'

/** @import { Member, Parts, Row, Still } from './answers.js' */

export const AT_WORK = 'At work'

/** How a member stands, in words, where nothing says why. */
const STANDS = { working: AT_WORK, idle: 'At rest', stuck: 'Waits for an answer in its own window', headless: 'Asleep until a message comes', down: 'Not running', off: 'Out of usage for now' }

const WAITS = { run: 'Waits for a test run', review: 'Waits for a review', answer: 'Waits for an answer', merge: 'Waits for a merge' }
const UNABLE = { off: 'Switched off', limit: 'Out of usage', question: STANDS.stuck, down: STANDS.down }

/** What holds one, in words. @param {Still} stands */
export function why(stands) {
  if (stands.is === 'unable') return UNABLE[stands.why]
  const whom = stands.whom.map(nameOf).join(' and ')
  if (!whom) return stands.for ? WAITS[stands.for] : 'Waits'
  return stands.for === 'review' ? `Waits for a review by ${whom}` : `Waits for ${whom}`
}

/** What only their chat tells that its piece waits for: where they wait for more than one thing, that counts. @param {Member} member */
function byChat({ state, stands, holds }) {
  if (!holds?.waits || state === 'working' || stands?.is === 'unable') return ''
  const same = stands && stands.row === holds.row && (stands.task ?? holds.task) === holds.task
  return same ? '' : `Waits for ${holds.waits.replaceAll('`', '')}`
}

/** How a member stands, in words. @param {Member} member */
export function standing(member) {
  const { state, stands } = member
  if (state === 'working') return STANDS.working
  const told = byChat(member)
  if (told) return told
  if (stands) return why(stands)
  if (works(member)) return STANDS.working
  return stands === undefined ? STANDS[state] : 'Free'
}

/**
 * The pieces a member holds, the one written last first. One on hold is none of them; one that the plan has after
 * another is, since it is often begun before that one ends.
 * @param {string} name @param {Parts} parts
 */
const pieces = (name, { tasks }) => {
  const last = (/** @type {Row} */ { written, taken }) => Date.parse(written ?? taken ?? '1970')
  return (tasks?.tasks ?? [])
    .flatMap((task) => task.rows.filter(({ owners }) => owners.includes(name)).map((row) => ({ task, row })))
    .filter(({ row }) => !row.on_hold)
    .sort((a, b) => last(b.row) - last(a.row))
}

/** How long they hold it; nothing where the plan names them itself. @param {Row} row */
const long = ({ taken }) => (taken ? `for ${lasted(Math.max(60_000, Date.now() - Date.parse(taken)))}` : '')

/** @param {Member | undefined} member */
const stands = (member) => {
  if (!member) return ''
  const { holds, stands, state } = member
  const told = byChat(member)
  if (told) return told
  // Between two turns nothing says since when they work.
  const since = stands?.is === 'waits' ? stands.since : state !== 'working' && works(member) ? null : member.since
  // What another piece waits for is not told of the one in their chat.
  const other = state !== 'working' && stands?.is === 'waits' && elsewhere(member) && stands.row
  return [standing(member), other && `for ${other}`, since && `since ${moment(since)}`].filter(Boolean).join(' ')
}

/** A piece's short name; nothing where its title opens with it. @param {Row} row */
export const short = ({ id, label }) => {
  const [name] = id?.split('~') ?? []
  return name && label && !label.toLowerCase().startsWith(name.toLowerCase()) ? name : ''
}

/** What a member does, in two or three lines. @param {string} name @param {Parts} parts */
export function doing(name, parts) {
  const member = parts.members?.members.find((one) => one.name === name)
  const stand = el('small', 'quiet', stands(member))
  const held = pieces(name, parts)
  const holds = member?.holds
  const inChat = held.find(({ task, row }) => task.id === holds?.task && row.id === holds.row)
  if (holds && !inChat) {
    const of = parts.tasks?.tasks.find(({ id }) => id === holds.task)
    return el('p', 'doing', el('b', '', holds.action.replace(/^./, (first) => first.toUpperCase())), el('span', '', of ? called(of) : ''), stand)
  }
  const now = inChat ?? held[0]
  if (!now) {
    if (!parts.tasks || member?.state !== 'working') return el('p', 'doing', el('b', '', stands(member)))
    return el('p', 'doing', el('b', '', 'Works on something hidden here'), stand)
  }
  const { task, row } = now
  const title = row.label ?? row.id ?? 'A piece hidden on this page'
  if (held.length === 1) return el('p', 'doing', el('b', '', title), el('span', '', [[called(task), long(row)].filter(Boolean).join(' '), short(row)].filter(Boolean).join(', ')), stand)
  // Where no chat tells which of several they are on, the last one written is the latest known.
  if (!inChat && !row.written && !row.taken) return el('p', 'doing', el('b', '', `Has ${held.length} pieces`), stand)
  return el('p', 'doing', el('b', '', title), el('span', '', [`One of ${held.length} pieces`, called(task), short(row)].filter(Boolean).join(', ')), stand)
}
