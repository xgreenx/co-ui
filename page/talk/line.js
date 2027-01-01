// How one entry of a talk looks, and what of it the talk asks: whether the page draws it, and when it was said.

import { clock, el, linked, moment, worded } from '../dom.js'
import { nameOf } from '../named.js'
import { numbered } from '../waiting.js'

/** @import { Reads, Said, Settled, Stands, WordReader } from '../answers.js' */

/** A member reads a word within seconds, or at the end of the step it is in. */
const LATE_MS = 2 * 60_000

/** A `question` is none of them: it stands here with its buttons, as one that waits on him. */
const KINDS = ['word', 'said', 'answer', 'note', 'merged']
/** An entry that this page draws. @typedef {Exclude<Said, { kind: 'question' }>} Drawn */
/**
 * Whether it is one: a later `co` may tell of kinds that it does not know.
 * @param {Said} entry
 * @returns {entry is Drawn}
 */
export const known = (entry) => KINDS.includes(entry.kind)

/** How long until a word that nobody has read is late, in ms; none for any other. @param {Said} entry */
export const patience = (entry) => (entry.kind === 'word' && (entry.stands?.is === 'sent' || entry.stands?.is === 'unsent') ? Date.parse(entry.stands.since) + LATE_MS - Date.now() : undefined)

/**
 * Whether a talk changes as a member begins or ends a turn: who works on its piece, or who has a word without an answer.
 * @param {Reads | null | undefined} goes @param {Said[]} entries
 */
export const turns = (goes, entries) => goes?.is === 'piece' || entries.some((one) => one.kind === 'word' && one.stands)

/** How long until the next word that nobody has read is late and looks otherwise, in ms; none where there is none. @param {Said[]} entries */
export function aging(entries) {
  const soon = entries.map(patience).filter((ms) => ms !== undefined && ms > 0)
  return soon.length ? Math.min(...soon.map(Number)) + 50 : undefined
}

/** The decisions that stand on a sentence. @param {Settled[]} settled */
const outcome = (settled) =>
  settled.map(({ id, text, replaced_by }) =>
    el('p', `settled${replaced_by ? ' over' : ''}`, el('small', '', replaced_by ? `Decision, replaced by ${replaced_by}` : 'Decision'), ...(text === null ? numbered('A decision of yours that is hidden on this page', id) : [text])),
  )

/** When a member answers. @param {string} until a moment, or what it waits for */
const answers = (until) => (/^\d{4}-\d\d-\d\dT/.test(until) ? `answers after ${moment(until)}` : `waits for ${until}`)

/** Whether those who were asked have read a sentence. @param {WordReader[]} readers */
function reading(readers) {
  const asked = readers.filter((reader) => reader.asked)
  const names = (/** @type {WordReader[]} */ some) => some.map(({ member }) => (member ? nameOf(member) : 'a member')).join(', ')
  const read = asked.filter((reader) => reader.read)
  const until = asked.find((reader) => reader.until)?.until
  if (read.length) return `Read by ${names(read)}${until ? `, ${answers(until)}` : ''}`
  return asked.length ? `Not read yet by ${names(asked)}` : 'On its way'
}

/** Who has a word that is not answered yet, and what they wait for. @param {Extract<Stands, { by: string | null }>} stands @param {WordReader[]} readers */
function having({ is, by, since }, readers) {
  const until = readers.find((reader) => reader.member === by && reader.until)?.until
  const has = [by ? nameOf(by) : 'A member', ...(is === 'writing' ? ['is on it', ...(since ? [`since ${moment(since)}`] : [])] : ['has read it'])].join(' ') + (until ? `, ${answers(until)}` : '')
  const said = el('strong', is, has)
  // Three dots that move, as where somebody writes.
  if (is === 'writing') said.prepend(el('span', 'dots', el('i', ''), el('i', ''), el('i', '')))
  return said
}

/** @param {Extract<Stands, { is: 'unsent' | 'sent' }>} stands @param {boolean} late */
const sent = (stands, late) => {
  if (stands.is === 'unsent') return late ? 'Not sent to anybody yet' : 'On its way'
  const to = stands.to && nameOf(stands.to)
  if (late) return `${to ?? 'Nobody'} ${to ? 'hasn’t' : 'has'} read it yet`
  return to ? `Sent to ${to}` : 'Sent'
}

/** @param {Drawn} entry @param {HTMLElement[]} files as `attached` made them */
export function line(entry, files) {
  const time = entry.at ? clock(new Date(entry.at)) : ''
  /** @param {...string} words */
  const foot = (...words) => el('small', 'quiet', [...words, time].filter(Boolean).join(' · '))
  if (entry.kind === 'merged') return el('li', 'theirs', el('p', '', ...linked(entry.prs.join(' '))), foot('Merged'))
  if (entry.kind === 'answer' || entry.kind === 'note') {
    return el('li', 'theirs', el('p', '', ...(entry.text === null ? [`${entry.kind === 'note' ? 'A note' : 'An answer'} that is hidden on this page`] : [...(entry.kind === 'note' && entry.late ? [el('b', '', `Why ${entry.late.row} ran over, ${entry.late.part}: `)] : []), ...worded(entry.text)])), ...files, foot(entry.by ? nameOf(entry.by) : 'A member'))
  }
  const words = entry.kind === 'word' && !entry.stands ? foot(reading(entry.readers)) : foot()
  if (entry.kind === 'word' && entry.stands) {
    const { stands, readers } = entry
    words.prepend(stands.is === 'sent' || stands.is === 'unsent' ? el('strong', 'sent', sent(stands, Number(patience(entry)) <= 0)) : having(stands, readers), ...(time ? [' · '] : []))
  }
  return el('li', 'yours', el('p', '', ...worded(entry.text)), ...files, words, ...outcome(entry.settled))
}

/** Whether a sentence was said after `since`; one without a time stands at the start of its day. @param {Said} entry @param {string} since */
export const after = (entry, since) => (entry.at ? Date.parse(entry.at) > Date.parse(since) : entry.day > since.slice(0, 10))
