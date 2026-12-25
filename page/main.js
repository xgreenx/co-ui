// The page: it shows what the address names, from what `reading.js` has read.

import { called, clock, el, SETTLES, style } from './dom.js'
import { nextCard, REST, stops } from './needs.js'
import { company } from './say/company.js'
import { forms } from './say/say.js'
import { back, fresh, keeps } from './fresh.js'
import { underWay } from './orbits.js'
import { reader } from './reading.js'
import { onOtherFiles } from './source.js'
import { readTo } from './visit.js'
import { all, asked, known, opens } from './waiting.js'

/** @import { DockerWish, Parts, Shape, Switching } from './answers.js' */

/** What a part is called where it got no answer; the others show that themselves. @type {Partial<Record<keyof Parts, string>>} */
const NAMES = {
  tasks: 'the tasks', members: 'the members', traffic: 'the messages', versions: 'the versions', missed: 'what changed',
  notes: 'the notes', roles: 'the roles', wishes: 'your wishes', merges: 'the merges', runs: 'the test runs', disk: 'the disk',
}
/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id))
const dialog = /** @type {HTMLDialogElement} */ (byId('card'))
/** The button at the edge, with how many things wait. */
const needs = byId('needs')
/** What stands before the space is there, and in its place. @type {Shape} */
const NOTHING = { update() {}, close() {} }
let shape = NOTHING
/** Whether the lists stand in place of the space, and which. */
let enlisted = false
const LISTS = /** @type {const} */ (['waits', 'priorities'])
/** The tasks on their way to another orbit, for the space and the list. */
const moves = underWay()
const NO_DEPTH = 'This browser draws no 3D'
/** The items with a press on its way, alone or in a list: none takes another. @type {Set<number>} */
const sending = new Set()
/** What sends his presses and words. It loads with the first thing that can send. */
const sends = () => import('./send.js')
const says = forms(async () => {
  const [{ sending }, { askWord, say }] = await Promise.all([import('./say/sending.js'), sends()])
  return sending(askWord, (sent) => reading.answered(say(sent)))
}, (key) => asked(reading.parts().waits, key))
/** The buttons about the whole company. */
const whole = company(byId('say'), says)
/** @typedef {{ acts: ReturnType<typeof import('./press.js').buttons>, says: ReturnType<typeof import('./say/ways.js').ways> }} Hand */
/** The buttons and the forms at what waits, once a card or a list has loaded them. @type {Hand | undefined} */
let hand

/** Whether a task still stands among the open ones, or nothing says that it doesn't. @param {string} task */
function lasts(task) {
  const { tasks } = reading.parts()
  return !tasks || !!tasks.unread || tasks.tasks.some(({ id }) => id === task)
}

/** Loads them: every card and list shares one, which knows what was pressed and answered here. @returns {Promise<Hand>} */
async function tools() {
  const [{ buttons }, { ways }, { press, takeBack, expectPress }] = await Promise.all([import('./press.js'), import('./say/ways.js'), sends()])
  if (hand) return hand
  const acts = buttons(
    { press: (sent, passkey) => reading.answered(press(sent, passkey)), takeBack: (n) => reading.answered(takeBack(n)), expect: (sent) => expectPress({ send: 'press', ...sent }) },
    reading.look,
    draw,
    sending,
  )
  acts.update(reading.parts().waits?.items ?? [])
  return (hand = { acts, says: ways(says, draw, moves, lasts) })
}

/** Asks for the machine that Docker runs in, or lets it go. @param {DockerWish['wish']} wish */
async function wishMachine(wish) {
  try {
    return await (await sends()).wishDocker(wish)
  } finally {
    reading.diskAgain()
  }
}

/** Turns merging by itself on or off. @param {Switching['switch']} to */
async function switchSelf(to) {
  try {
    return await (await sends()).switchMerges(to)
  } finally {
    reading.opened()
  }
}

/** Deletes from the disk. @param {string[]} marks */
const free = (marks) => reading.freed(async () => (await sends()).freeDisk(marks))

/**
 * A view draws the answers, and the roles' view the one that the address names. One that holds a list can show an entry.
 * @typedef {{ update(parts: Parts, role?: string): void, show?(key: string): void }} View
 */

/** Each view's place and its link; the address names it, and the first where it names none. */
const VIEWS = /** @type {const} */ ([
  ['shape', 'to-tasks'],
  ['waits', 'to-waits'],
  ['missed', 'to-missed'],
  ['priorities', 'to-priorities'],
  ['merges', 'to-merges'],
  ['runs', 'to-runs'],
  ['ring', 'to-ring'],
  ['wishes', 'to-wishes'],
  ['versions', 'to-versions'],
  ['notes', 'to-notes'],
  ['roles', 'to-roles'],
  ['disk', 'to-disk'],
])
/** A script whose style comes beside it. @template T @param {Promise<T>} script @param {string} href */
const styled = async (script, href) => (await Promise.all([script, style(href)]))[0]

/**
 * The views whose scripts load when they are opened. One with a large style brings it along; the others' stand in the
 * page.
 * @type {Partial<Record<typeof VIEWS[number][0], (place: HTMLElement) => Promise<View>>>}
 */
const LATER = {
  waits: async (place) => {
    const [{ waits }, { together }, { acts, says }, { pressList, expectPress }] =
      await Promise.all([import('./waits.js'), import('./together.js'), tools(), sends()])
    const several = el('div', 'several')
    const lists = together(
      several,
      { press: (sent, passkey) => reading.answered(pressList(sent, passkey)), expect: expectPress },
      reading.look,
      draw,
      sending,
      acts.stand,
    )
    const list = waits(place, acts, several, says)
    return {
      update(parts) {
        lists.update(parts.waits)
        list.update(parts, named())
      },
      show: list.show,
    }
  },
  priorities: async (place) => (await styled(import('./priorities.js'), 'priorities.css')).priorities(place, open, says.send, moves),
  ring: async (place) => (await import('./ring/ring.js')).ring(place, open),
  versions: async (place) => (await import('./versions.js')).versions(place),
  missed: async (place) =>
    (await styled(import('./missed.js'), 'missed.css')).missed(place, open, reading.since, reading.missed, deep ? () => void playBack() : undefined),
  notes: async (place) => (await import('./notes.js')).notes(place),
  roles: async (place) => {
    const [{ roles }, { machine }, hand] = await Promise.all([import('./roles.js'), import('./machine.js'), tools()])
    const list = roles(place, hand.says)
    const speed = machine(byId('machine'), says)
    return {
      ...list,
      update(parts, role) {
        speed(parts)
        list.update(parts, role)
      },
    }
  },
  wishes: async (place) => (await styled(import('./wishes.js'), 'wishes.css')).wishes(place),
  merges: async (place) => {
    const [{ merges }, { expectMerges }] = await Promise.all([styled(import('./merges.js'), 'merges.css'), sends()])
    return merges(place, switchSelf, expectMerges)
  },
  runs: async (place) => (await styled(import('./runs.js'), 'runs.css')).runs(place, open),
  disk: async (place) => (await Promise.all([import('./disk.js'), sends()]))[0].disk(place, reading.measure, free, wishMachine),
}
/** Those of them that were opened, `null` until their files are there. @type {Map<string, View | null>} */
const opened = new Map()

/** What stands in the place of a script that did not load. */
function again() {
  const button = el('button', 'button', 'Load the page again')
  button.addEventListener('click', () => location.reload())
  return button
}

/** @param {typeof VIEWS[number][0]} name */
async function load(name) {
  const later = LATER[name]
  if (!later || opened.has(name)) return
  opened.set(name, null)
  const place = byId(name)
  const one = await later(place).catch(() => null)
  opened.set(name, one)
  one?.update(now(), role)
  if (name === 'waits') showNamed()
  if (!one) {
    place.replaceChildren(el('p', 'none', 'This view did not load.'), again())
  }
}

/** @type {typeof VIEWS[number][0]} */
let view = 'shape'

/** What the page has read. */
const reading = reader({
  draw,
  tell,
  done: () => { byId('read').textContent = `Read at ${clock(new Date())}` },
  view: () => view,
  shape: () => shape,
  card: () => shown,
})
/** @type {string | undefined} */
let role

/** Says what the page shows from before, since no answer came. A view that has nothing to show says so itself. */
function tell() {
  const parts = reading.parts()
  const beside = (/** @type {keyof Parts} */ part) => part !== view && VIEWS.some(([name]) => name === part)
  const names = reading.lost().filter((part) => parts[part] && !beside(part)).flatMap((part) => NAMES[part] ?? [])
  byId('lost').textContent = reading.offline()
    ? 'No connection. Trying again.'
    : names.length ? `No answer for ${new Intl.ListFormat('en').format(names)}. Shown as before; asking again.` : ''
}

/** What was read, and what he answered or pressed here since. @returns {Parts} */
function now() {
  const parts = reading.parts()
  return parts.waits ? { ...parts, waits: known(parts.waits, opens(hand?.acts, hand?.says)) } : parts
}

function draw() {
  tell()
  hand?.acts.update(reading.parts().waits?.items ?? [])
  const parts = now()
  const { waits } = parts
  const many = all(waits)
  const unread = parts.tasks?.unread ?? 0
  byId('unread').textContent = unread ? `${unread} ${unread === 1 ? 'task' : 'tasks'} not read whole` : ''
  byId('count').replaceChildren(
    ...(many
      ? [el('b', '', `${many}`), el('span', '', many === 1 ? 'thing waits for you' : 'things wait for you')]
      : waits === null
        ? ['What waits for you can’t be read right now']
        : []),
  )
  byId('count').hidden = !!waits && !many
  needs.hidden = !many
  needs.textContent = `${many}`
  needs.ariaLabel = `${many} ${many === 1 ? 'thing waits' : 'things wait'} for you: open`
  const stopped = !!parts.switches?.stopped
  document.body.classList.toggle('stopped', stopped)
  byId('more').ariaLabel = stopped ? 'More: all work stands still' : 'More'
  const room = parts.disk && `${Math.round(parts.disk.free / 1e9)} GB`
  byId('room').textContent = room ?? ''
  byId('free').textContent = room ? `, ${room} free` : ''
  moves.read(parts.tasks)
  shape.update(parts)
  whole.update(parts)
  for (const one of opened.values()) one?.update(parts, role)
  drawRole()
  drawView()
  void drawCard()
}

/** The playback that runs in the space. @type {AbortController | undefined} */
let playing

/** Draws the role that the address names; a card over it leaves it. */
function drawRole() {
  const name = location.hash.match(/^#roles\/(.+)$/)?.[1]
  if (!location.hash.startsWith('#task/')) role = name
  opened.get('roles')?.update(reading.parts(), role)
}

/** The window of all that changes the space. */
const sight = byId('sight')
/** The canvas whose 3D the browser took away. @type {HTMLCanvasElement | undefined} */
let taken
/** The parts of the head, which lie over the space. The button of what waits stands at the window's side there. */
const head = /** @type {HTMLElement[]} */ ([...(document.querySelector('header')?.children ?? [])].filter((one) => one !== needs))
/** Whether the space can open here: it needs 3D. */
const deep = !!document.createElement('canvas').getContext('webgl2')

/** Opens the space over the lists or in the empty view. */
async function enter() {
  taken = undefined
  const script = await import('./space/systems.js').catch(() => null)
  if (!script) return enlist('The space did not load', again())
  byId('shape').replaceChildren()
  try {
    shape = script.space(byId('shape'), open, { sight, over: head, beside: [needs], put, move, moves, went, returned, into: within }, stand)
  } catch {
    return enlist(NO_DEPTH)
  }
  enlisted = false
  drawView()
  // It opens in the task he was in, at the planet of the card that stands, or with the whole in sight.
  if (!within && !history.state?.card) returned()
  shape.update(now())
  // The space has not heard of the card that stands.
  stood = ''
  side?.again()
  void drawCard()
  reading.space()
}

/** Puts a member on a task, as the form of the task's card does. @type {import('./space/carry.js').Put} */
const put = (member, task) => says.reach((form) => form.put(task, member))

/** Puts a task on another orbit, as the buttons of its card do. @type {import('./space/space.js').Move} */
const move = (task, to, then) => says.reach((form) => form.move(task, to, then))

/** The lists stand in for the space, under one sentence. @param {string} why @param {...HTMLElement} way */
function enlist(why, ...way) {
  shape.close()
  shape = NOTHING
  enlisted = true
  byId('shape').replaceChildren(el('p', 'none', `${why}, so what waits for you and the tasks stand here as lists; a task’s card has its chat.`), ...way)
  drawView()
}

/** The lists stand in until the browser gives the space its 3D back. @param {HTMLCanvasElement} canvas */
function stand(canvas) {
  taken = canvas
  canvas.addEventListener('webglcontextrestored', () => { if (taken === canvas) void enter() }, { once: true })
  enlist('The browser has taken the 3D away for a moment')
}

/** Hangs the window under its button, which stands elsewhere over the space. */
function hang() {
  const { right, bottom } = byId('eye').getBoundingClientRect()
  sight.style.setProperty('--top', `${bottom}px`)
  sight.style.setProperty('--right', `${innerWidth - right}px`)
}
sight.addEventListener('beforetoggle', hang)

/** The question that the address names. */
const named = () => location.hash.match(/^#waits\/(.+)$/)?.[1]
function showNamed() {
  const key = named()
  if (key) opened.get('waits')?.show?.(key)
}

/** The views in the menu until the owner chooses. @type {string[]} */
const FIRST = [...VIEWS.slice(0, 8), ...VIEWS.slice(-1)].map(([name]) => name)
/** Those he chose, in his order. A view that a later version brings is none of them, so it stands under "More". */
let chosen = FIRST
try {
  // Only this browser keeps them.
  const kept = JSON.parse(localStorage.getItem('menu') ?? '[]').filter((/** @type {string} */ name) => VIEWS.some(([one]) => one === name))
  if (kept.length) chosen = kept
} catch {
  // What is no choice is none.
}
/** Puts the tabs in his order. */
function arrange() {
  const tabs = byId('to-tasks').parentElement
  for (const name of chosen) for (const [one, link] of VIEWS) if (one === name) tabs?.append(byId(link))
  for (const [name, link] of VIEWS) if (!chosen.includes(name)) tabs?.append(byId(link))
  tuck()
}
/** The open view has its tab, chosen or not. */
function tuck() {
  for (const [name, link] of VIEWS) byId(link).hidden = name !== view && !chosen.includes(name)
}
const panel = byId('under')
/** Whether the style of both windows is there: the first that opens waits for it. */
let ready = false
for (const [it, source] of [[panel, byId('more')], [sight, byId('eye')]])
  it.addEventListener('beforetoggle', async (event) => {
    if (ready || /** @type {ToggleEvent} */ (event).newState !== 'open') return
    event.preventDefault()
    // Without its style a window still does all it can.
    await style('sight.css').catch(() => {})
    ready = true
    if (!it.matches(':popover-open')) it.showPopover({ source })
  })
/** @type {Promise<ReturnType<typeof import('./menu.js').menu>> | undefined} */
let menu
panel.addEventListener('beforetoggle', (event) => {
  if (event.defaultPrevented || /** @type {ToggleEvent} */ (event).newState !== 'open') return
  panel.style.setProperty('--at', `${byId('more').offsetLeft}px`)
  menu ??= styled(import('./menu.js'), 'menu.css').then(({ menu }) =>
    menu(byId('views'), VIEWS.map(([name, link]) => ({ name, tab: byId(link) })), FIRST, chosen, (names) => {
      chosen = names
      arrange()
    }))
  menu.then((it) => it.opens(), () => (menu = undefined))
})
/** In a narrow window the buttons in the head's row stand under "More" too. */
const narrow = matchMedia('(max-width: 37.5rem)')
const fold = () => (narrow.matches ? panel.append(byId('rest')) : panel.after(byId('rest')))
narrow.addEventListener('change', fold)
fold()
arrange()

/** Shows the view that the address names; a card opens over the view that stands. */
function drawView() {
  const name = location.hash.slice(1).split('/')[0]
  if (name !== 'task') view = VIEWS.find(([place]) => place === name)?.[0] ?? 'shape'
  tuck()
  /** @type {readonly string[]} */
  const lists = enlisted && view === 'shape' ? LISTS : []
  for (const [place, link] of VIEWS) {
    byId(place).hidden = place !== view && !lists.includes(place)
    const tab = byId(link)
    const opens = place === view && !tab.ariaCurrent
    tab.ariaCurrent = place === view ? 'page' : null
    // In a narrow window the row of tabs is wider than the window.
    if (opens) tab.parentElement?.scrollTo({ left: tab.offsetLeft - tab.parentElement.offsetLeft - tab.parentElement.clientWidth / 3 })
  }
  void load(view)
  if (lists.length) for (const name of LISTS) void load(name)
  byId('eye').hidden = view !== 'shape' || !shape.cover
  if (byId('eye').hidden) sight.hidePopover()
  if (view !== 'shape') playing?.abort()
  const { missed } = reading.parts()
  if (view === 'missed' && missed) readTo(missed.next ?? missed.until)
}

/** The card's script, loaded when a card is first opened. @type {typeof import('./card.js') | undefined} */
let made
/** Loads it with the buttons and the forms on a card. */
const cards = async () => (await Promise.all([import('./card.js'), tools()]))[0]
/** Where the card stands in its window. */
const stage = el('div', 'stage')
/** Leads from one question that waits to the next, while the address was reached by their button. @type {ReturnType<typeof import('./walk.js').walk> | undefined} */
let round
dialog.append(stage)
/** Where the card stands: beside the space, or over the view. @type {ReturnType<typeof import('./card.js').beside> | undefined} */
let side
/** Shows the card's place, beside the space where the card's script is there. */
function showCard() {
  if (side) side.show(view === 'shape' && !!shape.cover)
  else if (!dialog.open) dialog.showModal()
}
/** The address of the card that stands, once the page it names was opened. */
let stood = ''
/** The task of the card that the address names. */
const here = () => location.hash.match(/^#task\/([^/]*)/)?.[1] ?? REST
const inRound = () => !!history.state?.round
const waits = () => stops(now())
/** When the card where nothing waits any more makes room for the next. @type {ReturnType<typeof setTimeout> | undefined} */
let passes
/** How many cards came up so far. */
let turns = 0

needs.addEventListener('click', () => {
  const [first] = waits()
  if (first === undefined) return nothing()
  history.pushState({ ...over(), round: true }, '', `#task/${first.at}`)
  stage.inert = true
  void drawCard().then(() => {
    // The window gives it to its first open button, the arrow back.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    settle(++turns)
  })
})

/** A press meant for what stood there before is not taken by the card that came up as the mineth. @param {number} mine */
function settle(mine) {
  setTimeout(() => {
    if (mine !== turns) return
    stage.inert = false
    // The button that had the focus went with its card.
    if (dialog.open && !dialog.contains(document.activeElement?.closest('button, a, summary, input, textarea') ?? null)) stage.querySelector('h2')?.focus({ preventScroll: true })
  }, SETTLES)
}

/** Says over the view that nothing waits, for a moment or until a touch. */
function nothing() {
  const place = byId('nothing')
  place.textContent = 'Nothing waits for you.'
  const over = new AbortController()
  const end = () => {
    place.textContent = ''
    over.abort()
  }
  const timer = setTimeout(end, 2_000)
  over.signal.addEventListener('abort', () => clearTimeout(timer))
  addEventListener('pointerdown', end, { signal: over.signal })
}

/**
 * The card folds away and that of `stop` comes up; without one, the walk is over. By his own hand it leaves to one side
 * and the other comes from the other side.
 * @param {ReturnType<typeof waits>[number]} [stop] @param {1 | -1} [way] @param {number} [from] how far beside its place it stands, px
 */
async function turn(stop, way, from = 0) {
  stay()
  const mine = ++turns
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  stage.inert = true
  const leaves = way ? [{ translate: `${from}px` }, { translate: `${-100 * way}%` }] : [{}, { opacity: 0, transform: 'translateY(-12%) scale(0.86)' }]
  const comes = way ? { translate: `${100 * way}%` } : { opacity: 0, transform: 'translateY(14%) scale(0.94)' }
  const folds = calm ? undefined : stage.animate(leaves, { duration: 220, easing: 'ease-in', fill: 'forwards' })
  // A window that closes meanwhile cancels it.
  await folds?.finished.catch(() => {})
  if (mine !== turns) return folds?.cancel()
  if (inRound()) {
    if (stop === undefined) {
      close()
      nothing()
    } else {
      history.replaceState(history.state, '', `#task/${stop.at}`)
      await drawCard()
      if (stop.key) shown?.ask(stop.key)
      if (!calm) stage.animate([comes, {}], { duration: 260, easing: 'ease-out' })
    }
  }
  folds?.cancel()
  settle(mine)
}

/** The card that stands stays. */
function stay() {
  clearTimeout(passes)
  passes = undefined
}

/** Shows how far he is; once nothing waits at this stop any more, the next one comes, unless he reads a page of the card. */
function pass() {
  if (!inRound() || !round) return round?.hide()
  // Without an answer nobody knows what still waits.
  if (!reading.parts().waits) return stay()
  const all = waits()
  round.show(all, here(), shown?.asks())
  if (all.some(({ at }) => at === here()) || shown?.reads()) stay()
  else passes ??= setTimeout(() => void turn(round?.after()), made?.STAYS)
}
/** The one that stands open. @type {ReturnType<typeof import('./card.js').card> | undefined} */
let shown
/** The page that was open in it when what may be shown changed: read anew, it stands there again. @type {ReturnType<ReturnType<typeof import('./card.js').card>['stands']>} */
let stands
/** The card of what waits without a task, while it stands. @type {ReturnType<typeof import('./card.js').rest> | undefined} */
let rests

/** Shows the card of the task that the address names. */
async function drawCard() {
  const named = () => {
    const id = location.hash.match(/^#task\/([^/]+)/)?.[1]
    return reading.parts().tasks?.tasks.find((one) => one.id === id)
  }
  const { tasks, waits: list } = reading.parts()
  // While the tasks are read the card's files load, and no card stands with what may no longer be shown. One that stood
  // open at a question needs what waits too.
  if ((tasks === undefined || (stands && list === undefined)) && /^#task\/T-/.test(location.hash)) {
    void cards().catch(() => null)
    if (shown || rests || !dialog.open) {
      stands = shown?.stands()
      shown?.clear()
      rests?.clear()
      shown = rests = undefined
      stood = ''
      stay()
      const waits = el('p', 'none quiet', 'Reading the task…')
      const page = el('section', 'page glass', waits)
      page.style.animation = 'none'
      // Where a page of it stood open the card keeps its ground, so that nothing flashes.
      stage.replaceChildren(stands ? el('article', 'deck', page) : waits)
      showCard()
    }
    return
  }
  /** Whether the address is that of the last stop. */
  const last = () => inRound() && location.hash === `#task/${REST}`
  if ((named() || last()) && !made) {
    const loaded = await cards().catch(() => null)
    if (!loaded && (named() || last())) {
      const again = el('button', 'button', 'Load the page again')
      again.addEventListener('click', () => location.reload())
      stage.replaceChildren(el('div', 'failed', el('p', '', 'The card did not load.'), again))
      showCard()
    }
    if (!loaded || made) return
    made = loaded
    round = made.walk((to) => {
      if (to.at === here() && to.key) shown?.ask(to.key)
      else void turn(to)
    })
    dialog.append(round.place)
    if (dialog.open) dialog.close()
    const under = /** @type {HTMLElement} */ (byId('to-tasks').parentElement)
    side = made.beside(dialog, under, (covers, held) => shape.cover?.(covers, held), close, {
      stage,
      step(way) {
        if (inRound()) return round?.step(way)
        const all = waits()
        const at = all.findIndex((one) => one.at === here())
        return at < 0 ? undefined : nextCard(all, at, way)
      },
      go(to, way, from) {
        // From a card that waits, however it was opened, he is on the walk from here on.
        history.replaceState({ ...history.state, round: true }, '')
        void turn(to, way, from)
      },
      held: stay,
      free: pass,
    })
    side.turns(() => void drawCard())
  }
  const task = named()
  if (!task) {
    shown?.clear()
    shown = stands = undefined
  }
  if (task || !last()) {
    rests?.clear()
    rests = undefined
  }
  if (made && hand && task) {
    shown ??= made.card(stage, hand.acts, hand.says, close, pass)
    shown.show(task, reading.parts())
    if (stands) shown.stay(stands)
    stands = undefined
    pass()
  } else if (made && hand && last()) {
    rests ??= made.rest(stage, hand.acts, hand.says, close)
    rests.show(reading.parts())
    pass()
  } else {
    stay()
    round?.hide()
    stood = ''
    if (side) side.hide()
    else dialog.close()
    shape.card?.()
    return
  }
  showCard()
  if (stood === location.hash) return
  stood = location.hash
  if (task) {
    // A link that opened the page has nothing under its card to go back to.
    if (shape.card?.(task.id) && history.state?.card) went()
  }
  if (stood.endsWith('/needs')) shown?.needs()
}

/** Opens a card, at its question where that is asked for. @param {string} task @param {'needs'} [page] */
function open(task, page) {
  const address = `#task/${task}${page ? `/${page}` : ''}`
  // One card takes the place of another, so that one step back leaves both.
  if (history.state?.card) history.replaceState(over(), '', address)
  else history.pushState(over(), '', address)
  stood = ''
  void drawCard()
}

/** A card's step; it says whether that of a way closer lies under it. */
const over = () => (history.state?.inside ? { card: true, inside: history.state.inside } : { card: true })

/** Whether he is closer to something in the space, by a step that "back" undoes. */
let inside = !!history.state?.inside
/** The big task he is in. Its step names it, so that a page loaded anew finds the way in again. @type {string | undefined} */
let within = typeof history.state?.inside === 'string' ? history.state.inside : undefined
/** What a step closer holds. */
const closer = () => ({ inside: within ?? true })
/** Whether that step is being taken away. */
let leaves = false
/** Whether it lies undone under a card, to be passed over once the card is closed. */
let undone = false
/** Going closer in the space is a step, so that "back" shows the whole again and doesn't leave the page. @param {string} [task] the one he goes into */
function went(task) {
  if (view !== 'shape') return
  inside = true
  // Closer to a piece he is still in its task.
  within = task ?? within
  undone = false
  const { state } = history
  // One that is being taken away comes back once it is gone.
  if (state?.inside) return history.replaceState({ ...state, ...closer() }, '')
  const { hash, pathname } = location
  if (!/^#task\//.test(hash)) return history.pushState(closer(), '')
  // A card closes first, so the step goes under it.
  history.replaceState(state?.card ? closer() : null, '', pathname)
  if (!state?.card) history.pushState(closer(), '')
  history.pushState({ ...state, ...over() }, '', hash)
}

/** The whole is in sight again by another way, so "back" has nothing to undo; or he is in no task any more, but still closer to something. @param {boolean} [still] */
function returned(still) {
  within = undefined
  if (!inside) return
  if (still) {
    if (history.state?.inside) history.replaceState({ ...history.state, ...closer() }, '')
    return
  }
  inside = false
  if (!history.state?.inside || leaves) return
  if (history.state.card) undone = true
  else {
    leaves = true
    history.back()
  }
}

/** Closes the card as "back" does, or in place when the page was opened at it. */
function close() {
  if (history.state?.card) return history.back()
  history.replaceState(null, '', location.pathname)
  void drawCard()
}

// Beside the space the key is the card's too while the space has the focus.
addEventListener(
  'keydown',
  (event) => {
    if (event.key !== 'Escape' || !side?.on() || document.querySelector('dialog:modal')) return
    event.preventDefault()
    event.stopPropagation()
    if (!shown?.back()) close()
    else void drawCard()
  },
  { capture: true },
)
// A page of the card closes first. The key is taken before it cancels the dialog: a browser lets a page stop only the
// first `cancel` after a press.
dialog.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && shown?.back()) {
    event.preventDefault()
    if (shown) void drawCard()
  }
})
dialog.addEventListener('cancel', (event) => {
  event.preventDefault()
  // The gesture "back" of a phone comes without a key.
  if (!event.cancelable || !shown?.back()) close()
})
dialog.addEventListener('click', (event) => {
  if (event.target === dialog && !side?.on()) close()
  // He may have closed the page that kept the next card waiting.
  else if (inRound() && shown) void drawCard()
})
addEventListener('popstate', ({ state }) => {
  const before = view
  drawView()
  drawRole()
  reading.opened(view !== before)
  void drawCard()
  showNamed()
  // A card lies over the step below it.
  if (state?.card) return
  if (leaves) {
    leaves = false
    if (inside) history.pushState(closer(), '')
    return
  }
  if (undone && state?.inside) {
    undone = false
    return history.back()
  }
  if (inside && !state?.inside && view === 'shape') {
    within = undefined
    shape.whole?.()
  }
  // Under a card he may have gone into another task; "forward" leads into none.
  inside = !!state?.inside
  if (inside) history.replaceState({ ...state, ...closer() }, '')
})

/** Plays back in the space what the owner missed. */
async function playBack() {
  const { missed, tasks } = reading.parts()
  if (!missed) return
  location.hash = '#shape'
  playing?.abort()
  const { signal } = (playing = new AbortController())
  const { playback } = await styled(import('./playback.js'), 'playback.css')
  const names = new Map(tasks?.tasks.map((task) => [task.id, called(task)]))
  const name = (/** @type {string} */ task) => missed.titles[task] ?? names.get(task) ?? task
  await playback(byId('shape'), () => shape, missed, name, cardOf, cardClosed, signal)
  if (playing?.signal === signal) playing = undefined
}

/** Opens a task's card; an ended task has none. @param {string} task */
function cardOf(task) {
  if (reading.parts().tasks?.tasks.some(({ id }) => id === task)) open(task)
}

/** Ends once no card is open, however it was opened. */
async function cardClosed() {
  // One that was just named opens once its script is there.
  await drawCard()
  if (dialog.open) await new Promise((done) => dialog.addEventListener('close', done, { once: true }))
}

document.addEventListener('visibilitychange', reading.visible)
// A tab behind another one shows him no place in the space that a load could take.
keeps(() => !!playing || (!document.hidden && !!shape.away?.()))
onOtherFiles(fresh())
back()
draw()
if (deep) void enter()
else enlist(NO_DEPTH)
reading.visible()
