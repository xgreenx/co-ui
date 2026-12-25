// The page: it holds the answers, reads again what changed, and shows what the address names.

import { called, clock, el, SETTLES, style } from './dom.js'
import { learn } from './named.js'
import { opens, REST, stops } from './needs.js'
import { company } from './say/company.js'
import { forms } from './say/say.js'
import { back, fresh, keeps } from './fresh.js'
import { AGAIN_MS, follow, lately, read, reading, onOtherFiles } from './source.js'
import { arrive, leave, readTo } from './visit.js'
import { listed, waiting } from './waiting.js'

/** @import { DockerWish, Life, Marks, Parts, Routes, Shape, Switching } from './answers.js' */

/** Each part, its route and the marks that move with it; the first is read first. */
const PARTS = /** @type {const} */ ([
  ['waits', 'page.waits', ['waits', 'store']],
  ['tasks', 'page.tasks', ['store', 'prs']],
  ['members', 'page.members', ['staff']],
  ['traffic', 'msg.traffic', ['mail']],
  ['switches', 'page.switches', ['store', 'quiet']],
])
/** The tasks are long and move with every write. The first change is read at once; what follows it waits, longer behind another window. */
const PACE_MS = 10_000
const BEHIND_MS = 60_000
/** So far back a shape that shows the members asks for what happened: nothing older is played. */
const DAY_MS = 60_000
/** How long the first picture waits for what the roles are called; later their names replace the keys. */
const NAMES_MS = 2_000
/** What a part is called where it got no answer; the others show that themselves. @type {Partial<Record<keyof Parts, string>>} */
const NAMES = {
  tasks: 'the tasks', members: 'the members', traffic: 'the messages', versions: 'the versions', missed: 'what changed',
  notes: 'the notes', roles: 'the roles', wishes: 'your wishes', merges: 'the merges', runs: 'the test runs', disk: 'the disk',
}
/** How long the list may take after a press without an answer. */
const LOOK_MS = 10_000
/** The longest a timer here waits: a browser fires one of 25 days at once. */
const LONGEST_MS = 24 * 60 * 60_000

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
const NO_DEPTH = 'This browser draws no 3D'
/** Reads anew what waits. An old list shows no press, so without an answer none stays. */
const look = () =>
  take('waits', 'page.waits', AbortSignal.timeout(LOOK_MS)).then(() => {}, () => {
    old = began
    parts = { ...parts, waits: null }
    draw()
    awaitNext(null)
  })
/** When the next thing put off comes back, which moves no mark. @type {ReturnType<typeof setTimeout> | undefined} */
let returns
/** @param {Parts['waits']} waits */
function awaitNext(waits) {
  clearTimeout(returns)
  if (!waits) returns = setTimeout(() => running && look(), AGAIN_MS)
  const [next] = waits?.later ?? []
  // No sooner than a while from now, for a clock here that is ahead of the server's.
  if (next) returns = setTimeout(look, Math.min(Math.max(Date.parse(next.until) - Date.now(), AGAIN_MS), LONGEST_MS))
}
/** How many reads began, and the last of them that is too old to be drawn. */
let began = 0
let old = 0
/** The answer to a press. A read that began before it may not know of the press. @template T @param {Promise<T>} press */
const answered = (press) =>
  press.finally(() => {
    old = began
  })
/** The items with a press on its way, alone or in a list: none takes another. @type {Set<number>} */
const sending = new Set()
/** What sends his presses and words. It loads with the first thing that can send. */
const sends = () => import('./send.js')
const says = forms(async () => {
  const [{ sending }, { askWord, say }] = await Promise.all([import('./say/sending.js'), sends()])
  return sending(askWord, (sent) => answered(say(sent)))
}, (key) => (parts.waits ? listed(parts.waits).find((wait) => wait.key === key) : null))
/** The buttons about the whole company. */
const whole = company(byId('say'), says)
/** @typedef {{ acts: ReturnType<typeof import('./press.js').buttons>, says: ReturnType<typeof import('./say/ways.js').ways> }} Hand */
/** The buttons and the forms at what waits, once a card or a list has loaded them. @type {Hand | undefined} */
let hand

/** Loads them: every card and list shares one, which knows what was pressed and answered here. @returns {Promise<Hand>} */
async function tools() {
  const [{ buttons }, { ways }, { press, takeBack, expectPress }] = await Promise.all([import('./press.js'), import('./say/ways.js'), sends()])
  if (hand) return hand
  const acts = buttons(
    { press: (sent, passkey) => answered(press(sent, passkey)), takeBack: (n) => answered(takeBack(n)), expect: (sent) => expectPress({ send: 'press', ...sent }) },
    look,
    draw,
    sending,
  )
  acts.update(parts.waits?.items ?? [])
  return (hand = { acts, says: ways(says, draw) })
}

/** Has the disk measured anew; its mark tells when that is done. */
function measure() {
  if (asked?.part === 'disk') asked.stop.abort()
  readBeside('disk', 'disk.look', { again: 'true' })
}

/** Asks for the machine that Docker runs in, or lets it go. @param {DockerWish['wish']} wish */
async function wishMachine(wish) {
  try {
    return await (await sends()).wishDocker(wish)
  } finally {
    diskAsked = undefined
    readOpened()
  }
}

/** Turns merging by itself on or off. @param {Switching['switch']} to */
async function switchSelf(to) {
  try {
    return await (await sends()).switchMerges(to)
  } finally {
    readOpened()
  }
}

/** Deletes from the disk. A look that began before the press doesn't know of it. @param {string[]} marks */
async function free(marks) {
  if (asked?.part === 'disk') asked.stop.abort()
  looking?.abort()
  try {
    const answer = await (await sends()).freeDisk(marks)
    if ('freeing' in answer && parts.disk) parts = { ...parts, disk: { ...parts.disk, ...answer } }
    draw()
    return answer
  } finally {
    // The run may be further than its answer, or have begun without one.
    diskAsked = undefined
    readOpened()
  }
}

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
      { press: (sent, passkey) => answered(pressList(sent, passkey)), expect: expectPress },
      look,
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
  priorities: async (place) => (await styled(import('./priorities.js'), 'priorities.css')).priorities(place, open, says.send),
  ring: async (place) => (await import('./ring/ring.js')).ring(place, open),
  versions: async (place) => (await import('./versions.js')).versions(place),
  missed: async (place) =>
    (await styled(import('./missed.js'), 'missed.css')).missed(place, open, () => since, () => void readMissed(), deep && roomy ? () => void playBack() : undefined),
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
  disk: async (place) => (await Promise.all([import('./disk.js'), sends()]))[0].disk(place, measure, free, wishMachine),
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
  one?.update(parts, role)
  if (name === 'waits') showNamed()
  if (!one) {
    place.replaceChildren(el('p', 'none', 'This view did not load.'), again())
  }
}

/** @type {typeof VIEWS[number][0]} */
let view = 'shape'

/** @type {Parts} */
let parts = {}
/** @type {Marks | undefined} */
let marks
/** Those up to which every part was read. A read that the hidden page broke off is made again from them. @type {Marks | undefined} */
let settled
/** Since when the owner was away, as `arrive` tells it. @type {string | undefined} */
let since
/** What happened to the tasks lately, for a shape that shows the members. @type {Life['day']} */
let day
/** @type {string | undefined} */
let role

/** The parts whose last read got no answer. @type {Set<keyof Parts>} */
const lost = new Set()
/** Whether the marks themselves got none. */
let offline = false

/** Says what the page shows from before, since no answer came. A view that has nothing to show says so itself. */
function tell() {
  const beside = (/** @type {keyof Parts} */ part) => part !== view && VIEWS.some(([name]) => name === part)
  const names = [...lost].filter((part) => parts[part] && !beside(part)).flatMap((part) => NAMES[part] ?? [])
  byId('lost').textContent = offline
    ? 'No connection. Trying again.'
    : names.length ? `No answer for ${new Intl.ListFormat('en').format(names)}. Shown as before; asking again.` : ''
}

function draw() {
  tell()
  const { waits } = parts
  const all = waiting(waits).length + (waits?.hidden ?? 0)
  const unread = parts.tasks?.unread ?? 0
  byId('unread').textContent = unread ? `${unread} ${unread === 1 ? 'task' : 'tasks'} not read whole` : ''
  byId('count').replaceChildren(
    ...(all
      ? [el('b', '', `${all}`), el('span', '', all === 1 ? 'thing waits on you' : 'things wait on you')]
      : waits === null
        ? ['What waits on you has no answer now']
        : []),
  )
  byId('count').hidden = !!waits && !all
  needs.hidden = !all
  needs.textContent = `${all}`
  needs.ariaLabel = `${all} ${all === 1 ? 'thing waits' : 'things wait'} for you: open`
  const stopped = !!parts.switches?.stopped
  document.body.classList.toggle('stopped', stopped)
  byId('more').ariaLabel = stopped ? 'More: all work stands still' : 'More'
  const room = parts.disk && `${Math.round(parts.disk.free / 1e9)} GB`
  byId('room').textContent = room ?? ''
  byId('free').textContent = room ? `, ${room} free` : ''
  shape.update(parts)
  whole.update(parts)
  hand?.acts.update(waits?.items ?? [])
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
  opened.get('roles')?.update(parts, role)
}

/** The window of all that changes the space. */
const sight = byId('sight')
/** The canvas whose 3D the browser took away. @type {HTMLCanvasElement | undefined} */
let taken
/** The parts of the head, which lie over the space. The button of what waits stands at the window's side there. */
const head = /** @type {HTMLElement[]} */ ([...(document.querySelector('header')?.children ?? [])].filter((one) => one !== needs))
/** Whether the space can open here: it needs 3D, and more room than a finger on a phone leaves it. */
const deep = !!document.createElement('canvas').getContext('webgl2')
const roomy = !matchMedia('(pointer: coarse)').matches

/** Opens the space over the lists or in the empty view. */
async function enter() {
  taken = undefined
  const script = await import('./space/systems.js').catch(() => null)
  if (!script) return enlist('The space did not load', again())
  byId('shape').replaceChildren()
  try {
    shape = script.space(byId('shape'), open, { sight, over: head, beside: [needs], put, move }, stand)
  } catch {
    return enlist(NO_DEPTH)
  }
  enlisted = false
  drawView()
  shape.update(parts)
  // The space has not heard of the card that stands.
  stood = ''
  side?.again()
  void drawCard()
  if (!running) return
  void takeDay(running.signal).catch(() => {})
  void take('mail', 'page.mail', running.signal).catch(() => {})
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
  byId('shape').replaceChildren(el('p', 'none', `${why}, so what waits on you and the tasks stand here as lists; a task’s card has its chat.`), ...way)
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
  if (view === 'missed' && parts.missed) readTo(parts.missed.next ?? parts.missed.until)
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
const waits = () => stops(parts, opens(hand?.acts, hand?.says))
/** When the card where nothing waits any more makes room for the next. @type {ReturnType<typeof setTimeout> | undefined} */
let passes
/** How many cards came up so far. */
let turns = 0

needs.addEventListener('click', () => {
  const [first] = waits()
  if (first === undefined) return nothing()
  history.pushState({ card: true, round: true }, '', `#task/${first.at}`)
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

/** The card folds away and that of `stop` comes up; without one, the walk is over. @param {ReturnType<typeof waits>[number]} [stop] */
async function turn(stop) {
  stay()
  const mine = ++turns
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  stage.inert = true
  const folds = calm ? undefined : stage.animate([{}, { opacity: 0, transform: 'translateY(-12%) scale(0.86)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' })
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
      if (!calm) stage.animate([{ opacity: 0, transform: 'translateY(14%) scale(0.94)' }, {}], { duration: 260, easing: 'ease-out' })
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
  if (!parts.waits) return stay()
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
    return parts.tasks?.tasks.find((one) => one.id === id)
  }
  // While the tasks are read the card's files load, and no card stands with what may no longer be shown.
  if (parts.tasks === undefined && /^#task\/T-/.test(location.hash)) {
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
    side = made.beside(dialog, under, (covers, held) => shape.cover?.(covers, held), close)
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
    shown.show(task, parts)
    if (stands) shown.stay(stands)
    stands = undefined
    pass()
  } else if (made && hand && last()) {
    rests ??= made.rest(stage, hand.acts, hand.says, close)
    rests.show(parts)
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
  if (task) shape.card?.(task.id)
  if (stood.endsWith('/needs')) shown?.needs()
}

/** Opens a card, at its question where that is asked for. @param {string} task @param {'needs'} [page] */
function open(task, page) {
  const address = `#task/${task}${page ? `/${page}` : ''}`
  // One card takes the place of another, so that one step back leaves both.
  if (history.state?.card) history.replaceState({ card: true }, '', address)
  else history.pushState({ card: true }, '', address)
  stood = ''
  void drawCard()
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
addEventListener('popstate', () => {
  const before = view
  drawView()
  drawRole()
  readOpened(view !== before)
  void drawCard()
  showNamed()
})

/** Settles once the page knows what the roles are called: no other part is drawn before. */
let naming = Promise.resolve()

/**
 * Reads a part and draws it. What waits is read again when a newer read was drawn or a press was answered meanwhile.
 * @param {keyof Parts} part
 * @param {keyof Routes} route
 * @param {AbortSignal} signal
 * @param {Record<string, string>} [fields] of its ask
 * @returns {Promise<boolean>} whether an answer came
 */
async function take(part, route, signal, fields) {
  const mine = ++began
  const answer = await (part === 'traffic' ? lately(signal) : read(route, signal, fields)).catch(() => null)
  if (part !== 'look') await naming
  signal.throwIfAborted()
  if (part === 'waits') {
    if (mine <= old) return take(part, route, signal, fields)
    old = mine
    awaitNext(/** @type {Parts['waits']} */ (answer))
  }
  // What is read beside the others is asked for without a change. An equal answer leaves it as it stands, with what is
  // marked in it and a press that has begun.
  if (answer) lost.delete(part)
  else lost.add(part)
  // What was read before stays without an answer, but for the list of what waits: an old one shows no press.
  const now = answer ?? (part === 'waits' ? null : (parts[part] ?? null))
  const same = !PARTS.some(([one]) => one === part) && JSON.stringify(now) === JSON.stringify(parts[part])
  if (!same) parts = { ...parts, [part]: now }
  if (part === 'look') learn(parts.look?.names ?? {})
  draw()
  if (part === 'traffic') play()
  return !!answer
}

/** Has the members do what happened, where the shape shows them. */
const play = () => shape.live?.({ day, moves: parts.traffic })

/** The last ask for the day. @type {AbortController | undefined} */
let asking

/**
 * Reads the day where the shape shows the members. A new ask ends the one before.
 * @param {AbortSignal} signal
 */
async function takeDay(signal) {
  if (!shape.live) return
  asking?.abort()
  asking = new AbortController()
  const own = AbortSignal.any([asking.signal, signal])
  // The server reads a moment in whole seconds, with its offset.
  const since = new Date(Date.now() - DAY_MS).toISOString().replace(/\.\d+Z$/, '+00:00')
  const answer = await read('page.day', own, { since }).catch(() => null)
  if (own.aborted) return
  day = answer ?? day ?? null
  play()
  if (!answer) throw new Error('the day has no answer')
}

/**
 * Reads what is asked for only when its view is open. The roles are long, so they are read when their view opens and
 * when the staff has changed since.
 * @param {boolean} [opens]
 */
function readOpened(opens = false) {
  tell()
  if (view === 'versions') readBeside('versions', 'versions.read')
  if (view === 'notes') readBeside('notes', 'page.notes')
  if (view === 'merges') {
    readBeside('merges', 'page.merges')
    takeTitles()
  }
  if (view === 'runs') readBeside('runs', 'page.runs')
  if (view === 'wishes') readBeside('wishes', 'page.wishes')
  if (view === 'disk' && (opens || !parts.disk || told?.disk !== diskAsked)) readBeside('disk', 'disk.look')
  if (view === 'roles' && (opens || !parts.roles || told?.staff !== staffAsked)) readBeside('roles', 'page.roles')
  if (view === 'missed' && !parts.missed) void readMissed()
}

/** The newest marks, whose parts may still be on their way. @type {Marks | undefined} */
let told
/** The staff's mark when the roles were last asked. @type {Marks['staff'] | undefined} */
let staffAsked
/** The disk's mark when the disk was last asked. @type {Marks['disk'] | undefined} */
let diskAsked
/** When a part beside the others is asked for again that got no answer. @type {ReturnType<typeof setTimeout> | undefined} */
let later
function besideAgain() {
  clearTimeout(later)
  later = setTimeout(() => running && readOpened(), AGAIN_MS)
}
/** The ask under way beside the others. @type {{ part: keyof Parts, stop: AbortController, signal: AbortSignal } | undefined} */
let asked

/**
 * Reads a part beside the others, since the daemon may look at GitHub first. No mark tells of a new one, so an open
 * view asks along with the others, and the daemon keeps its answer. An ask for the same part that is under way stays.
 * @param {keyof Parts} part
 * @param {keyof Routes} route
 * @param {Record<string, string>} [fields] of its ask
 */
function readBeside(part, route, fields) {
  if (!running || (asked?.part === part && !asked.signal.aborted)) return
  asked?.stop.abort()
  const stop = new AbortController()
  const mine = { part, stop, signal: AbortSignal.any([stop.signal, running.signal]) }
  const then = told
  asked = mine
  if (part === 'roles') staffAsked = told?.staff
  if (part === 'disk') diskAsked = told?.disk
  take(part, route, mine.signal, fields)
    .catch(() => true)
    .then((came) => {
      if (asked !== mine) return
      asked = undefined
      if (!came) {
        if (part === 'roles') staffAsked = undefined
        if (part === 'disk') diskAsked = undefined
        return besideAgain()
      }
      // What a mark told of while the answer was on its way may not be in it.
      if (told !== then) readOpened()
    })
}

/** The last ask for the titles of the requests that merge. @type {AbortController | undefined} */
let titling

/** Reads those titles in an ask of their own, so that the list never waits for GitHub. A new ask ends the one before. */
function takeTitles() {
  if (!running) return
  titling?.abort()
  titling = new AbortController()
  take('titles', 'page.merge_titles', AbortSignal.any([titling.signal, running.signal])).catch(() => {})
}

/** When the tasks were last read for a change, and whether they changed since. */
let paced = -Infinity
let late = false
/** Ends the wait of late tasks early. @type {AbortController | undefined} */
let rest

const left = () => Math.max(0, paced + (document.hasFocus() ? PACE_MS : BEHIND_MS) - performance.now())
addEventListener('focus', () => rest?.abort())

/** The next marks; those held once more when late tasks may be read. @param {AbortSignal} signal */
async function moves(signal) {
  // After a lost connection nothing may have moved: asked without marks, the server answers at once.
  if (offline) return follow(undefined, signal)
  if (!late || !marks) return follow(marks, signal)
  const over = new AbortController()
  rest = over
  const timer = setTimeout(() => over.abort(), left())
  try {
    return await follow(marks, AbortSignal.any([signal, over.signal]))
  } catch (error) {
    if (signal.aborted || !over.signal.aborted) throw error
    return marks
  } finally {
    clearTimeout(timer)
  }
}

/** The reading of what the owner missed that is on its way. @type {AbortController | undefined} */
let missing

/** Reads what happened since the last visit, up to now. */
async function readMissed() {
  if (missing || !running || !since) return
  const mine = (missing = new AbortController())
  const signal = AbortSignal.any([mine.signal, running.signal])
  try {
    const { happened } = await import('./missed.js')
    const answer = await happened(since, signal).catch(() => null)
    signal.throwIfAborted()
    parts = { ...parts, missed: answer }
    draw()
    if (!answer) besideAgain()
  } catch {
    // The next move asks again.
  } finally {
    if (missing === mine) missing = undefined
  }
}

/** Plays back in the space what the owner missed. */
async function playBack() {
  const { missed, tasks } = parts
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
  if (parts.tasks?.tasks.some(({ id }) => id === task)) open(task)
}

/** Ends once no card is open, however it was opened. */
async function cardClosed() {
  // One that was just named opens once its script is there.
  await drawCard()
  if (dialog.open) await new Promise((done) => dialog.addEventListener('close', done, { once: true }))
}

/** Throws where no answer came. @param {Promise<boolean>} came */
async function sure(came) {
  if (!(await came)) throw new Error('no answer')
}

/** The last look at the disk for its icon. @type {AbortController | undefined} */
let looking

/** @param {AbortSignal} signal */
async function live(signal) {
  /** The reads of this time in view, each by itself: none waits for another. @type {Map<string, ReturnType<typeof reading>>} */
  const reads = new Map()
  /**
   * Reads `name` where it is not on its way yet, or once more after that when it `moved`.
   * @param {string} name
   * @param {boolean} moved
   * @param {(signal: AbortSignal) => Promise<unknown>} ask throws without an answer
   */
  const keep = (name, moved, ask) => {
    const one = reads.get(name) ?? reading(ask, () => queueMicrotask(whole))
    reads.set(name, one)
    if (moved || !one.busy()) one.again()
  }
  /** Says when all was read. */
  const whole = () => {
    if (signal.aborted || [...reads.values()].some((one) => one.busy())) return
    settled = marks
    byId('read').textContent = `Read at ${clock(new Date())}`
  }
  const stop = () => reads.forEach((one) => one.stop())
  signal.addEventListener('abort', () => {
    stop()
    marks = settled
  })
  // No mark tells of the room left on the disk.
  const room = () => {
    looking?.abort()
    looking = new AbortController()
    void take('disk', 'disk.look', AbortSignal.any([looking.signal, signal])).catch(() => {})
  }
  const minutely = setInterval(room, 60_000)
  signal.addEventListener('abort', () => clearInterval(minutely))
  room()
  while (!signal.aborted) {
    try {
      const next = await moves(signal)
      const held = marks
      told = next
      offline = false
      tell()
      if (held && (held.started !== next.started || held.unnamed !== next.unnamed)) {
        // What may be shown has changed: nothing read before stays, nor what is on its way.
        stop()
        reads.clear()
        lost.clear()
        asked?.stop.abort()
        titling?.abort()
        missing?.abort()
        missing = undefined
        asking?.abort()
        old = began
        parts = {}
        marks = settled = undefined
        day = undefined
        play()
        draw()
        room()
      }
      const has = marks
      const stirs = (/** @type {typeof PARTS[number]} */ [, , on]) => on.some((/** @type {keyof Marks} */ mark) => has?.[mark] !== next[mark])
      const moved = PARTS.filter((one) => parts[one[0]] == null || stirs(one))
      const changed = !!parts.tasks && (late || moved.some(([part]) => part === 'tasks'))
      late = changed && left() > 0
      if (changed && !late) paced = performance.now()
      const now = PARTS.filter((one) => (changed && one[0] === 'tasks' ? !late : moved.includes(one)))
      if (!parts.look) {
        const first = Promise.withResolvers()
        if (!reads.has('look')) naming = Promise.race([first.promise, new Promise((done) => setTimeout(done, NAMES_MS))]).then(() => {})
        keep('look', false, (own) => sure(take('look', 'page.look', own)).finally(() => first.resolve(undefined)))
      }
      readOpened()
      if (marks?.store !== next.store || marks?.mail !== next.mail) shown?.again()
      if (marks?.staff !== next.staff) shown?.turned()
      if (marks?.deploys !== next.deploys) shown?.deployed()
      // A list of what waits that did not come is asked for again by `awaitNext`.
      for (const one of now) keep(one[0], stirs(one), (own) => (one[0] === 'waits' ? take(one[0], one[1], own) : sure(take(one[0], one[1], own))))
      if (shape.live && (!day || has?.store !== next.store)) keep('day', has?.store !== next.store, takeDay)
      // Only the space shows it. A merge moves the mark of the tasks, and what he has read that of what waits.
      const letters = has?.mail !== next.mail || has?.store !== next.store || has?.waits !== next.waits
      if (shape.live && (!parts.mail || letters)) keep('mail', letters, (own) => sure(take('mail', 'page.mail', own)))
      marks = next
      whole()
    } catch {
      if (signal.aborted) return
      offline = true
      tell()
      await new Promise((again) => setTimeout(again, AGAIN_MS))
    }
  }
}

/** @type {AbortController | undefined} */
let running
function visible() {
  running?.abort()
  running = undefined
  missing = undefined
  if (document.hidden) return leave()
  const from = arrive()
  if (from !== since) {
    since = from
    parts = { ...parts, missed: undefined }
  }
  running = new AbortController()
  void live(running.signal)
}
document.addEventListener('visibilitychange', visible)
// A tab behind another one shows him no place in the space that a load could take.
keeps(() => !!playing || (!document.hidden && !!shape.away?.()))
onOtherFiles(fresh())
back()
draw()
if (deep && roomy) void enter()
else enlist(deep ? 'The space does not open on a phone yet' : NO_DEPTH)
visible()
