// The table of epics and their pieces, on a page of its own: it loads nothing of the space, so it stands while the rest
// of the page fails. It reads `page.table` whenever the marks say that something moved, and the talk of a row once it
// is opened; a comment goes as the owner's word about that row.

import { byId, clock, day, el, linked, moment, prLink } from './dom.js'
import { sending } from './say/sending.js'
import { askWord, say } from './send.js'
import { AGAIN_MS, follow, read } from './source.js'

/** @import { Marks, Said, Table, TableEpic, TableRow, TableStage, Word } from './answers.js' */

/** What each stage is called for the reader, in their order. @type {Record<TableStage, string>} */
const STAGES = {
  stopped: 'stopped', waiting: 'waiting', not_started: 'not started', working: 'working', in_review: 'in review',
  ready_to_merge: 'ready to merge', unreleased: 'merged, waits for a version', merged: 'merged', live: 'live',
}
/** The marks that move the table. */
const MOVES = /** @type {const} */ (['store', 'prs', 'mail', 'unnamed'])
/** Where the closed epics are kept between visits. */
const SHUT = 'table-shut'

const list = byId('epics')
const find = /** @type {HTMLInputElement} */ (byId('find'))
const gone = /** @type {HTMLInputElement} */ (byId('gone'))

/** @type {Table | undefined} */
let table
/** The epics he closed. @type {Set<string>} */
const shut = new Set()
try {
  // Only this browser keeps them; a kept text that is no list of names closes none.
  const kept = JSON.parse(localStorage.getItem(SHUT) ?? '[]')
  if (Array.isArray(kept)) for (const id of kept) if (typeof id === 'string') shut.add(id)
} catch {
  // What is no list is none.
}
/** The rows he opened, and what he has written in each but not sent. */
const opened = new Set()
/** @type {Map<string, string>} */
const drafts = new Map()
/** How the last comment at each row went, which outlives a redraw. @type {Map<string, { text: string, bad: boolean }>} */
const told = new Map()
/** The rows whose comment is on its way. */
const going = new Set()
/** The talk of each opened row's epic, as last read; null where it did not load. @type {Map<string, Said[] | null>} */
const talks = new Map()
/** Whether an answer came while he was writing: it is drawn once he leaves the field, so nothing jumps under him. */
let waiting = false

/** A number of things, with its noun. @param {number} n @param {string} noun */
const counted = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`
/** @param {string} text @param {boolean} [bad] */
function tell(text, bad = false) {
  const lost = byId('lost')
  lost.textContent = bad ? text : ''
  byId('read').textContent = bad ? '' : text
}

/** Whether a row has the words he filters by. @param {TableEpic} epic @param {TableRow} row @param {string} words */
function shows(epic, row, words) {
  if (row.cancelled && !gone.checked) return false
  if (!words) return true
  const all = [epic.id, epic.title, row.id, row.label, row.stage ? STAGES[row.stage] : '', ...row.owners, row.free_for ?? '',
    row.next ?? '', ...(row.plain ? [row.plain.what, row.plain.why, row.plain.gives] : [])]
  return all.join(' ').toLowerCase().includes(words)
}

/** How many rows stand at each stage. @param {TableEpic['sum']} sum */
const stages = (sum) =>
  /** @type {TableStage[]} */ (Object.keys(STAGES)).filter((stage) => sum.stages[stage]).map((stage) => `${sum.stages[stage]} ${STAGES[stage]}`).join(' · ')

/** @param {TableEpic} epic @param {TableRow[]} rows */
function epicOf(epic, rows) {
  const closed = shut.has(epic.id) && !find.value.trim()
  const head = el('button', 'epic-head', `${closed ? '▸' : '▾'} ${epic.place}. ${epic.title}`,
    el('span', 'quiet', `${counted(epic.sum.rows, 'piece')}, ${counted(epic.sum.points, 'point')}`),
    el('span', 'quiet', stages(epic.sum)))
  head.type = 'button'
  head.ariaExpanded = `${!closed}`
  head.addEventListener('click', () => {
    shut.has(epic.id) ? shut.delete(epic.id) : shut.add(epic.id)
    localStorage.setItem(SHUT, JSON.stringify([...shut]))
    draw()
  })
  return el('section', 'epic', el('h2', '', head), ...(closed ? [] : rows.map((row) => pieceOf(epic, row))))
}

/** @param {TableEpic} epic @param {TableRow} row */
function pieceOf(epic, row) {
  const what = el('button', 'what', row.plain?.what ?? row.label)
  what.type = 'button'
  what.ariaExpanded = `${opened.has(row.key)}`
  what.addEventListener('click', () => {
    opened.has(row.key) ? opened.delete(row.key) : opened.add(row.key)
    draw()
    if (opened.has(row.key)) void talkOf(epic.id)
  })
  const body = el('div', '', what)
  if (row.plain) for (const [heading, text] of /** @type {const} */ ([['Why: ', row.plain.why], ['Gives us: ', row.plain.gives]])) if (text) body.append(el('p', 'why', el('b', '', heading), text))
  if (row.comments) {
    body.append(el('span', 'talked', counted(row.comments, 'comment'), ...(row.unseen ? [', ', el('span', 'new', `${counted(row.unseen, 'new answer')}`)] : [])))
  }

  const stage = el('div', 'stage', el('span', `tag ${row.cancelled ? '' : row.stage ?? ''}`, row.cancelled ? 'cancelled' : row.stage ? STAGES[row.stage] : 'not read yet'))
  if (row.next) stage.append(el('div', 'next', row.next))
  if (row.steps) stage.append(el('div', 'next', `${row.steps.done} of ${row.steps.all} steps`))
  for (const request of row.requests.filter(({ state }) => state !== 'merged')) {
    stage.append(el('div', 'next', prLink(request, `${request.repo}#${request.number}`), request.state === 'draft' ? ' (draft)' : ''))
  }

  const who = el('div', 'who', row.owners.join(', ') || (row.free_for ? `free for a ${row.free_for}` : 'nobody'),
    el('div', 'quiet', row.points === null ? 'no points' : counted(row.points, 'point')))
  const place = el('div', 'place', el('b', '', `${row.place}`), row.global === null ? '' : el('div', '', `#${row.global}`))
  place.title = row.global === null ? 'Its place in the epic' : `Its place in the epic; #${row.global} among all pieces${row.set ? ', set by hand' : ''}`

  const piece = el('article', `piece${row.cancelled ? ' off' : ''}`, place, body, stage, who)
  piece.dataset.key = row.key
  if (opened.has(row.key)) piece.append(openOf(epic, row))
  return piece
}

/** The row's comments with their answers, and the field for a new one. @param {TableEpic} epic @param {TableRow} row */
function openOf(epic, row) {
  const box = el('div', 'open')
  const talk = talks.get(epic.id)
  if (talk === undefined) box.append(el('p', 'quiet', 'The comments are being read…'))
  else if (talk === null) box.append(el('p', 'quiet', 'The comments did not load; they are read again with the table.'))
  else {
    const words = talk.filter((said) => said.kind === 'word' && said.row === row.id)
    if (!words.length) box.append(el('p', 'quiet', 'No comment yet.'))
    for (const word of words) {
      if (word.kind !== 'word') continue
      box.append(el('div', 'said', el('span', 'quiet', `You, ${word.at ? moment(word.at) : day(word.day)}`), ...linked(word.text)))
      for (const answer of talk) {
        if (answer.kind === 'answer' && answer.to === word.id) {
          box.append(el('div', 'said answer', el('span', 'quiet', `${answer.by ?? 'A member'}, ${answer.at ? moment(answer.at) : day(answer.day)}`), ...linked(answer.text ?? '')))
        }
      }
    }
  }
  const field = el('textarea', '')
  field.rows = 2
  field.placeholder = 'Your comment; the manager answers here'
  field.value = drafts.get(row.key) ?? ''
  field.addEventListener('input', () => drafts.set(row.key, field.value))
  field.addEventListener('blur', () => { if (waiting) setTimeout(draw) })
  const said = told.get(row.key)
  const status = el('p', `told${said?.bad ? ' bad' : ''}`, going.has(row.key) ? 'Sending…' : said?.text ?? '')
  status.setAttribute('role', 'status')
  const send = el('button', 'button', 'Send comment')
  send.type = 'button'
  send.disabled = going.has(row.key)
  send.addEventListener('click', async () => {
    const text = field.value.trim()
    if (!text) return
    going.add(row.key)
    draw()
    const refused = await sent({ says: 'about', task: epic.id, row: row.id, text })
    going.delete(row.key)
    told.set(row.key, refused ? { text: `NOT sent: ${refused}`, bad: true } : { text: 'Sent', bad: false })
    if (!refused) drafts.delete(row.key)
    draw()
    if (!refused) void talkOf(epic.id)
  })
  box.append(field, send, status)
  return box
}

const sends = sending(askWord, say)
/** Sends a word; gives why it did not go, or nothing. @param {Word} word @returns {Promise<string | null>} */
async function sent(word) {
  const went = await sends(word, [])
  if ('refused' in went) return went.refused
  return 'again' in went ? 'no answer came; it may have gone, look before you send it again' : null
}

/** Reads the talk of an epic for its opened rows. @param {string} task */
async function talkOf(task) {
  try {
    const talk = await read('page.talk', new AbortController().signal, { task })
    talks.set(task, talk.entries)
  } catch {
    talks.set(task, null)
  }
  draw()
}

function draw() {
  if (!table) return
  // An answer that comes while he writes waits until he leaves the field.
  if (document.activeElement instanceof HTMLTextAreaElement && list.contains(document.activeElement)) {
    waiting = true
    return
  }
  waiting = false
  const y = scrollY
  const words = find.value.toLowerCase().trim()
  const epics = table.epics
    .map((epic) => /** @type {const} */ ([epic, epic.rows.filter((row) => shows(epic, row, words))]))
    .filter(([epic, rows]) => rows.length || (!words && !epic.rows.length))
  list.replaceChildren(...epics.map(([epic, rows]) => epicOf(epic, rows)))
  if (!epics.length) list.append(el('p', 'quiet', words ? 'Nothing has these words.' : 'No open epic.'))
  const { sum } = table
  byId('sum').textContent = `${counted(table.epics.length, 'epic')}, ${counted(sum.rows, 'piece')}, ${counted(sum.points, 'point')}` +
    (sum.cancelled ? `, ${sum.cancelled} cancelled` : '') +
    (table.hidden ? `, ${table.hidden} not shown` : '') +
    (table.unread_in.length ? `. Not read: ${table.unread_in.join(', ')}` : '')
  scrollTo(0, y)
}

/** Reads the table, then again each time a mark that moves it moved. */
async function run() {
  /** @type {Marks | undefined} */
  let marks
  for (;;) {
    try {
      const next = await follow(marks, new AbortController().signal)
      if (!marks || MOVES.some((mark) => next[mark] !== marks?.[mark])) {
        table = await read('page.table', new AbortController().signal)
        tell(`Read ${clock(new Date())}`)
        draw()
        for (const task of new Set([...opened].map((key) => key.split('/')[0]))) void talkOf(task)
      }
      marks = next
    } catch {
      tell('The table did not load; it tries again by itself', true)
      await new Promise((done) => setTimeout(done, AGAIN_MS))
    }
  }
}

find.addEventListener('input', draw)
gone.addEventListener('change', draw)
void run()
