// The table of epics and their pieces, on a page of its own: it loads nothing of the space, so it stands while the rest
// of the page fails. co tells it each change by itself. It reads the talk of a row while that is opened; a comment goes
// as the owner's word about that row.

import { AGAIN_MS, byId, clock, day, el, moment, plainButton, prLink, styled } from './dom.js'
import { attached } from './files.js'
import { finger, lifted } from './finger.js'
import { store, stored } from './kept.js'
import { sending } from './say/sending.js'
import { askWord, say, seen } from './send.js'
import { settle } from './settle.js'
import { REST_MS, follow, read } from './source.js'
import { still } from './still.js'
import { Things } from './stream.js'
import { summed } from './summed.js'
import { handing } from './talk/lead.js'
import { aging, known, line, patience, turns } from './talk/line.js'
import { readBy } from './talk/reads.js'

/** @import { Drawn } from './talk/line.js' */
/** @import { Answered, Awaited, Marks, Named, Review, RowRequest, Table, TableCancelled, TableEpic, TableRow, TableStage, Talk, TimePart, TimeUsed, Word } from './answers.js' */

/** What each stage is called for the reader, in their order. @type {Record<TableStage, string>} */
const STAGES = {
  stopped: 'stopped', waiting: 'waiting', not_started: 'not started', working: 'working', in_review: 'in review',
  ready_to_merge: 'ready to merge', unreleased: 'merged, waits for a version', merged: 'merged', live: 'live',
}
/** The marks that move a row's talk. */
const TALKS = /** @type {const} */ (['store', 'mail', 'unnamed'])
/** Where the closed epics are kept between visits. */
const SHUT = 'table-shut'

const list = byId('epics')
const find = /** @type {HTMLInputElement} */ (byId('find'))
const gone = /** @type {HTMLInputElement} */ (byId('gone'))
const stopped = /** @type {HTMLInputElement} */ (byId('stopped'))
const all = /** @type {HTMLButtonElement} */ (byId('all'))
const bar = /** @type {HTMLElement} */ (document.querySelector('.table-bar'))

/** @type {Table | undefined} */
let table
/** The epics he closed. @type {Set<string>} */
const shut = new Set()
// Only this browser keeps them; a kept value that is no list of names closes none.
const kept = stored(SHUT)
if (Array.isArray(kept)) for (const id of kept) if (typeof id === 'string') shut.add(id)
/** How much he has not read at each row, by key. @type {Map<string, number>} */
let unread = new Map()
/** The rows he opened, by key, with their epic and row, and what he has written in each but not sent. @type {Map<string, { task: string, row: string }>} */
const opened = new Map()
/** @type {Map<string, string>} */
const drafts = new Map()
/** How the last comment at each row went, which outlives a redraw. @type {Map<string, { text: string, bad: boolean }>} */
const told = new Map()
/** The rows whose comment is on its way. */
const going = new Set()
/** The talk of each opened row by key, as last read: its entries that the page can draw, the newest first, the place of the newest one that he sees here or on his own list, whether it has others, and who reads a new comment; null where it did not load. @type {Map<string, { said: Drawn[], newest: string | undefined, lacks: boolean, goes: Talk['goes_to'] } | null>} */
const talks = new Map()
/** How many reads of a talk have begun. */
let asks = 0
/** Which of them gave each row the last talk that came, by key. @type {Map<string, number>} */
const askedAs = new Map()
/** Each epic's place on the page and its head, which stay from one read to the next. @type {Map<string, { section: HTMLElement, head: HTMLButtonElement, sums: HTMLElement, place: Place }>} */
const sections = new Map()
/** Each piece as last drawn, with what it was drawn from: one whose answer is the same stays as it is. Its minutes count on by themselves. @type {Map<string, { from: string, node: HTMLElement, counts: Count[] }>} */
const pieces = new Map()
/** The rows he cancelled here, by key, with their place among their epic's rows then: each stays there, struck through, until the page is loaded again, so nothing slides under his pointer. @type {Map<string, number>} */
const struck = new Map()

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
  lost.parentElement?.toggleAttribute('hidden', !bad)
  byId('read').textContent = bad ? '' : text
  refusing = false
}
/** Whether what stands there says why a press of his was not done: it stays until he closes it or presses again. */
let refusing = false
/** Tells how a reading went, but over a refusal: co writes the refused word down too, so a reading follows it at once. @param {string} text @param {boolean} [bad] */
const tellRead = (text, bad) => refusing || tell(text, bad)

/**
 * Whether a row is drawn for the words he filters by. The name of a stage finds the rows at that stage alone, the
 * stopped ones too where they are left out; and while the words are a part of such a name, the next step, which often
 * names a stage to come, does not count.
 * @param {TableEpic} epic @param {TableRow} row @param {string} words
 */
function shows(epic, row, words) {
  const names = Object.values(STAGES)
  const stage = row.stage ? STAGES[row.stage] : ''
  if (names.includes(words)) return stage === words
  if (row.stage === 'stopped' && !stopped.checked) return false
  const next = names.some((name) => name.includes(words)) ? [] : [row.next ?? '', ...(row.waits ?? []).map(calledOf)]
  return !words || has([...named(epic, row), stage, ...row.owners, row.free_for ?? '', ...next], words)
}

/** The row of a key, of whichever epic. @param {string} key */
const rowNow = (key) => table?.epics.flatMap((epic) => epic.rows).find((row) => row.key === key)

/** What a piece waits for, in plain words. @param {Awaited} one */
function calledOf(one) {
  switch (one.kind) {
    case 'piece': return one.name ?? 'a piece that no open plan has'
    case 'request': return `${one.repo}#${one.number}`
    case 'question': return `${one.to === 'owner' ? 'your answer' : one.to ? `the answer of the ${one.to}` : 'the answer to a question'}${one.what ? `: ${one.what}` : ''}`
    case 'release': return one.tag ? `the release ${one.tag} of ${one.repo}` : `a release of ${one.repo} that is still a draft`
    case 'run': return 'the end of a test run'
  }
}

/** One thing a piece waits for: a piece on the table is a button to its line, a request a link. @param {Awaited} one */
function awaitedOf(one) {
  const called = calledOf(one)
  /** @type {Node | string} */
  let what = called
  if (one.kind === 'request') what = prLink(one, called)
  else if (one.kind === 'piece' && rowNow(one.key)) {
    const to = el('button', 'to', called)
    to.type = 'button'
    to.addEventListener('click', () => show(one.key))
    what = to
  }
  return el('li', '', what, one.never ? ' (it never comes: the plan has to change)' : '')
}

/** Brings the line of a piece in sight, whatever hides it: the filter, its epic closed, or the stopped ones left out. @param {string} key */
function show(key) {
  const epic = table?.epics.find((epic) => epic.rows.some((row) => row.key === key))
  const row = rowNow(key)
  if (!epic || !row) return
  if (!shows(epic, row, sought())) find.value = ''
  if (!shows(epic, row, '')) stopped.checked = true
  if (shut.delete(epic.id)) store(SHUT, [...shut])
  draw()
  const node = pieces.get(key)?.node
  node?.scrollIntoView({ block: 'center' })
  const what = node?.querySelector('.what')
  if (what instanceof HTMLElement) what.focus({ preventScroll: true })
}

/** Whether a cancelled row has the words he filters by: it is at no stage. @param {TableEpic} epic @param {TableCancelled} row @param {string} words */
const showsGone = (epic, row, words) => !words || !Object.values(STAGES).includes(words) && has([...named(epic, row), 'cancelled'], words)

/** The words that name a row and say what it is. @param {TableEpic} epic @param {TableRow | TableCancelled} row */
const named = (epic, row) => [epic.id, epic.title ?? '', row.id, row.label ?? '', ...(row.plain ? [row.plain.what, row.plain.why, row.plain.gives] : [])]
/** @param {(string | null)[]} all @param {string} words */
const has = (all, words) => all.join(' ').toLowerCase().includes(words)

/** The epic as the last read has it, for a press made on what an older read drew. @param {string} id */
const epicNow = (id) => table?.epics.find((epic) => epic.id === id)

/**
 * Sends a press that changes the work, and says how it went; the table is read again once co wrote it.
 * @param {Word} word @param {string} doing what it does, for the reader @returns {Promise<string | null>} why it was not done
 */
async function press(word, doing) {
  tell(`${doing}…`)
  const refused = await sent(word)
  tell(refused ? `NOT done: ${refused}` : `${doing}: done`, !!refused)
  refusing = !!refused
  return refused
}

/** The piece being dragged, or the epic, by its key. @type {{ epic: string, row?: string } | undefined} */
let dragged
/** The mouse or the finger that drags it: another finger moves nothing and ends nothing. @type {number | undefined} */
let draggedBy
/** Where the pointer that drags is. @type {{ clientX: number, clientY: number } | undefined} */
let pointer
/** How near the edge of what is in sight a drag scrolls, in pixels, and how fast at the edge and past it, in pixels a millisecond. */
const EDGE = 80
const FASTEST = 3
/** Takes away the mark of where it would go: nothing is sent from here. */
function unaim() {
  for (const one of list.querySelectorAll(':is(.piece, .epic):is(.over, .under)')) one.classList.remove('over', 'under')
}
/** Where a dragged thing would go: before this node or after it. @param {Element} node @param {{ clientY: number }} event */
function aim(node, event) {
  const { top, height } = node.getBoundingClientRect()
  const after = event.clientY > top + height / 2
  unaim()
  node.classList.add(after ? 'under' : 'over')
  return after
}
/** Marks where what is dragged would go now, if anywhere. */
function aimNow() {
  if (!dragged || !pointer) return
  const node = under(dragged, pointer)
  node ? aim(node, pointer) : unaim()
}
function dropped() {
  dragged = draggedBy = pointer = undefined
  unaim()
  for (const one of list.querySelectorAll('.dragging')) one.classList.remove('dragging')
}

/**
 * The place, the first being 1, that puts a thing right before or after another. co counts places over its whole order,
 * which holds what the page never shows too, so the other's place is the measure, never where it stands on the page.
 * None where the other stands outside the order.
 * @param {{ place: number }} what @param {{ place: number }} by @param {boolean} after
 */
function beside(what, by, after) {
  const at = by.place - (what.place < by.place ? 1 : 0) + (after ? 1 : 0)
  return at === what.place ? undefined : at
}

/** What stands still on the screen at the next drawing, in place of the first piece in sight. @type {{ node: () => Element | undefined, top: number } | undefined} */
let anchor
/**
 * A move of his on its way, by the keys of the pieces or the ids of the epics. The drawing that brings it keeps `still`
 * where it stands and `moved` in sight; what others change meanwhile is drawn without that. `landed` tells whether the
 * table has the move: nothing while its order is the one he moved in, false where somebody else's move came first.
 * @typedef {{ still: string, moved: string, arrows: boolean, landed: () => boolean | undefined }} Moving
 * @type {Moving | undefined}
 */
let moving
/** The piece of a key, or the epic of an id, as last drawn. @param {string} key */
const nodeOf = (key) => pieces.get(key)?.node ?? sections.get(key)?.section
/** Sends a move; a refused one is awaited no more. @param {Moving} one @param {Word} word @param {string} doing */
async function move(one, word, doing) {
  moving = one
  const refused = await press(word, doing)
  if (refused && moving === one) moving = undefined
  return refused
}
/** Scrolls as little as brings a piece, or the beginning of an epic, whole in sight. @param {Element | null | undefined} node */
function inSight(node) {
  if (!node?.isConnected) return
  const free = sight(node.matches('.piece'))
  const { top, bottom } = node.getBoundingClientRect()
  const end = node.matches('.epic') ? top + (node.firstElementChild?.getBoundingClientRect().height ?? 0) : bottom
  // One taller than the room shows its beginning.
  const by = Math.min(top - free.top, Math.max(0, end - free.bottom))
  if (by) scrollBy({ top: by, behavior: 'instant' })
}

/**
 * Puts a piece of an epic right before or after another of it; what it sent comes back as the refusal, if any. The other
 * stands still as it lands, or after the arrows, which moved it on the page already, the piece itself.
 * @param {string} task @param {string} row @param {string | undefined} by @param {boolean} after @param {boolean} [arrows]
 */
function placeRow(task, row, by, after, arrows = false) {
  const both = () => [row, by].map((id) => epicNow(task)?.rows.find((one) => one.id === id))
  const epic = epicNow(task)
  const [what, other] = both()
  const at = what && other && other !== what ? beside(what, other, after) : undefined
  if (!epic || !what || !other || !at) return
  const { base } = epic
  const landed = () => epicNow(task)?.base === base ? undefined : stands(both(), after)
  return move({ still: arrows ? what.key : other.key, moved: what.key, arrows, landed }, { says: 'place_row', task, row, at, base }, `Moving ${row}`)
}
/** Puts an epic right before or after another, as `placeRow` a piece. @param {string} task @param {string | undefined} by @param {boolean} after @param {boolean} [arrows] */
function placeTask(task, by, after, arrows = false) {
  const both = () => [task, by].map((id) => id === undefined ? undefined : epicNow(id))
  const [what, other] = both()
  const at = what && other && other !== what ? beside(what, other, after) : undefined
  if (!table || !other || !at) return
  const base = table.bases.board
  const landed = () => table?.bases.board === base ? undefined : stands(both(), after)
  return move({ still: arrows ? task : other.id, moved: task, arrows, landed }, { says: 'place_task', task, at, base }, `Moving ${task}`)
}
/** Whether the first stands right before the second, or after it. @param {({ place: number } | undefined)[]} both @param {boolean} after */
const stands = ([what, other], after) => !!what && !!other && beside(what, other, after) === undefined

/** How long after his last arrow press the place goes: each press counts, and one place is sent. */
const STEPS_MS = 600
/** The arrow presses on one handle that are not sent yet; they moved it on the page at once. @type {{ what: { epic: string, row?: string }, node: Element, steps: number, timer: ReturnType<typeof setTimeout> | undefined } | undefined} */
let stepping

/**
 * Moves a piece or an epic a place on the page by an arrow. The one beside it moves around it, so the keyboard stays on
 * its handle; none past the ends.
 * @param {{ epic: string, row?: string }} what @param {Element} node its piece or epic @param {1 | -1} by
 */
function step(what, node, by) {
  if (stepping && stepping.node !== node) sendSteps()
  const other = by > 0 ? node.nextElementSibling : node.previousElementSibling
  if (!other?.matches(what.row === undefined ? '.epic' : '.piece:not(.off)')) return
  if (by > 0) node.before(other)
  else node.after(other)
  inSight(node)
  stepping ??= { what, node, steps: 0, timer: undefined }
  stepping.steps += by
  clearTimeout(stepping.timer)
  stepping.timer = setTimeout(sendSteps, STEPS_MS)
}
/**
 * Sends where the arrows put it: right after the one before it now, or right before the one after it. A drawing that
 * waited for it comes with the answer the place brings, or at once where nothing went or it was refused.
 */
function sendSteps() {
  const was = stepping
  stepping = undefined
  if (!was) return
  clearTimeout(was.timer)
  const { what, node, steps } = was
  const other = steps > 0 ? node.previousElementSibling : node.nextElementSibling
  const by = other instanceof HTMLElement ? (what.row === undefined ? other.dataset.epic : other.dataset.key?.slice(what.epic.length + 1)) : undefined
  const going = !steps || by === undefined ? undefined : what.row === undefined ? placeTask(what.epic, by, steps > 0, true) : placeRow(what.epic, what.row, by, steps > 0, true)
  if (!going) return draw()
  void going.then((refused) => refused && draw())
}

/** The first and the last line of the window that show an epic, below the bar, or a piece, below its epic's head too. @param {boolean} piece */
function sight(piece) {
  const head = piece ? list.querySelector('.epic > h2')?.getBoundingClientRect().height ?? 0 : 0
  return { top: bar.getBoundingClientRect().bottom + head, bottom: innerHeight }
}

/**
 * Scrolls while something is dragged near an edge, the faster the nearer, and past it too: a piece as far as its epic
 * goes. What lies under the pointer then is where it would land.
 * @param {{ epic: string, row?: string }} what @param {number} last when it last looked
 */
function pull(what, last) {
  requestAnimationFrame((now) => {
    if (dragged !== what) return
    if (pointer) {
      const { top, bottom } = sight(what.row !== undefined)
      const own = what.row === undefined ? list : sections.get(what.epic)?.section
      const { top: first = top, bottom: end = bottom } = own?.getBoundingClientRect() ?? {}
      const near = Math.min((bottom - pointer.clientY) / EDGE, 1)
      const nearTop = Math.min((pointer.clientY - top) / EDGE, 1)
      const by = near < 1 && end > bottom ? 1 - Math.max(near, 0) : nearTop < 1 && first < top ? Math.max(nearTop, 0) - 1 : 0
      if (by) {
        const far = by * FASTEST * (now - last)
        scrollBy({ top: far > 0 ? Math.min(far, end - bottom) : Math.max(far, first - top), behavior: 'instant' })
        aimNow()
      }
    }
    pull(what, now)
  })
}

/** What a dragged thing would land on under the pointer: a piece of its own epic, or another epic. Past an edge it is what stands at the edge. @param {{ epic: string, row?: string }} what @param {{ clientX: number, clientY: number }} at */
function under(what, at) {
  const { top, bottom } = sight(what.row !== undefined)
  const node = document.elementFromPoint(at.clientX, Math.max(top + 1, Math.min(at.clientY, bottom - 1)))
  if (what.row === undefined) return node?.closest('.epic') ?? null
  const own = sections.get(what.epic)?.section
  if (!node || !own?.contains(node)) return null
  const piece = node.closest('.piece')
  if (piece) return piece.matches('.off') ? null : piece
  // On the epic's own head, or on its last line.
  const pieces = own.querySelectorAll('.piece:not(.off)')
  const first = pieces[0]
  return first && at.clientY < first.getBoundingClientRect().top ? first : pieces[pieces.length - 1] ?? null
}

/** Puts what was dragged before or after the node it was let go on. @param {{ epic: string, row?: string }} what @param {Element} node @param {boolean} after */
function land(what, node, after) {
  if (!(node instanceof HTMLElement)) return
  if (what.row === undefined) placeTask(what.epic, node.dataset.epic, after)
  else placeRow(what.epic, what.row, node.dataset.key?.slice(what.epic.length + 1), after)
}

/**
 * A handle that drags a piece or an epic, with a mouse or a finger alike, and moves it a place with the arrow keys.
 * @param {string} name @param {{ epic: string, row?: string }} what
 */
function grip(name, what) {
  const handle = el('button', 'grip', '⠿')
  handle.type = 'button'
  handle.ariaLabel = `Move ${name}: drag it, or press the up and down arrows`
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return
    dragged = what
    draggedBy = event.pointerId
    pull(what, performance.now())
    handle.setPointerCapture(event.pointerId)
    handle.closest('.piece, .epic')?.classList.add('dragging')
  })
  handle.addEventListener('keydown', (event) => {
    const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (!by) return
    event.preventDefault()
    const node = handle.closest(what.row === undefined ? '.epic' : '.piece')
    if (node) step(what, node, by)
  })
  // He leaves the handle: what the arrows did goes at once.
  handle.addEventListener('blur', () => {
    if (stepping?.node.contains(handle)) sendSteps()
  })
  return handle
}

// The window hears the rest of a drag: a piece drawn anew meanwhile takes its handle, and what that would hear, away.
addEventListener('pointermove', (event) => {
  if (!dragged || event.pointerId !== draggedBy) return
  pointer = { clientX: event.clientX, clientY: event.clientY }
  aimNow()
})
addEventListener('pointerup', (event) => {
  if (!dragged || event.pointerId !== draggedBy) return
  const node = under(dragged, event)
  const after = !!node && aim(node, event)
  const what = dragged
  dropped()
  if (node) land(what, node, after)
})
addEventListener('pointercancel', (event) => {
  if (event.pointerId === draggedBy) dropped()
})

/** @typedef {{ node: HTMLInputElement, holds: (place: number | null) => void }} Place */
/**
 * A field with the place of a piece or an epic: a number typed there goes once, on Enter or as he leaves the field.
 * `holds` tells it the place that holds.
 * @param {string} label @param {(at: number) => Promise<string | null> | undefined} send @returns {Place}
 */
function placeField(label, send) {
  const node = el('input', 'global')
  node.type = 'number'
  node.min = '1'
  node.ariaLabel = label
  // The place that holds, which a send that went through moves: the field keeps its node while it has the keyboard.
  let stands = ''
  // What was sent last: the arrows step the number one at a time.
  let asked = ''
  const put = async () => {
    const at = Number(node.value)
    if (node.value === asked) return
    const going = Number.isInteger(at) && at >= 1 && node.value !== stands ? send(at) : undefined
    if (!going) {
      node.value = asked = stands
      return
    }
    const sending = (asked = node.value)
    // A place that co refused does not hold: the field says the one that does.
    if (await going) node.value = asked = stands
    else stands = sending
  }
  node.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') void put()
  })
  node.addEventListener('blur', () => {
    void put()
    void left()
  })
  return { node, holds: (place) => void (node.value = asked = stands = place === null ? '' : `${place}`) }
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
      if (sought()) return
      shut.has(epic.id) ? shut.delete(epic.id) : shut.add(epic.id)
      keepShut(epic.id)
    })
    const name = epic.title ?? epic.id
    const handle = grip(name, { epic: epic.id })
    const place = placeField(`Place of ${name} among all epics`, (at) =>
      table && press({ says: 'place_task', task: epic.id, at, base: table.bases.board }, `Moving ${epic.id}`))
    const sums = el('p', 'quiet sums')
    const section = el('section', 'epic', el('h2', '', handle, place.node, head), sums)
    section.dataset.epic = epic.id
    at = { section, head, sums, place }
    sections.set(epic.id, at)
  }
  // The head stays and its words change, so the keyboard stays on it; its arrow is drawn by its style.
  at.head.textContent = at.head.title = epic.title ?? epic.id
  at.place.holds(epic.place)
  const part = rows.length < epic.sum.rows ? `${rows.length} shown of ` : ''
  at.sums.textContent = [`${part}${counted(epic.sum.rows, 'piece')}, ${counted(epic.sum.points, 'point')}`, stages(epic.sum)].filter(Boolean).join(' · ')
  at.head.ariaExpanded = `${!closed}`
  const words = sought()
  at.head.ariaDisabled = `${!!words}`
  const seen = closed ? [] : gonesOf(epic, words)
  const gones = seen.filter((row) => !struck.has(row.key)).map((row) => goneOf(epic, row))
  const drawn = closed ? [] : rows.map((row) => pieceOf(epic, row))
  const here = seen.filter((row) => struck.has(row.key))
  for (const row of here.sort((one, other) => (struck.get(one.key) ?? 0) - (struck.get(other.key) ?? 0))) {
    drawn.splice(Math.min(struck.get(row.key) ?? 0, drawn.length), 0, goneOf(epic, row))
  }
  settle(at.section, [at.section.firstElementChild ?? at.head, at.sums, ...drawn, ...gones])
  return at.section
}

/**
 * Keeps which epics are closed, and draws them. The head of the epic `id` stays where it stands on the screen, also when
 * it stood at the top over pieces that go.
 * @param {string | undefined} id
 */
function keepShut(id) {
  store(SHUT, [...shut])
  const section = id === undefined ? undefined : sections.get(id)?.section
  const top = section?.firstElementChild?.getBoundingClientRect().top
  if (section && top !== undefined) anchor = { node: () => section, top }
  draw()
}

/** The words he filters by. They open each epic that has them, so nothing is closed or opened meanwhile. */
const sought = () => find.value.toLowerCase().trim()

/** Whether an epic is open now. */
const anyOpen = () => !!table?.epics.some((epic) => !shut.has(epic.id))

/** The cancelled rows of an epic that are drawn: those cancelled here, and all once he asks, with his words. @param {TableEpic} epic @param {string} words */
const gonesOf = (epic, words) => epic.cancelled.filter((row) => (gone.checked || struck.has(row.key)) && showsGone(epic, row, words))

/** A cancelled row, which a press takes back. @param {TableEpic} epic @param {TableCancelled} row */
function goneOf(epic, row) {
  const from = JSON.stringify(['gone', epic.id, row])
  const was = pieces.get(row.key)
  if (was?.from === from) return was.node
  const back = el('button', 'button back', 'Take back')
  back.type = 'button'
  back.dataset.name = `Take ${row.key} back`
  back.addEventListener('click', () => void press({ says: 'undo', word: row.word }, `Taking ${row.id} back`))
  // Take back stands under the name, not where Cancel stood: a second press there undoes nothing.
  const piece = el('article', 'piece off', el('div', 'place'), el('div', 'taken', el('span', 'what', row.plain?.what ?? row.label ?? row.id), back),
    el('div', 'stage', el('span', 'tag', 'cancelled'), el('div', 'next', moment(row.at))),
    el('div', 'who', el('div', 'quiet', row.points === null ? 'no points' : counted(row.points, 'point'))))
  piece.dataset.key = row.key
  pieces.set(row.key, { from, node: piece, counts: [] })
  return piece
}

/** @param {TableEpic} epic @param {TableRow} row */
function pieceOf(epic, row) {
  // Talk not read yet and talk that did not load are told apart, which JSON's null for both would not.
  const talk = talks.has(row.key) ? talks.get(row.key) ?? 'lost' : 'unread'
  const news = unread.get(`${epic.id}/${row.id}`) ?? 0
  const from = JSON.stringify([epic.id, row, news, opened.has(row.key), talk, talks.get(row.key)?.said.map((entry) => Number(patience(entry)) <= 0), told.get(row.key) ?? null, going.has(row.key),
    // A piece it waits for is a button only while the table has it.
    (row.waits ?? []).map((one) => one.kind === 'piece' && !!rowNow(one.key))])
  const was = pieces.get(row.key)
  if (was?.from === from) return was.node
  const what = el('button', 'what', row.plain?.what ?? row.label ?? row.id)
  what.type = 'button'
  what.ariaExpanded = `${opened.has(row.key)}`
  what.addEventListener('click', () => {
    opened.has(row.key) ? opened.delete(row.key) : opened.set(row.key, { task: epic.id, row: row.id })
    draw()
    if (opened.has(row.key)) {
      void talkOf(row.key)
      void hear()
    }
  })
  const body = el('div', '', what)
  if (row.plain) for (const [heading, text] of /** @type {const} */ ([['Why: ', row.plain.why], ['Gives us: ', row.plain.gives]])) if (text) body.append(el('p', 'why', el('b', '', heading), text))
  if (row.comments || news) {
    body.append(el('span', 'talked', ...(row.comments ? [counted(row.comments, 'comment')] : []), ...(row.comments && news ? [', '] : []), ...(news ? [el('span', 'new', `${news} new`)] : [])))
  }

  const stage = el('div', 'stage', el('span', `tag ${row.stage ?? ''}`, row.stage ? STAGES[row.stage] : 'not read yet'))
  if (row.waits) {
    stage.append(el('div', 'next', row.waits.length ? `${row.next ?? 'waits for'}:` : `${row.next ?? 'waits for'} something that this page does not show`))
    if (row.waits.length) stage.append(el('ul', 'next', ...row.waits.map(awaitedOf)))
  } else if (row.next) stage.append(el('div', 'next', row.next))
  if (row.steps) stage.append(el('div', 'next', `${row.steps.done} of ${row.steps.all} steps`))
  /** @type {Count[]} */
  const counts = []
  const { time } = row
  if (time) stage.append(ticking(counts, el('div', 'next'), (now) => timeOf(time, now)))
  if (row.late) stage.append(el('div', 'next', `late for ${row.late.part}: `, el('q', '', row.late.text)))
  for (const request of row.requests.filter(({ state }) => state !== 'merged')) {
    stage.append(el('div', 'next', prLink(request, `${request.repo}#${request.number}`), request.state === 'draft' ? ' (draft)' : ''))
    if (request.reviews?.length) stage.append(el('ul', 'next reviews', ...request.reviews.map((review) => reviewOf(request, review, counts))))
  }

  const name = row.label ?? row.id
  const cancel = el('button', 'plain cancel', 'Cancel')
  cancel.type = 'button'
  cancel.ariaLabel = `Cancel ${name}`
  cancel.dataset.name = `Cancel ${row.key}`
  // Noted as the press goes, since the table that lists it cancelled may come before the answer; a refusal takes it back.
  // Its place is among what is drawn, the pieces struck before it counted.
  cancel.addEventListener('click', async () => {
    const piece = cancel.closest('.piece')
    const place = piece?.parentElement ? [...piece.parentElement.querySelectorAll(':scope > .piece')].indexOf(piece) : -1
    if (place >= 0) struck.set(row.key, place)
    if (await press({ says: 'cancel', task: epic.id, row: row.id }, `Cancelling ${row.id}`)) struck.delete(row.key)
  })
  const who = el('div', 'who', row.owners.join(', ') || (row.free_for ? `free for a ${row.free_for}` : 'nobody'),
    el('div', 'quiet', row.points === null ? 'no points' : counted(row.points, 'point')), cancel)

  const handle = grip(name, { epic: epic.id, row: row.id })
  // Its place among all pieces: a number of its own, or the one its epic gives it.
  const global = placeField(`Place of ${name} among all pieces${row.set ? ', set by hand' : ''}`, (at) =>
    table && press({ says: 'set_row', task: epic.id, row: row.id, at, base: table.bases.global }, `Moving ${row.id}`))
  global.holds(row.global)
  const place = el('div', 'place', handle, el('b', '', `${row.place}`), global.node)
  if (row.set) {
    const unset = el('button', 'plain unset', '✕')
    unset.type = 'button'
    unset.ariaLabel = `Give ${name} back the place its epic gives it`
    unset.dataset.name = `Unset ${row.key}`
    unset.addEventListener('click', () => {
      if (table) void press({ says: 'unset_row', task: epic.id, row: row.id, base: table.bases.global }, `Moving ${row.id}`)
    })
    place.append(unset)
  }

  const piece = el('article', 'piece', place, body, stage, who)
  piece.dataset.key = row.key
  if (dragged?.epic === epic.id && dragged.row === row.id) piece.classList.add('dragging')
  if (opened.has(row.key)) piece.append(openOf(epic, row))
  pieces.set(row.key, { from, node: piece, counts })
  return piece
}

/** The files of each entry as they were made: a picture made again is blank until it has loaded. @type {Map<string, HTMLElement[]>} */
const files = new Map()
/** @param {string} key of its row @param {Drawn} entry */
function filesOf(key, entry) {
  if (!('files' in entry) || !entry.files?.length) return []
  const name = JSON.stringify([key, entry.place, entry.files])
  const made = files.get(name) ?? attached(entry.files)
  files.set(name, made)
  return made
}

/** The row's talk, the newest last, and the field for a new comment. @param {TableEpic} epic @param {TableRow} row */
function openOf(epic, row) {
  const box = el('div', 'open')
  const talk = talks.get(row.key)
  if (talk === undefined) box.append(el('p', 'quiet', 'The comments are being read…'))
  else if (talk === null) box.append(el('p', 'quiet', 'The comments did not load; they are read again with the table.'))
  else {
    const days = Map.groupBy(talk.said.toReversed(), (entry) => day(entry.at ?? entry.day))
    // A question stands on his own list: alone here, it still counts as seen.
    const asked = days.size || !talk.newest ? [] : [el('ul', '', el('li', 'theirs', el('p', '', 'A question waits for you on your list.')))]
    const log = el('div', 'log', ...asked, ...[...days].flatMap(([date, said]) => [el('h3', '', date), el('ul', '', ...said.map((entry) => line(entry, filesOf(row.key, entry), { acts: entry.kind === 'word' ? lead.at(entry.id, !!entry.to_lead) : [] })))]))
    // A newer talk may be read while this one still stands.
    log.dataset.newest = talk.newest
    box.append(talk.newest ? log : el('p', 'quiet', 'No comment yet.'))
    if (talk.lacks) box.append(el('p', 'quiet', 'Some of what was said is not shown here.'))
  }
  const field = el('textarea', '')
  field.rows = 2
  field.placeholder = 'Your comment'
  field.value = drafts.get(row.key) ?? ''
  field.addEventListener('input', () => drafts.set(row.key, field.value))
  field.addEventListener('blur', left)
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
  box.append(el('p', 'readby', readBy(talk?.goes)), field, send, status)
  return box
}

const sends = sending(askWord, say)
const lead = handing(sends, () => { for (const key of opened.keys()) void talkOf(key) })
/** Sends a word; gives why it did not go, or nothing. @param {Word} word @returns {Promise<string | null>} */
async function sent(word) {
  const went = await sends(word, [])
  if ('refused' in went) return went.refused
  pressed = true
  rested()
  return 'again' in went ? 'no answer came; it may have gone, look before you send it again' : null
}

/** The newest place of each row's talk that co heard he was shown. @type {Map<string, string>} */
const marked = new Map()
/** Sees the newest line of each talk that stands in the table. */
let sights = new IntersectionObserver(() => {})
/** Tells co how far he was shown the talk of each opened row, once the end of its newest line is in sight. */
function shown() {
  sights.disconnect()
  /** @type {Map<Element, () => void>} */
  const ends = new Map()
  // What the bar and an epic's head cover is not in sight.
  sights = new IntersectionObserver((all) => {
    for (const { isIntersecting, target } of all) if (isIntersecting && !document.hidden) ends.get(target)?.()
  }, { rootMargin: `${-Math.ceil(sight(true).top)}px 0px 0px` })
  for (const [key, at] of opened) {
    const log = pieces.get(key)?.node.querySelector('.log')
    const place = log instanceof HTMLElement ? log.dataset.newest : undefined
    const end = log?.querySelector(':scope > ul:last-of-type > li:last-child > :last-child')
    if (!place || !end?.isConnected || marked.get(key) === place) continue
    ends.set(end, () => {
      if (marked.get(key) === place) return
      marked.set(key, place)
      seen(at.task, place, at.row).catch(() => marked.delete(key))
    })
    sights.observe(end)
  }
}

/** Reads the talk of an opened row, every part of it. @param {string} key */
async function talkOf(key) {
  const at = opened.get(key)
  if (!at) return
  const mine = ++asks
  // Several reads of one row may be on their way, and one that began earlier may end last.
  const outdated = () => mine < (askedAs.get(key) ?? 0)
  /** @type {Drawn[]} */
  const all = []
  let lacks = false
  /** @type {string | undefined} */
  let newest
  /** @type {Talk['goes_to']} */
  let goes
  try {
    /** @type {string | null} */
    let before = null
    do {
      /** @type {Talk} */
      const part = await read('page.talk', new AbortController().signal, { task: at.task, row: at.row, ...(before && { before }) })
      goes ??= part.goes_to
      newest ??= part.entries.find((entry) => known(entry) || entry.kind === 'question')?.place
      all.push(...part.entries.filter(known))
      // A question stands on his own list.
      lacks ||= part.hidden > 0 || part.entries.some((entry) => !known(entry) && entry.kind !== 'question')
      before = part.next
    } while (before)
    if (outdated()) return
    talks.set(key, { said: all, newest, lacks, goes })
    askedAs.set(key, mine)
    // Nothing is drawn anew while he writes, and then he wants to know who reads it.
    const by = pieces.get(key)?.node.querySelector('.readby')
    if (by && by.textContent !== readBy(goes)) by.textContent = readBy(goes)
  } catch {
    if (outdated()) return
    talks.set(key, null)
  }
  draw()
}

/** Draws what came while he was in a field, once he left it. A press that took the focus ends on the button it began on: nothing is drawn before it is over. */
async function left() {
  if (!waiting) return
  await lifted()
  setTimeout(draw)
}

/** Notes where the buttons that change the work stand now: one that came or moved just now takes no press. */
const steady = still([list], '.cancel, .unset, .back, .lead > .button')

function draw() {
  if (!table) return
  // An answer that comes while he writes, or while his arrow presses wait to go, waits until they end: it would put
  // the pieces back where they stood.
  if (stepping || (document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement) && list.contains(document.activeElement)) {
    waiting = true
    return
  }
  waiting = false
  const landed = moving?.landed()
  const { still, moved } = landed && moving || {}
  if (landed !== undefined) moving = undefined
  // The first piece in sight stays where it stands on the screen, whatever comes or grows above it; as a move lands, the one it names.
  // Less than a pixel of it is none.
  const covered = sight(true).top + 1
  const seen = [...list.querySelectorAll('.piece')].find((piece) => piece.getBoundingClientRect().bottom > covered)
  const key = still && nodeOf(still)?.isConnected ? still : seen instanceof HTMLElement ? seen.dataset.key : undefined
  const top = key && nodeOf(key)?.getBoundingClientRect().top
  const keep = anchor ?? (key && typeof top === 'number' ? { node: () => nodeOf(key), top } : undefined)
  anchor = undefined
  const keyboard = held()
  const words = sought()
  const epics = table.epics
    .map((epic) => /** @type {const} */ ([epic, epic.rows.filter((row) => shows(epic, row, words))]))
    .filter(([epic, rows]) => rows.length || gonesOf(epic, words).length || (!words && !epic.rows.length && (stopped.checked || !epic.paused)))
  settle(list, epics.length ? epics.map(([epic, rows]) => epicOf(epic, rows)) : [el('p', 'quiet', words ? 'Nothing has these words.' : 'No open epic.')])
  all.disabled = !!words
  all.textContent = anyOpen() ? 'Close all' : 'Open all'
  const { sum } = table
  const drawn = epics.reduce((all, [, rows]) => all + rows.length, 0)
  const gones = table.epics.reduce((all, epic) => all + epic.cancelled.length, 0)
  byId('sum').textContent = `${counted(table.epics.length, 'epic')}, ${drawn < sum.rows ? `${drawn} shown of ` : ''}${counted(sum.rows, 'piece')}, ${counted(sum.points, 'point')}` +
    (gones ? `, ${gones} cancelled` : '') +
    (table.hidden ? `. ${table.hidden} not shown: their words name something this page never shows` : '') +
    (table.unread_in.length ? `. Not read: ${table.unread_in.join(', ')}` : '')
  // A piece drawn anew takes the keyboard back on the control that had it.
  const back = keyboard && !list.contains(document.activeElement) ? pieces.get(keyboard.key)?.node : undefined
  const control = back?.isConnected ? back.querySelectorAll(keyboard?.like ?? '')[keyboard?.nth ?? 0] : undefined
  if (control instanceof HTMLElement) control.focus({ preventScroll: true })
  const now = keep?.node()
  if (keep && now?.isConnected) scrollBy(0, now.getBoundingClientRect().top - keep.top)
  if (moved) inSight(nodeOf(moved))
  aimNow()
  steady()
  shown()
  clearTimeout(ages)
  const soon = aging([...opened.keys()].flatMap((key) => talks.get(key)?.said ?? []))
  ages = soon === undefined ? undefined : setTimeout(late, soon)
}

/** Until the next comment that nobody has read is late. @type {ReturnType<typeof setTimeout> | undefined} */
let ages
/** A comment is late by now, and says so once he presses nothing. */
async function late() {
  const mine = ages
  await lifted()
  if (mine === ages) draw()
}

/** Ends the waits for a change once the page is hidden. */
let looks = new AbortController()
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return looks.abort()
  rested()
  shown()
})

/** The signal of a wait for a change, as soon as the page is in view: co works out nothing for a page that nobody sees. */
async function inView() {
  while (document.hidden) await new Promise((done) => document.addEventListener('visibilitychange', done, { once: true }))
  if (looks.signal.aborted) looks = new AbortController()
  return looks.signal
}

/** Whether co took a word of his that no ask has followed yet: the next goes at once and brings what became of it. */
let pressed = false
/** Ends the rest between two asks. */
let rested = () => {}
/** Waits before the next ask, unless he pressed something or comes back to the page. */
async function rest() {
  if (pressed) return
  const { promise, resolve } = Promise.withResolvers()
  rested = () => resolve(undefined)
  const timer = setTimeout(rested, REST_MS)
  await promise
  clearTimeout(timer)
}

/** Draws the table, then again with what changed since, as co tells it. */
async function run() {
  const things = new Things()
  /** What the last ask came to; `failed` stays until the table loads again, since the page says so. @type {'nothing' | 'news' | 'failed'} */
  let last = 'nothing'
  for (;;) {
    if (last === 'news') {
      await rest()
      last = 'nothing'
    }
    const signal = await inView()
    const anew = pressed
    pressed = false
    try {
      const news = await things.next(['table', 'mail'], signal, undefined, anew)
      if (things.unread('table')) throw new Error('co can’t read the table')
      if (!news && last !== 'failed') continue
      last = 'news'
      table = summed(things)
      unread = new Map(things.mail().tasks.flatMap(({ task, rows }) => rows.map((one) => [`${task}/${one.row}`, one.unread])))
      tellRead(`Read ${clock(new Date())}${things.unread('mail') ? ', but not what is new in the comments' : ''}`)
      // The arrows moved it on the page already: drawn before co has the move, it would go back for a moment.
      if (moving?.arrows && moving.landed() === undefined) continue
      draw()
    } catch {
      if (signal.aborted) continue
      last = 'failed'
      tellRead('The table did not load; it tries again by itself', true)
      await again()
    }
  }
}

let hearing = false
/** Reads the talk of each opened row again when something was said, while one is opened. */
async function hear() {
  if (hearing) return
  hearing = true
  /** @type {Marks | undefined} */
  let marks
  while (opened.size) {
    const signal = await inView()
    try {
      const next = await follow(marks, signal)
      const moved = !marks || TALKS.some((mark) => next[mark] !== marks?.[mark])
      // A turn that began or ended changes only who works on a piece, and who has a word without an answer.
      const turned = next.staff !== marks?.staff
      for (const key of opened.keys()) if (moved || (turned && turns(talks.get(key)?.goes, talks.get(key)?.said ?? []))) void talkOf(key)
      marks = next
    } catch {
      if (!signal.aborted) await again()
    }
  }
  hearing = false
}

/** Nothing announces when an answer can come. */
const again = () => new Promise((done) => setTimeout(done, AGAIN_MS))

finger()
find.addEventListener('input', draw)
byId('unlost').addEventListener('click', () => tell(''))
gone.addEventListener('change', draw)
stopped.addEventListener('change', draw)
all.addEventListener('click', () => {
  // The epic he reads stays in sight, by its head.
  const at = [...list.querySelectorAll('.epic')].find((epic) => epic.getBoundingClientRect().bottom > bar.getBoundingClientRect().bottom)
  if (anyOpen()) for (const epic of table?.epics ?? []) shut.add(epic.id)
  else shut.clear()
  keepShut(at instanceof HTMLElement ? at.dataset.epic : undefined)
})
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !dragged) return
  event.preventDefault()
  dropped()
})
new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${bar.offsetHeight}px`)).observe(bar)
void run()

/** Minutes as co writes them: `0 min`, `1 h`, `10 h 5 min`. @param {number} minutes */
const minutes = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`)

/** Whole minutes from `at` to `now`. @param {string} at @param {number} now */
const since = (at, now) => Math.max(0, Math.floor((now - Date.parse(at)) / 60_000))

/** A row's time as co tells it, counted to `now`: `40 min of 55 min used: 25 min of work, 10 min for reviews, 5 min in queues; 15 min left`. @param {TimeUsed} time @param {number} now */
function timeOf({ given, parts, at, runs, merged }, now) {
  const grown = (/** @type {TimePart} */ part) => (runs === part ? since(at, now) : 0)
  const [work, reviews, queue] = [parts.work + grown('work'), parts.reviews + grown('reviews'), parts.queue + grown('queues')]
  const used = work + reviews + queue
  const left = used <= given ? `${minutes(given - used)} left` : `${minutes(used - given)} over`
  const ago = merged ? `; merged ${minutes(since(merged, now))} ago` : ''
  return `${minutes(used)} of ${minutes(given)} used: ${minutes(work)} of work, ${minutes(reviews)} for reviews, ${minutes(queue)} in queues; ${left}${ago}`
}

/** A text that changes with the minutes. @typedef {{ node: HTMLElement, says: (now: number) => string }} Count */

/** `node` with what `says` tells now, and in `counts` for the minutes to come. @param {Count[]} counts @param {HTMLElement} node @param {Count['says']} says */
function ticking(counts, node, says) {
  node.textContent = says(Date.now())
  counts.push({ node, says })
  return node
}

/** @param {Named} by */
const reader = (by) => (by === 'held' ? el('span', 'reader', 'somebody whom this page does not name') : el('b', 'reader', by.known))

/** Whether a chat stands open or is on its way: no second one comes over it. */
let chats = false

/** A button with the reader's name that opens the chat of their session. @param {RowRequest} request @param {string} name */
function chatOf(request, name) {
  const key = `${name} at ${request.owner}/${request.repo}#${request.number}`
  const button = plainButton('to reader', () => {
    if (chats) return
    chats = true
    const piece = button.closest('.piece')
    void styled(import('./review.js'), 'review.css').then(
      ({ review }) => review(request, name, () => {
        chats = false
        // The piece may have been drawn anew meanwhile, and its button with it. Another piece may have the same request.
        const drawn = piece instanceof HTMLElement ? pieces.get(piece.dataset.key ?? '')?.node.querySelectorAll('button.reader') ?? [] : []
        const now = button.isConnected ? button : [...drawn].find((one) => one instanceof HTMLElement && one.dataset.name === key)
        if (now instanceof HTMLElement) now.focus({ preventScroll: true })
      }),
      () => {
        chats = false
        tell('The chat did not load; press again', true)
      },
    )
  }, name)
  button.dataset.name = key
  button.title = 'Opens the chat of their session'
  return button
}

/** `dev-1 asked for changes 5 min ago`. @param {Answered} answer @param {Count[]} counts */
const answerOf = ({ by, decision, at }, counts) => [
  reader(by), ' ',
  el('span', decision, decision === 'approve' ? 'approved' : 'asked for changes'), ' ',
  ticking(counts, el('span', ''), (now) => `${minutes(since(at, now))} ago`),
]

/** How a review stands: who reads it, what was answered, or why nobody reads it. @param {RowRequest} request @param {Review} review @param {Count[]} counts @returns {(Node | string)[]} */
function standingOf(request, review, counts) {
  switch (review.stands) {
    case 'given':
      return answerOf(review, counts)
    case 'read':
      return [review.by === 'held' ? reader(review.by) : chatOf(request, review.by.known), ' ', ticking(counts, el('span', ''), (now) => `reads for ${minutes(since(review.since, now))}`)]
    case 'free':
      return [ticking(counts, el('span', ''), (now) => `free for ${minutes(since(review.since, now))}`)]
    case 'waits_for_design':
      return ['waits for the answer about the design']
    case 'nobody_can':
      return ['nobody can take it now']
    case 'stopped':
      return ['its work is stopped']
    // A newer co may know more states than this page.
    default:
      return ['waits']
  }
}

/** A review of a request: its role, how it stands, and what was answered in it before. @param {RowRequest} request @param {Review} review @param {Count[]} counts */
const reviewOf = (request, review, counts) =>
  el('li', review.stands, `${review.group.join(' or ').replaceAll('-', ' ')}: `, ...standingOf(request, review, counts),
    ...review.before.map((answer) => el('div', 'before', 'before: ', ...answerOf(answer, counts))))

// co sends times as moments, so the page counts the minutes on.
setInterval(() => {
  const now = Date.now()
  for (const { counts } of pieces.values()) for (const { node, says } of counts) node.textContent = says(now)
}, 60_000)
