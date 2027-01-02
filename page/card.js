// The card of a task: one screen of tiles, each of which opens over the whole card and goes back. The tile that waits on
// the owner acts in place. Its layout follows its own size, so it stands in any place.

import { behind } from './behind.js'
import { asks, questions } from './card/asks.js'
import { bubble, glass } from './card/corner.js'
import { decided } from './card/decisions.js'
import { urgent } from './card/first.js'
import { heading } from './card/head.js'
import { planned } from './card/piece.js'
import { listing } from './card/pieces.js'
import { specified } from './card/spec.js'
import { standing } from './card/status.js'
import { working } from './card/team.js'
import { TITLES, button, icon, tile } from './card/tile.js'
import { held } from './held.js'
import { another, called, el } from './dom.js'
import { plan, said } from './source.js'
import { planetOf, talkOf } from './space/ids.js'
import { big } from './space/inner.js'
import { steady } from './steady.js'
import { talk } from './talk.js'
import { rowIn } from './talk/reads.js'
import { listed } from './waiting.js'

/** @import { Parts, Task } from './answers.js' */
/** @import { buttons } from './press.js' */
/** @import { ways } from './say/ways.js' */
/** @typedef {import('./card/tile.js').Name} Name */

export { walk } from './walk.js'

export { beside } from './beside.js'

export { rest } from './card/rest.js'

/** The one talk of every card, so that what was typed is there again when a card is. @type {ReturnType<typeof talk> | undefined} */
let spoken

/**
 * @param {HTMLElement} place
 * @param {ReturnType<typeof buttons>} acts
 * @param {ReturnType<typeof ways>} says
 * @param {() => void} close
 * @param {() => void} turned another question stands on it
 * @param {{ open: (page: Name) => void, shut: () => void, on: () => (() => void) | undefined }} step a page of it opens by a step that "back" takes again; `on` leads to a question on another card, where one waits
 */
export function card(place, acts, says, close, turned, step) {
  const top = heading(button('round glass', 'Close', close, icon('close')))

  const status = tile('status', step.open)
  const needs = tile('needs', step.open)
  const decisions = tile('decisions', step.open)
  const features = tile('spec', step.open)
  const pieces = tile('parts', step.open)
  const team = tile('team', step.open)
  const { firm, drop, fold, beside } = glass()
  const talks = bubble(() => step.open('chat'))
  const chat = talks.place
  const unread = el('p', 'tile glass unread', 'What waits for you can’t be read right now.')
  const home = el('div', 'home', top.place, ...[status, needs, decisions, pieces, team, features].map((one) => one.place), unread)
  const first = urgent(needs, home, acts, says, turned, step.on)

  const back = button('round glass', 'Back', step.shut, icon('back'))
  const asking = questions(acts, says, back)
  const asked = asks(acts, says, back)
  const stands = standing(status, says, back)
  const taken = decided(decisions)
  const goals = specified(features)
  const list = listing(pieces)
  const crew = working(team)
  const words = (spoken ??= talk(says.send, (name) => says.goes(talkOf(name).task), async (name, place) => {
    const { task, row } = talkOf(name)
    return (await import('./send.js')).seen(task, place, row)
  }))
  const plans = planned()
  /** What stands on the card. @type {Parameters<typeof show> | undefined} */
  let stood
  /** A piece is told by the plan alone. */
  const again = () => void (stood?.[2] !== undefined && show(...stood))
  const takes = held(plan, ({ rows, spec }) => {
    plans.read(rows)
    goals.read(spec)
    crew.read(rows)
    list.read(rows)
    again()
  }, () => {
    plans.lost()
    list.lost()
    goals.lost()
    again()
  })
  /** What each page holds. @type {Record<Name, HTMLElement[]>} */
  const inside = {
    status: stands.page,
    needs: [asking.place],
    decisions: taken.page,
    spec: goals.page,
    parts: list.page,
    team: crew.page,
    chat: [words.place],
  }
  const name = el('h3', '')
  const body = el('div', 'inside')
  const page = el('section', 'page glass', el('div', 'head', back, name), body)
  page.hidden = true
  const planet = behind(() => deck)
  const deck = el('article', 'deck', planet.place, home, page, drop, chat, firm)
  deck.addEventListener('pointerdown', beside)
  place.replaceChildren(deck)

  /** The page that is open. @type {Name | undefined} */
  let at
  /** How many questions its page holds, those answered just now among them. */
  let waiting = 0
  /** The task that stands on it, or the piece by the id of its planet. @type {string | undefined} */
  let id
  /** The name of the task whose piece stands on it; none for a task. @type {string | undefined} */
  let within

  /** @param {Name} which @param {number} [stood] how far down it stood until the card was read anew: nothing leads him elsewhere then @param {string} [message] the id of the one that the chat opens at */
  function open(which, stood, message) {
    at = which
    const from = which === 'chat' ? chat : { status, needs, decisions, spec: features, parts: pieces, team }[which].place
    const [box, whole] = [from.getBoundingClientRect(), home.getBoundingClientRect()]
    page.style.transformOrigin = `${box.x + box.width / 2 - whole.x}px ${box.y + box.height / 2 - whole.y}px`
    page.className = `page glass ${which}`
    name.textContent = which === 'chat' && within && id && talkOf(id).row === undefined ? `Chat of ${within}` : TITLES[which]
    body.replaceChildren(...inside[which])
    page.hidden = false
    home.inert = drop.hidden = true
    fold()
    chat.hidden = which === 'chat'
    body.scrollTop = stood ?? 0
    if (which === 'chat') words.opened({ anew: stood !== undefined, said: message })
    if (which === 'needs' && stood === undefined) asking.to(first.asks())
    if (which === 'status' && id && !within) stands.opened(id)
    if (stood === undefined && !words.place.contains(document.activeElement)) back.focus({ preventScroll: true })
  }

  /** Goes back to the tiles. */
  function shut() {
    page.style.animation = ''
    if (!at) return
    const from = at === 'chat' ? chat : { status, needs, decisions, spec: features, parts: pieces, team }[at].opener
    at = undefined
    page.hidden = true
    asking.left()
    asked.left()
    home.inert = drop.hidden = chat.hidden = false
    // The tile of an answered question may be gone.
    ;(from.checkVisibility() ? from : top.title).focus({ preventScroll: true })
  }

  /** @param {Task} task @param {Parts} parts @param {string} [row] the id of the piece of it that stands here in its place */
  function show(task, parts, row) {
    stood = [task, parts, row]
    steady(body, body, () => fill(task, parts, row))
  }

  /** @param {Task} task @param {Parts} parts @param {string} [row] */
  function fill(task, parts, row) {
    const { waits } = parts
    const here = row === undefined ? task.id : planetOf(task.id, row)
    if (here !== id) {
      id = here
      another()
      planet.show(here)
      asking.clear()
      asked.clear()
      first.clear()
      list.fold()
      shut()
    }
    // Another plan may have pieces of the same names.
    if (takes.show(task.id)) {
      plans.clear()
      goals.another()
      crew.another()
      list.another()
    }
    const piece = row === undefined ? undefined : plans.piece(task, row, parts)
    within = row === undefined ? undefined : called(task)
    if (row === undefined) top.task(task)
    else top.piece(task, row, piece)
    const { row: named } = talkOf(here)
    // A decision for the whole task stands on the task's card alone.
    const settled = row === undefined ? task.decisions : task.decisions.filter((one) => named !== undefined && one.rows.includes(named))
    pieces.place.hidden = !!within
    decisions.place.hidden = !!within && !settled.length
    // The features are the whole task's. Its own tile says whether it stands, and until then it moves no other.
    if (within) features.place.hidden = true
    home.classList.toggle('piece', !!within)
    home.classList.toggle('bare', decisions.place.hidden)

    // What blocks a task is about no piece of it.
    const all = listed(waits).filter((wait) => wait.task === task.id)
    const own = row === undefined ? all : all.filter((wait) => named !== undefined && wait.row === named)
    const held = row === undefined ? task.rows : task.rows.filter((one) => one.id === row)
    unread.hidden = waits !== null
    first.show(own, waits !== null)
    const left = first.left()
    talks.show(left)
    asking.show(own, parts)
    waiting = own.length

    const mates = crew.show(task, parts, held)
    taken.show(settled)
    if (within) stands.piece(piece ?? plans.why(), mates, task, left)
    else {
      stands.show(task, parts, own, left, mates)
      list.show(task)
      goals.show(task)
    }
    // A piece without a name has the chat of its task.
    const names = named !== undefined ? 'none' : big(task) ? 'all' : 'ends'
    words.show(named === undefined ? task.id : here, (part, signal) => said(task.id, named, part, signal), (text, goes) => {
      const at = named ?? rowIn(goes, task.id)
      return { says: 'about', task: task.id, ...(at !== undefined && { row: at }), text }
    }, asked.show(named === undefined ? all : own, parts, names === 'all'), names)
  }

  return {
    show,
    /** Which page of it is open, at which question, and what has the keyboard there, for `stay`; none where the tiles stand. */
    stands: () => (at ? { page: at, key: first.asks(), y: body.scrollTop, had: page.contains(document.activeElement) ? document.activeElement : null } : undefined),
    /** Opens a page as it stood in the card that was cleared. @param {{ page: Name, key?: string, y: number, had: Element | null }} was */
    stay({ page: which, key, y, had }) {
      if (key !== undefined) first.ask(key)
      page.style.animation = 'none'
      open(which, y)
      if (had) (had instanceof HTMLElement && page.contains(had) ? had : back).focus({ preventScroll: true })
    },
    /** Reads what was said since. */
    again() {
      words.again()
      takes.again()
    },
    /** A member began or ended a turn, maybe the one in which it does what the talk asks. */
    turned: words.turned,
    /** Reads its deployments anew. */
    deployed: stands.deployed,
    /** Closes the slider; whether it was open. */
    fold,
    /** Whether something waits on the owner. */
    asked: () => !!first.left(),
    /** Shows this page of it, or the tiles; false for the page of what waits where nothing stands there. An open one stays. @param {Name} [which] @param {string} [message] the id of the one that the chat leads to */
    turn(which, message) {
      if (which === 'needs' && !waiting && at !== which) return false
      if (!which) shut()
      else if (which !== at) open(which, undefined, message)
      else if (message !== undefined) words.opened({ said: message })
      return true
    },
    /** The key of the question that stands, and the way to another. */
    asks: first.asks,
    /** @param {string} key */
    ask(key) {
      first.ask(key)
      if (at === 'chat') words.opened({ key })
      if (at === 'needs') asking.to(key)
    },
    /** No text of a task that may no longer be shown stays in the page. */
    clear() {
      first.clear()
      list.clear()
      words.clear()
      stands.clear()
      takes.clear()
      crew.clear()
      plans.clear()
      stood = undefined
      place.replaceChildren()
    },
  }
}
