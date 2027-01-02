// How one entry of a talk looks, and what of it the talk asks: whether the page draws it, and when it was said.

import { clock, el, linked, moment, worded } from '../dom.js'
import { nameOf } from '../named.js'
import { numbered } from '../waiting.js'

/** @import { ByOlder, Reads, Said, Settled, Stands, WordReader } from '../answers.js' */

/** A member reads a word within seconds, or at the end of the step it is in. */
const LATE_MS = 2 * 60_000

/** A `question` is none of them: it stands here with its buttons, as one that waits on him. */
const KINDS = ['word', 'said', 'answer', 'note', 'merged', 'ended']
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

/** The decisions whose sentences he unfolded: one that is drawn anew stays open. @type {Set<string>} */
const unfolded = new Set()
/** @param {number} count @param {string} one @param {string} more */
const counted = (count, one, more) => (count ? [`${count} ${count === 1 ? one : more}`] : [])

/** How far an older decision is that is said to settle a sentence. @param {ByOlder} one */
const second = ({ by, doubt }) => {
  if (!by) return 'Waits for a second person, who says whether they fit'
  return doubt ? `${nameOf(by)} doubts that they fit, so you are asked: ${doubt}` : `${nameOf(by)} confirmed that they fit`
}

/** His sentences that get no work of their own, and those that older words of his settle, folded. @param {Settled} decision */
function unbuilt({ id, without_work = [], by_older = [] }) {
  if (!without_work.length && !by_older.length) return []
  const waits = by_older.filter((one) => !one.by).length
  const title = [
    ...counted(without_work.length, 'sentence gets no work', 'sentences get no work'),
    ...counted(by_older.length - waits, 'goes by your older words', 'go by your older words'),
    ...counted(waits, 'waits for a second person', 'wait for a second person'),
  ].join(' · ')
  const item = el('details', 'unbuilt', el('summary', '', title), el('ul', '',
    ...by_older.map((one) => el('li', '', el('q', '', one.newer),
      el('small', '', `Instead: ${one.instead}`),
      ...(one.question ? [el('small', '', `You were asked before: ${one.question}`)] : []),
      el('small', '', `Your older words, ${one.decision}: “${one.words}”`),
      el('small', '', `Why they fit: ${one.fits}`),
      el('small', one.by ? '' : 'waits', second(one)))),
    ...without_work.map(({ text, why }) => el('li', '', el('q', '', text), el('small', '', why === 'settled' ? 'The decision holds it' : 'It asks for nothing'))),
  ))
  item.open = unfolded.has(id)
  item.addEventListener('toggle', () => void (item.open ? unfolded.add(id) : unfolded.delete(id)))
  return [item]
}

/** The decisions that stand on a sentence. @param {Settled[]} settled */
const outcome = (settled) =>
  settled.flatMap((decision) => {
    const { id, text, replaced_by } = decision
    return [
      el('p', `settled${replaced_by ? ' over' : ''}`, el('small', '', replaced_by ? `Decision, replaced by ${replaced_by}` : 'Decision'), ...(text === null ? numbered('A decision of yours that is hidden on this page', id) : [text])),
      ...unbuilt(decision),
    ]
  })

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

/** What of a talk names its piece: in that of a piece nothing, in that of a task its end, and where the task has several each entry. @typedef {'none' | 'ends' | 'all'} Names */

/** How a piece ended. @param {Extract<Drawn, { kind: 'ended' }>} entry @param {Names} names */
function ended({ row, end, into = [], prs }, names) {
  const what = names !== 'none' ? row : 'This piece'
  const how = { done: 'is done', dropped: 'was dropped', split: `was split into ${into.join(', ') || 'other pieces'}` }[end] ?? 'ended'
  return [`${what} ${how}`, ...(prs.length ? [': ', ...linked(prs.join(' '))] : [])]
}

/**
 * @param {Drawn} entry @param {HTMLElement[]} files as `attached` made them
 * @param {{ names?: Names, acts?: HTMLElement[] }} [at] `acts`: what he can do with it
 */
export function line(entry, files, { names = 'none', acts = [] } = {}) {
  const time = entry.at ? clock(new Date(entry.at)) : ''
  const of = names === 'all' && 'row' in entry && entry.kind !== 'ended' ? (entry.row ?? '') : ''
  /** @param {...string} words */
  const foot = (...words) => el('small', 'quiet', [...words, of, time].filter(Boolean).join(' · '))
  switch (entry.kind) {
    case 'ended':
      return el('li', 'theirs', el('p', '', ...ended(entry, names)), foot())
    case 'merged':
      return el('li', 'theirs', el('p', '', ...linked(entry.prs.join(' '))), foot('Merged'))
    case 'answer':
    case 'note':
      return el('li', 'theirs', el('p', '', ...(entry.text === null ? [`${entry.kind === 'note' ? 'A note' : 'An answer'} that is hidden on this page`] : [...(entry.kind === 'note' && entry.late ? [el('b', '', `Why ${entry.late.row} ran over, ${entry.late.part}: `)] : []), ...worded(entry.text)])), ...files, foot(entry.by ? nameOf(entry.by) : 'A member'))
    case 'said':
      return el('li', 'yours', el('p', '', ...worded(entry.text)), ...files, foot(), ...outcome(entry.settled))
    case 'word': {
      const { stands, readers } = entry
      // A browser that isn't his shows by its name.
      const from = entry.browser ? [`from ${entry.browser}`] : []
      const words = foot(...(stands ? [] : [reading(readers)]), ...from)
      if (stands) words.prepend(stands.is === 'sent' || stands.is === 'unsent' ? el('strong', 'sent', sent(stands, Number(patience(entry)) <= 0)) : having(stands, readers), ...(words.textContent ? [' · '] : []))
      return el('li', 'yours', el('p', '', ...worded(entry.text)), ...files, words, ...acts, ...outcome(entry.settled))
    }
  }
}

/** Whether a sentence was said after `since`; one without a time stands at the start of its day. @param {Said} entry @param {string} since */
export const after = (entry, since) => (entry.at ? Date.parse(entry.at) > Date.parse(since) : entry.day > since.slice(0, 10))
