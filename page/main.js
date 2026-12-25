// The page: it shows what the address names, from what `reading.js` has read.

import { byId, called, clock, el, style } from './dom.js'
import { company } from './say/company.js'
import { forms } from './say/say.js'
import { back, fresh, keeps } from './fresh.js'
import { underWay } from './orbits.js'
import { reader } from './reading.js'
import { onOtherFiles } from './source.js'
import { staged } from './stage.js'
import { readTo } from './visit.js'
import { all, asked, known, opens } from './waiting.js'

/** @import { DockerWish, Parts, Shape, Switching } from './answers.js' */
/** @import { Hand } from './stage.js' */

/** What a part is called where it got no answer; the others show that themselves. @type {Partial<Record<keyof Parts, string>>} */
const NAMES = {
  tasks: 'the tasks', members: 'the members', traffic: 'the messages', versions: 'the versions', missed: 'what changed',
  notes: 'the notes', roles: 'the roles', wishes: 'your wishes', merges: 'the merges', runs: 'the test runs', disk: 'the disk',
}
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
  priorities: async (place) => (await styled(import('./priorities.js'), 'priorities.css')).priorities(place, card.open, says.send, moves),
  ring: async (place) => (await import('./ring/ring.js')).ring(place, card.open),
  versions: async (place) => (await import('./versions.js')).versions(place),
  missed: async (place) =>
    (await styled(import('./missed.js'), 'missed.css')).missed(place, card.open, reading.since, reading.missed, deep ? () => void playBack() : undefined),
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
  runs: async (place) => (await styled(import('./runs.js'), 'runs.css')).runs(place, card.open),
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
  card: () => card.shown(),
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
  void card.draw()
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
    shape = script.space(byId('shape'), card.open, { sight, over: head, beside: [needs], put, move, moves, went, returned, into: within }, stand)
  } catch {
    return enlist(NO_DEPTH)
  }
  enlisted = false
  drawView()
  // It opens in the task he was in, at the planet of the card that stands, or with the whole in sight.
  if (!within && !history.state?.card) returned()
  shape.update(now())
  card.again()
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

/** The card and its place. */
const card = staged({ reading, now, tools, held: () => hand, shape: () => shape, view: () => view, went })

/** Whether he is closer to something in the space, by a step that "back" undoes. */
let inside = !!history.state?.inside
/** The big task he is in. Its step names it, so that a page loaded anew finds the way in again. @type {string | undefined} */
let within = typeof history.state?.inside === 'string' ? history.state.inside : undefined
/** Whether the whole is in sight, or he is on the way there. */
let far = true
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
  far = false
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
  history.pushState({ ...state, ...card.over() }, '', hash)
}

/** The whole is in sight again by another way, so "back" has nothing to undo; or he is in no task any more, but still closer to something. @param {boolean} [still] */
function returned(still) {
  within = undefined
  far = !still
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

addEventListener('popstate', ({ state }) => {
  const before = view
  drawView()
  drawRole()
  reading.opened(view !== before)
  void card.draw()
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
    far = true
    shape.whole?.()
  }
  inside = !!state?.inside
  if (!inside) return
  // After "forward", and where the page was loaded in another view, the space knows nothing of this step yet.
  if (far) {
    if (state.inside === true) {
      // Which planet it was stands nowhere.
      inside = false
      return history.back()
    }
    within = state.inside
    shape.into?.(state.inside)
  }
  // Under a card he may have gone into another task.
  history.replaceState({ ...state, ...closer() }, '')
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
  await playback(byId('shape'), () => shape, missed, name, cardOf, card.closed, signal)
  if (playing?.signal === signal) playing = undefined
}

/** Opens a task's card; an ended task has none. @param {string} task */
function cardOf(task) {
  if (reading.parts().tasks?.tasks.some(({ id }) => id === task)) card.open(task)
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
