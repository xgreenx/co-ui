// What a member does right now: the piece they hold, since when, and whether they are at work.

import { lasted } from './deploys.js'
import { called, el, moment } from './dom.js'
import { nameOf } from './named.js'

/** @import { Member, Parts, Row } from './answers.js' */

/** How a member stands, in words. */
export const STANDS = { working: 'At work', idle: 'At rest', stuck: 'Waits for an answer in its own window', headless: 'Asleep until a message comes', down: 'Not running', off: 'Out of usage for now' }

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
const stands = (member) => (member ? `${STANDS[member.state]}${member.since ? ` since ${moment(member.since)}` : ''}` : '')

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
  const [now] = held
  if (!now) {
    if (!parts.tasks || member?.state !== 'working') return el('p', 'doing', el('b', '', stands(member)))
    return el('p', 'doing', el('b', '', 'Works on something hidden here'), stand)
  }
  const { task, row } = now
  const title = row.label ?? row.id ?? 'A piece hidden on this page'
  if (held.length === 1) return el('p', 'doing', el('b', '', title), el('span', '', [[called(task), long(row)].filter(Boolean).join(' '), short(row)].filter(Boolean).join(', ')), stand)
  // Which of several they are on nobody writes down: the last one written is the latest known.
  if (!row.written && !row.taken) return el('p', 'doing', el('b', '', `Has ${held.length} pieces`), stand)
  return el('p', 'doing', el('b', '', title), el('span', '', [`One of ${held.length} pieces`, called(task), short(row)].filter(Boolean).join(', ')), stand)
}
