// The card of a task: one screen of tiles, each of which opens over the whole card and goes back. The tile that waits on
// the owner acts in place. Its layout follows its own size, so it stands in any place.

import { behind } from './behind.js'
import { asks, questions } from './card/asks.js'
import { urgent } from './card/first.js'
import { finished, state } from './card/pieces.js'
import { TITLES, button, edge, icon, part, ring, tile } from './card/tile.js'
import { COUNTS, deployments } from './deploys.js'
import { slider } from './glass.js'
import { held } from './held.js'
import { STEPS } from './map/planet.js'
import { nameOf } from './named.js'
import { crew, everyone, mates } from './team.js'
import { another, called, day, el, moment, prLink, style, swap } from './dom.js'
import { past } from './past.js'
import { history, plan, said } from './source.js'
import { talk } from './talk.js'
import { listed, numbered } from './waiting.js'

/** @import { Parts, Row, Task } from './answers.js' */
/** @typedef {import('./card/tile.js').Name} Name */
/** @import { buttons } from './press.js' */
/** @import { ways } from './say/ways.js' */

export { walk } from './walk.js'

export { beside } from './beside.js'

export { STAYS } from './card/first.js'

export { rest } from './card/rest.js'

// The style comes with the script: a card is never drawn without it.
await Promise.all([style('ask.css'), style('card.css'), style('say/field.css')])

/** Who moves next on a pull request, in words. */
const MOVES = { author: 'its author works on it', reviewers: 'waits for its reviewers', merge: 'ready to merge' }

/** So many lines a tile holds at most; a small one shows fewer. */
const SHOWN = 6

/** The one talk of every card, so that what was typed is there again when a card is. @type {ReturnType<typeof talk> | undefined} */
let spoken

/**
 * @param {HTMLElement} place
 * @param {ReturnType<typeof buttons>} acts
 * @param {ReturnType<typeof ways>} says
 * @param {() => void} close
 * @param {() => void} turned another question stands on it
 * @param {{ open: (page: Name) => void, shut: () => void }} step a page of it opens by a step that "back" takes again
 */
export function card(place, acts, says, close, turned, step) {
  const title = el('h2', '')
  title.id = 'card-title'
  title.tabIndex = -1
  const share = ring()
  const sub = el('p', 'quiet')
  const top = el('div', 'top', share.place, el('div', '', title, sub), button('round glass', 'Close', close, icon('close')))

  const status = tile('status', step.open)
  const needs = tile('needs', step.open)
  const decisions = tile('decisions', step.open)
  const pieces = tile('parts', step.open)
  const team = tile('team', step.open)
  const now = el('b', 'now')
  const aim = el('p', 'aim')
  const doing = el('ul', 'some')
  status.body.append(now, aim, doing)
  const steps = el('div', 'steps')
  status.body.append(steps)
  const work = edge()
  status.place.append(work)
  const mark = el('span', 'mark')
  const firm = slider()
  firm.hidden = true
  /** Whether the slider was open. */
  const fold = () => {
    const was = !firm.hidden
    firm.hidden = true
    drop.ariaExpanded = 'false'
    return was
  }
  const drop = button('drop glass', 'Glass', () => {
    if (fold()) return
    firm.hidden = false
    drop.ariaExpanded = 'true'
    firm.querySelector('input')?.focus()
  }, icon('drop'))
  drop.ariaExpanded = 'false'
  const chat = button('bubble glass', 'Chat', () => step.open('chat'), icon('chat'), mark)
  const unread = el('p', 'tile glass unread', 'What waits for you can’t be read right now.')
  const home = el('div', 'home', top, ...[status, needs, decisions, pieces, team].map((one) => one.place), unread)
  const first = urgent(needs, home, acts, says, turned, () => at === 'chat')

  const back = button('round glass', 'Back', step.shut, icon('back'))
  const asking = questions(acts, says, back)
  const asked = asks(acts, says, back)
  const goal = el('p', 'goal')
  const rules = el('div', 'rules')
  const runs = part('Deployments', 'deploys')
  const holds = part('What holds it up', 'holds')
  const turns = el('div', '')
  const prs = part('Pull requests', 'prs')
  const decided = el('ul', 'decided')
  const rows = part('Open', 'rows')
  /** Says that more of the pieces is on its way, on a line that is there anyway. */
  const reading = el('small', 'quiet')
  reading.role = 'status'
  rows.place.querySelector('h3')?.append(reading)
  const done = finished()
  const people = el('ul', 'mates')
  const words = (spoken ??= talk(says.send, says.goes, async (task, place) => (await import('./send.js')).seen(task, place)))
  let drawTeam = () => {}
  /** Counts the team's minutes on while the card is open. @type {ReturnType<typeof setInterval> | undefined} */
  let minutes
  /** Since when each row is taken. @type {Map<string | null, string | null>} */
  let since = new Map()
  /** All that the label of each row says. @type {Map<string | null, string | null>} */
  let texts = new Map()
  /** The rows that are open to be read. @type {Set<string | null>} */
  const unfolded = new Set()
  let drawPieces = () => {}
  const takes = held(plan, ({ rows }) => {
    since = new Map(rows.map((row) => [row.id, row.taken]))
    texts = new Map(rows.map((row) => [row.id, row.text]))
    reading.textContent = ''
    drawTeam()
    drawPieces()
  }, () => {
    if (!texts.size) reading.textContent = 'What each one says can’t be read right now.'
  })
  let drawDeploys = () => {}
  const deploys = deployments(() => drawDeploys())
  const before = past(history)
  /** What each page holds. @type {Record<Name, HTMLElement[]>} */
  const inside = {
    status: [goal, rules, runs.place, holds.place, prs.place, turns, before.place],
    needs: [asking.place],
    decisions: [decided],
    parts: [rows.place, done.place],
    team: [people],
    chat: [words.place],
  }
  const name = el('h3', '')
  const body = el('div', 'inside')
  const page = el('section', 'page glass', el('div', 'head', back, name), body)
  page.hidden = true
  const planet = behind(() => deck)
  const deck = el('article', 'deck', planet.place, home, page, drop, chat, firm)
  // A touch beside the slider closes it.
  deck.addEventListener('pointerdown', ({ target }) => {
    if (target instanceof Node && !firm.contains(target) && !drop.contains(target)) fold()
  })
  place.replaceChildren(deck)

  /** The page that is open. @type {Name | undefined} */
  let at
  /** How many questions its page holds, those answered just now among them. */
  let waiting = 0
  /** @type {string | undefined} */
  let id

  /** @param {Name} which @param {boolean} [anew] whether it stood open until the card was read anew, so the chat stays where he read */
  function open(which, anew) {
    at = which
    const from = which === 'chat' ? chat : { status, needs, decisions, parts: pieces, team }[which].place
    const [box, whole] = [from.getBoundingClientRect(), home.getBoundingClientRect()]
    page.style.transformOrigin = `${box.x + box.width / 2 - whole.x}px ${box.y + box.height / 2 - whole.y}px`
    page.className = `page glass ${which}`
    name.textContent = TITLES[which]
    body.replaceChildren(...inside[which])
    page.hidden = false
    home.inert = drop.hidden = true
    fold()
    chat.hidden = which === 'chat'
    body.scrollTop = 0
    if (which === 'chat') words.opened(first.left() && !anew ? first.asks() : undefined)
    if (which === 'needs') asking.to(first.asks())
    if (which === 'status' && id) before.show(id)
    back.focus({ preventScroll: true })
  }

  /** Goes back to the tiles. */
  function shut() {
    page.style.animation = ''
    if (!at) return
    const from = at === 'chat' ? chat : { status, needs, decisions, parts: pieces, team }[at].opener
    const talked = at === 'chat'
    at = undefined
    page.hidden = true
    home.inert = drop.hidden = chat.hidden = false
    // The tile of an answered question may be gone.
    ;(from.checkVisibility() ? from : title).focus({ preventScroll: true })
    if (talked) first.again()
  }

  /** @param {Task} task @param {Parts} parts */
  function show(task, parts) {
    const { waits, members } = parts
    if (task.id !== id) {
      id = task.id
      another()
      planet.show(task.id)
      asking.clear()
      asked.clear()
      first.clear()
      unfolded.clear()
      shut()
    }
    title.textContent = called(task)
    goal.textContent = task.goal
    goal.hidden = !task.goal
    share.place.hidden = !task.filled
    sub.textContent = task.filled ? `${task.filled.done} of ${task.filled.all} pieces done` : ''
    if (task.filled) share.fill(task.filled.done / task.filled.all)

    const own = listed(waits).filter((wait) => wait.task === task.id)
    const on = [...new Set(task.rows.flatMap((row) => row.owners))]
    const busy = new Set(on.filter((name) => members?.members.find((member) => member.name === name)?.state === 'working'))
    const working = !task.paused && busy.size > 0
    first.show(own)
    const left = first.left()
    deploys.show(task.id)
    const holding = task.blockers.find((blocker) => blocker.to && !own.some((wait) => wait.key === `${task.id}-${blocker.id}`))?.to
    drawDeploys = () => {
      const goes = deploys.now()
      now.textContent = goes ? goes.name : task.paused ? 'Paused' : working ? 'In work' : left ? 'Waits for you' : 'Nobody works on it now'
      aim.textContent = goes ? (goes.title === goes.name ? '' : goes.title) : [STEPS[task.step], ...(holding ? [`waits for ${nameOf(holding)}`] : [])].join(', ')
      aim.hidden = !aim.textContent
      status.more.textContent = goes?.place ?? ''
      work.hidden = goes ? goes.waits : !working
      doing.hidden = !!goes
      swap(steps, el('div', '', ...(goes ? [goes.road] : [])))
      runs.fill(deploys.all())
    }
    drawDeploys()
    const underWay = task.rows.filter((row) => row.owners.some((owner) => busy.has(owner)))
    /** @param {Row} row */
    const pieceName = (row) => row.label ?? row.id ?? 'A piece hidden on this page'
    swap(doing, el('ul', '', ...(working ? underWay : []).slice(0, SHOWN).map((row) => el('li', '', el('span', '', pieceName(row)), el('small', '', row.owners.map(nameOf).join(', '))))))

    swap(rules, el('div', '',
      ...(task.paused ? [el('p', '', `Paused since ${moment(task.paused)}: nothing new starts in it.`)] : []),
      ...(task.merges_without_owner ? [] : [el('p', '', 'Each of its pull requests waits for your yes.')]),
    ))
    swap(turns, el('div', '', says.task(task, parts)), back)
    mark.textContent = left ? `${left}` : ''
    mark.hidden = !left
    chat.ariaLabel = left ? `Chat, ${left} ${left === 1 ? 'question waits' : 'questions wait'} for you` : 'Chat'
    unread.hidden = waits !== null
    home.classList.toggle('calm', !own.length && waits !== null)
    asking.show(own, parts)
    waiting = own.length

    team.more.textContent = on.length ? `${on.length}` : ''
    // Another plan may have pieces of the same names.
    if (takes.show(task.id)) {
      since = texts = new Map()
      reading.textContent = 'Reading what each one says…'
    }
    minutes ??= setInterval(() => drawTeam(), COUNTS)
    drawTeam = () => {
      const all = mates(task, parts, since)
      team.fill(crew(all, parts))
      swap(people, everyone(all, parts))
    }
    drawTeam()

    pieces.fill(el('p', '', el('b', '', `${task.rows.length}`), ' open'), el('p', 'quiet', `${task.filled?.done ?? 0} done`))
    drawPieces = () => rows.fill(task.rows.length ? [el('ul', 'pieces', ...task.rows.map((row) => el('li', '', piece(row), el('span', 'quiet', state(row)))))] : [])
    /** The name of a piece with the sentence on it; behind a press all that the plan says. @param {Row} row */
    const piece = (row) => {
      const name = [el('span', '', pieceName(row)), ...(row.says ? [el('small', '', row.says)] : [])]
      const text = texts.get(row.id)
      if (!text || text.length <= pieceName(row).length + (row.says?.length ?? 0) + 2) return el('div', '', ...name)
      const all = el('details', '', el('summary', '', el('div', '', ...name)), el('p', '', text))
      all.open = unfolded.has(row.id)
      all.addEventListener('toggle', () => (all.open ? unfolded.add(row.id) : unfolded.delete(row.id)))
      return all
    }
    drawPieces()
    done.show(task.id, task.filled?.done ?? 0)
    // Those on the owner stand on their own page, in full.
    const others = task.blockers
      .filter((blocker) => !own.some((wait) => wait.key === `${task.id}-${blocker.id}`))
      .map(({ id, what, to }) => el('li', '', el('span', '', what ?? id ?? 'Hidden on this page'), el('span', 'quiet', to ? `waits for ${nameOf(to)}` : '')))
    holds.fill(others.length ? [el('ul', 'pieces', ...others)] : [])
    prs.fill(task.prs.map((pr) => el('p', '', prLink(pr), el('span', 'quiet', ` ${MOVES[pr.move]}`))))

    const taken = () => task.decisions.map((d) => el('li', '', el('span', '', ...(d.text === null ? numbered('Hidden on this page', d.id) : [d.text])), el('time', '', day(d.day))))
    decisions.more.textContent = task.decisions.length ? `${task.decisions.length}` : ''
    decisions.fill(task.decisions.length ? el('ul', 'some', ...taken().slice(0, SHOWN)) : el('p', 'quiet', 'None yet'))
    swap(decided, el('ul', '', ...(task.decisions.length ? taken() : [el('li', 'quiet', 'None yet')])))
    words.show(task.id, (before, signal) => said(task.id, before, signal), (text) => ({ says: 'about', task: task.id, text }), asked.show(own, parts))
  }

  return {
    show,
    /** Which page of it is open, at which question, and what has the keyboard there, for `stay`; none where the tiles stand. */
    stands: () => (at ? { page: at, key: first.asks(), had: page.contains(document.activeElement) ? document.activeElement : null } : undefined),
    /** Opens a page as it stood in the card that was cleared. @param {{ page: Name, key?: string, had: Element | null }} was */
    stay({ page: which, key, had }) {
      if (key !== undefined) first.ask(key)
      page.style.animation = 'none'
      open(which, true)
      if (had instanceof HTMLElement && page.contains(had)) had.focus({ preventScroll: true })
    },
    /** Reads what was said since. */
    again() {
      words.again()
      takes.again()
    },
    /** A member began or ended a turn, maybe the one in which it does what the talk asks. */
    turned: words.turned,
    /** Reads its deployments anew. */
    deployed: deploys.again,
    /** Closes the slider; whether it was open. */
    fold,
    /** Whether something waits on the owner. */
    asked: () => !!first.left(),
    /** Shows this page of it, or the tiles; false for the page of what waits once nothing stands there any more. @param {Name} [which] */
    turn(which) {
      if (which === 'needs' && !waiting) return false
      if (!which) shut()
      else if (which !== at) open(which)
      return true
    },
    /** The key of the question that stands, and the way to another. */
    asks: first.asks,
    /** @param {string} key */
    ask(key) {
      first.ask(key)
      if (at === 'chat') words.opened(key)
      if (at === 'needs') asking.to(key)
    },
    /** Whether a page of it is open. */
    reads: () => !!at,
    /** No text of a task that may no longer be shown stays in the page. */
    clear() {
      first.clear()
      done.clear()
      words.clear()
      deploys.clear()
      takes.clear()
      before.clear()
      clearInterval(minutes)
      minutes = undefined
      place.replaceChildren()
    },
  }
}
