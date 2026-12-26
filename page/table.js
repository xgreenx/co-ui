// The table of epics and their pieces, on a page of its own: it loads nothing of the space, so it stands while the rest
// of the page fails. It reads `page.table` whenever the marks say that something moved, and the talk of a row once it
// is opened; a comment goes as the owner's word about that row.

import { byId, clock, day, el, linked, moment, prLink } from './dom.js'
import { finger, lifted } from './finger.js'
import { sending } from './say/sending.js'
import { askWord, say } from './send.js'
import { AGAIN_MS, follow, read } from './source.js'

/** @import { Marks, Said, Table, TableEpic, TableRow, TableStage, Talk, Word } from './answers.js' */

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
/** The rows he opened, by key, with their epic and row, and what he has written in each but not sent. @type {Map<string, { task: string, row: string }>} */
const opened = new Map()
/** @type {Map<string, string>} */
const drafts = new Map()
/** How the last comment at each row went, which outlives a redraw. @type {Map<string, { text: string, bad: boolean }>} */
const told = new Map()
/** The rows whose comment is on its way. */
const going = new Set()
/** The comments of each opened row with their answers, by key, as last read; null where they did not load. @type {Map<string, Said[] | null>} */
const talks = new Map()
/** Each epic's place on the page and its head, which stay from one read to the next. @type {Map<string, { section: HTMLElement, head: HTMLButtonElement }>} */
const sections = new Map()
/** Each piece as last drawn, with what it was drawn from: one whose answer is the same stays as it is. @type {Map<string, { from: string, node: HTMLElement }>} */
const pieces = new Map()

/**
 * Makes `nodes` the children of `place`, in their order. Those that leave go first, so a node that is there already and
 * keeps its order is not touched: a marked text, the keyboard and a press on it outlive the read.
 * @param {HTMLElement} place @param {Element[]} nodes
 */
function settle(place, nodes) {
  const kept = new Set(nodes)
  for (const child of [...place.children]) if (!kept.has(child)) child.remove()
  nodes.forEach((node, i) => {
    const here = place.children[i]
    if (here !== node) place.insertBefore(node, here ?? null)
  })
}

/**
 * Where the keyboard is in a piece, to give it back once the piece is drawn anew: the piece's key, and the control as
 * its kind, its first class and its place among those alike.
 * @returns {{ key: string, like: string, nth: number } | undefined}
 */
function held() {
  const on = document.activeElement
  const piece = on instanceof HTMLElement ? on.closest('.piece') : null
  if (!(on instanceof HTMLElement) || !(piece instanceof HTMLElement) || !piece.dataset.key) return undefined
  const like = on.localName + (on.classList[0] ? `.${on.classList[0]}` : '')
  return { key: piece.dataset.key, like, nth: [...piece.querySelectorAll(like)].indexOf(on) }
}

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
  const all = [epic.id, epic.title ?? '', row.id, row.label ?? '', row.stage ? STAGES[row.stage] : '', ...row.owners, row.free_for ?? '',
    row.next ?? '', ...(row.plain ? [row.plain.what, row.plain.why, row.plain.gives] : [])]
  return all.join(' ').toLowerCase().includes(words)
}

/** How many rows stand at each stage. @param {TableEpic['sum']} sum */
const stages = (sum) =>
  /** @type {TableStage[]} */ (Object.keys(STAGES)).filter((stage) => sum.stages[stage]).map((stage) => `${sum.stages[stage]} ${STAGES[stage]}`).join(' · ')

/** @param {TableEpic} epic @param {TableRow[]} rows */
function epicOf(epic, rows) {
  const closed = shut.has(epic.id) && !find.value.trim()
  let at = sections.get(epic.id)
  if (!at) {
    const head = el('button', 'epic-head')
    head.type = 'button'
    head.addEventListener('click', () => {
      shut.has(epic.id) ? shut.delete(epic.id) : shut.add(epic.id)
      localStorage.setItem(SHUT, JSON.stringify([...shut]))
      draw()
    })
    at = { section: el('section', 'epic', el('h2', '', head)), head }
    sections.set(epic.id, at)
  }
  // The head stays and its words change, so the keyboard stays on it; its arrow is drawn by its style.
  at.head.replaceChildren(`${epic.place === null ? '' : `${epic.place}. `}${epic.title ?? epic.id}`,
    el('span', 'quiet', `${counted(epic.sum.rows, 'piece')}, ${counted(epic.sum.points, 'point')}`),
    el('span', 'quiet', stages(epic.sum)))
  at.head.ariaExpanded = `${!closed}`
  settle(at.section, [at.section.firstElementChild ?? at.head, ...(closed ? [] : rows.map((row) => pieceOf(epic, row)))])
  return at.section
}

/** @param {TableEpic} epic @param {TableRow} row */
function pieceOf(epic, row) {
  // Talk not read yet and talk that did not load are told apart, which JSON's null for both would not.
  const talk = talks.has(row.key) ? talks.get(row.key) ?? 'lost' : 'unread'
  const from = JSON.stringify([epic.id, row, opened.has(row.key), talk, told.get(row.key) ?? null, going.has(row.key)])
  const was = pieces.get(row.key)
  if (was?.from === from) return was.node
  const what = el('button', 'what', row.plain?.what ?? row.label ?? row.id)
  what.type = 'button'
  what.ariaExpanded = `${opened.has(row.key)}`
  what.addEventListener('click', () => {
    opened.has(row.key) ? opened.delete(row.key) : opened.set(row.key, { task: epic.id, row: row.id })
    draw()
    if (opened.has(row.key)) void talkOf(row.key)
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
  const place = el('div', 'place', el('b', '', row.place === null ? '' : `${row.place}`), row.global === null ? '' : el('div', '', `#${row.global}`))
  place.title = row.global === null ? 'Its place in the epic' : `Its place in the epic; #${row.global} among all pieces${row.set ? ', set by hand' : ''}`

  const piece = el('article', `piece${row.cancelled ? ' off' : ''}`, place, body, stage, who)
  piece.dataset.key = row.key
  if (opened.has(row.key)) piece.append(openOf(epic, row))
  pieces.set(row.key, { from, node: piece })
  return piece
}

/** The row's comments with their answers, and the field for a new one. @param {TableEpic} epic @param {TableRow} row */
function openOf(epic, row) {
  const box = el('div', 'open')
  const talk = talks.get(row.key)
  if (talk === undefined) box.append(el('p', 'quiet', 'The comments are being read…'))
  else if (talk === null) box.append(el('p', 'quiet', 'The comments did not load; they are read again with the table.'))
  else {
    const words = talk.filter((said) => said.kind === 'word')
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
  // A press that took the focus ends on the button it began on: nothing is drawn before it is over.
  field.addEventListener('blur', async () => {
    if (!waiting) return
    await lifted()
    setTimeout(draw)
  })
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
    // What he wrote while it went stays.
    if (!refused && drafts.get(row.key)?.trim() === text) drafts.delete(row.key)
    draw()
    if (!refused) void talkOf(row.key)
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

/** Reads the comments of an opened row with their answers, every part of them. @param {string} key */
async function talkOf(key) {
  const at = opened.get(key)
  if (!at) return
  /** @type {Said[]} */
  const all = []
  try {
    /** @type {string | null} */
    let before = null
    do {
      /** @type {Talk} */
      const part = await read('page.talk', new AbortController().signal, { task: at.task, row: at.row, ...(before && { before }) })
      all.push(...part.entries)
      before = part.next
    } while (before)
    talks.set(key, all)
  } catch {
    talks.set(key, null)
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
  // The first piece in sight stays where it stands on the screen, whatever comes or grows above it.
  const seen = [...list.querySelectorAll('.piece')].find((piece) => piece.getBoundingClientRect().bottom > 0)
  const key = seen instanceof HTMLElement ? seen.dataset.key : undefined
  const top = seen?.getBoundingClientRect().top
  const keyboard = held()
  const words = find.value.toLowerCase().trim()
  const epics = table.epics
    .map((epic) => /** @type {const} */ ([epic, epic.rows.filter((row) => shows(epic, row, words))]))
    .filter(([epic, rows]) => rows.length || (!words && !epic.rows.length))
  settle(list, epics.length ? epics.map(([epic, rows]) => epicOf(epic, rows)) : [el('p', 'quiet', words ? 'Nothing has these words.' : 'No open epic.')])
  const { sum } = table
  byId('sum').textContent = `${counted(table.epics.length, 'epic')}, ${counted(sum.rows, 'piece')}, ${counted(sum.points, 'point')}` +
    (sum.cancelled ? `, ${sum.cancelled} cancelled` : '') +
    (table.hidden ? `, ${table.hidden} not shown` : '') +
    (table.unread_in.length ? `. Not read: ${table.unread_in.join(', ')}` : '')
  // A piece drawn anew takes the keyboard back on the control that had it.
  const back = keyboard && !list.contains(document.activeElement) ? pieces.get(keyboard.key)?.node : undefined
  const control = back?.isConnected ? back.querySelectorAll(keyboard?.like ?? '')[keyboard?.nth ?? 0] : undefined
  if (control instanceof HTMLElement) control.focus({ preventScroll: true })
  const now = key && pieces.get(key)?.node
  if (now && now.isConnected && top !== undefined) scrollBy(0, now.getBoundingClientRect().top - top)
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
        for (const key of opened.keys()) void talkOf(key)
      }
      marks = next
    } catch {
      tell('The table did not load; it tries again by itself', true)
      await new Promise((done) => setTimeout(done, AGAIN_MS))
    }
  }
}

finger()
find.addEventListener('input', draw)
gone.addEventListener('change', draw)
void run()
