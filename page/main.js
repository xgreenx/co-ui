// The page: it shows what the address names, from what `reading.js` has read.

import { byId, called, clock, el, styled, swap } from './dom.js'
import { company } from './say/company.js'
import { forms } from './say/say.js'
import { finger } from './finger.js'
import { meant } from './meant.js'
import { fresh, looks } from './fresh.js'
import { underWay } from './orbits.js'
import { reader } from './reading.js'
import { steadies } from './steady.js'
import { heed } from './stumble.js'
import { onOtherFiles } from './source.js'
import { address, staged } from './stage.js'
import { again, viewed, VIEWS } from './views.js'
import { all, asked, known, opens } from './waiting.js'
import { closed, gone, opened, turned } from './window.js'

heed()

/** @import { Parts, Shape } from './answers.js' */
/** @import { Hand } from './stage.js' */

/** What a part is called where it got no answer; the others show that themselves. @type {Partial<Record<keyof Parts, string>>} */
const NAMES = {
  waits: 'what waits for you', tasks: 'the tasks', members: 'the members', traffic: 'the messages', asks: 'who waits for an answer', missed: 'what changed',
  notes: 'the notes', gripes: 'what cost time', roles: 'the roles', wishes: 'what you asked for', merges: 'the merges', runs: 'the test runs', disk: 'the disk',
}
/** The button at the edge, with how many things wait. */
const needs = byId('needs')
/** Its text changes and is never put in anew: Safari sends no click where that happens before he lets go. */
const number = needs.appendChild(new Text())
/** What stands before the space is there, and in its place. @type {Shape} */
const NOTHING = { update() {}, close() {} }
let shape = NOTHING
/** Whether the lists stand in place of the space. */
let enlisted = false
/** The tasks on their way to another orbit, for the space and the list. */
const moves = underWay(() => reading.stored())
/** The pieces on their way to another orbit inside their task. */
const pieces = underWay(() => reading.stored())
const NO_DEPTH = 'This browser draws no 3D'
/** The items with a press on its way, alone or in a list: none takes another. @type {Set<number>} */
const sending = new Set()
/** What sends his presses and words. It loads with the first thing that can send. */
const sends = () => import('./send.js')
const says = forms(async () => {
  const [{ sending }, { askWord, say }] = await Promise.all([import('./say/sending.js'), sends()])
  return sending(askWord, (sent) => reading.answered(say(sent)))
}, (key) => asked(reading.parts().waits, key))
/** Loads what sends his words, and the forms, once what he looks at is drawn: a line that breaks later would leave them out. */
const ready = () => requestAnimationFrame(() => setTimeout(says.ready))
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
    { press: (sent, passkey) => reading.answered(press(sent, passkey)), takeBack: (n) => reading.answered(takeBack(n)), expect: (sent) => expectPress({ send: 'press', ...sent }, () => !!document.querySelector(`.press[data-item="${sent.item}"][data-mark="${sent.mark}"]`)) },
    reading.look,
    draw,
    sending,
  )
  acts.update(reading.parts().waits?.items ?? [])
  ready()
  return (hand = { acts, says: ways(says, draw, moves, lasts) })
}

/** What the page has read. */
const reading = reader({
  draw,
  tell,
  done: () => { byId('read').textContent = `Read at ${clock(new Date())}` },
  view: () => views.view(),
  shape: () => shape,
  card: () => card.shown(),
})
/** Says what the page shows from before, since no answer came. A view that has nothing to show says so itself. */
function tell() {
  const parts = reading.parts()
  // What waits stands in every view: its number, and its buttons on the cards.
  const beside = (/** @type {keyof Parts} */ part) => part !== 'waits' && part !== views.view() && VIEWS.some(([name]) => name === part)
  const names = reading.lost().filter((part) => parts[part] && !beside(part)).flatMap((part) => NAMES[part] ?? [])
  const those = new Intl.ListFormat('en').format(names)
  byId('lost').textContent = reading.offline()
    ? 'No connection. Trying again.'
    : names.length ? `${those.charAt(0).toUpperCase()}${those.slice(1)} can’t be updated right now. You see the last state.` : ''
}

/** The buttons that answer or press what waits: none of a calm form. */
const SENDS = ':is(.ask:not(.calm), .quick, .several, .tile.needs) button.button:not([data-opens], .read)'
/** Whether the list of what waits is an old one, since its last read got no answer: it may show what is done by now. */
const unsure = () => !!reading.parts().waits && reading.lost().includes('waits')
document.addEventListener('click', (event) => {
  if (!unsure() || !(event.target instanceof Element && event.target.closest(SENDS))) return
  event.preventDefault()
  event.stopPropagation()
}, { capture: true })

/** What was read, and what he answered or pressed here since. @returns {Parts} */
function now() {
  const parts = reading.parts()
  return parts.waits ? { ...parts, waits: known(parts.waits, opens(hand?.acts, hand?.says)) } : parts
}

/** The most tasks that a line names. */
const NAMED = 3

/**
 * The tasks that can't be read whole, by name where they are few. One on the list opens; of one whose log is broken
 * only the id is known.
 * @param {Parts['tasks']} tasks
 */
function unread(tasks) {
  if (!tasks?.unread) return []
  const { unread_in: ids = [] } = tasks
  const names = (ids.length > NAMED ? [] : ids).map((id) => {
    const task = tasks.tasks.find((one) => one.id === id)
    if (!task) return id
    const link = el('a', '', called(task))
    link.href = address(id)
    return link
  })
  const many = `${tasks.unread} ${tasks.unread === 1 ? 'task' : 'tasks'} can’t be read whole`
  return names.length ? [`${many}: `, ...names.flatMap((name, i) => (i ? [', ', name] : [name]))] : [many]
}

function draw() {
  steadies(byId('shape').parentElement ?? document.body, now(), drawAll)
}

function drawAll() {
  tell()
  document.body.classList.toggle('unsure', unsure())
  hand?.acts.update(reading.parts().waits?.items ?? [])
  const parts = now()
  const { waits } = parts
  const many = all(waits)
  swap(byId('unread'), el('p', '', ...unread(parts.tasks)))
  byId('count').replaceChildren(
    ...(many
      ? [el('b', '', `${many}`), el('span', '', many === 1 ? 'thing waits for you' : 'things wait for you')]
      : waits === null
        ? ['What waits for you can’t be read right now']
        : []),
  )
  byId('count').hidden = !!waits && !many
  needs.hidden = !many
  number.data = `${many}`
  needs.ariaLabel = `${many} ${many === 1 ? 'thing waits' : 'things wait'} for you: open`
  const stopped = !!parts.switches?.stopped
  document.body.classList.toggle('stopped', stopped)
  byId('more').ariaLabel = stopped ? 'More: all work stands still' : 'More'
  const room = parts.disk && `${Math.round(parts.disk.free / 1e9)} GB`
  byId('room').textContent = room ?? ''
  byId('free').textContent = room ? `, ${room} free` : ''
  moves.read(parts.tasks, parts.stored)
  shape.update(parts)
  whole.update(parts)
  views.update(parts)
  void card.draw()
}

/** The playback that runs in the space. @type {AbortController | undefined} */
let playing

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
  const script = await styled(import('./space/systems.js'), 'space.css').catch(() => null)
  if (!script) return enlist('The space did not load', again())
  byId('shape').replaceChildren()
  try {
    shape = script.space(byId('shape'), card.open, { sight, over: head, beside: [needs], asks: card.asks, put, move, moves, pieces, went, returned, into: within, renewed: () => void card.draw() }, stand)
  } catch {
    return enlist(NO_DEPTH)
  }
  enlisted = false
  views.draw()
  // It opens in the task he was in, at the planet of the card that stands, or with the whole in sight.
  if (!within && !history.state?.card) returned()
  shape.update(now())
  card.again()
  reading.space()
  ready()
}

/** Puts a member on a task, as the form of the task's card does. @type {import('./space/carry.js').Put} */
const put = (member, task) => says.reach((form) => form.put(task, member))

/** Puts a task on another orbit, as the buttons of its card do. @type {import('./space/steer.js').Move} */
const move = (task, to, then) => says.reach((form) => form.move(task, to, then))

/** The lists stand in for the space, under one sentence. @param {string} why @param {...HTMLElement} way */
function enlist(why, ...way) {
  shape.close()
  shape = NOTHING
  enlisted = true
  byId('shape').replaceChildren(el('p', 'none', `${why}, so what waits for you and the tasks stand here as lists; a task’s card has its chat.`), ...way)
  views.draw()
  ready()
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

/** The card and its place. */
const card = staged({ reading, now, tools, held: () => hand, shape: () => shape, view: () => views.view(), went })

/** The views, their tabs and the menu. */
const views = viewed({
  reading, now, tools, sends, says, moves, sending, draw, card,
  replay: deep ? () => void playBack() : undefined,
  enlisted: () => enlisted,
  shape: () => shape,
  left: () => playing?.abort(),
})

const under = byId('under')
const shut = () => under.hidePopover()
under.addEventListener('toggle', () => (under.matches(':popover-open') ? opened(shut) : closed(shut)))
// A link in the window takes over its step; one beside it closes the window and waits until the step is gone.
addEventListener('click', (event) => {
  const link = event.target instanceof Element && event.target.closest('a')
  const to = link ? link.getAttribute('href') : undefined
  if (!link || !to?.startsWith('#') || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
  const inside = under.contains(link)
  const wait = inside ? undefined : gone()
  if (!inside && !wait) return
  event.preventDefault()
  if (wait) {
    // A key on the link leaves the window open.
    shut()
    void wait.then(() => (location.hash = to))
  } else if (link.hash === location.hash) shut()
  else {
    // WebKit keeps the state of the step that is replaced.
    history.replaceState(null, '')
    location.replace(to)
  }
})

/** Whether he is closer to something in the space, by a step that "back" undoes. */
let inside = !!history.state?.inside
/** The big task he is in. Its step names it, so that a page loaded anew finds the way in again. @type {string | undefined} */
let within = typeof history.state?.inside === 'string' ? history.state.inside : undefined
/** Whether the whole is in sight, or he is on the way there. */
let far = true
/** What a step closer holds. */
const closer = () => ({ inside: within ?? true })
/**
 * What is still to happen to that step: it `leaves` as it is being taken away; it lies `undone` under a card, to be passed
 * over once the card is closed; or it is `owed`, since he came closer while a page of the card was open, and goes under the
 * card once that page is closed.
 * @type {'leaves' | 'undone' | 'owed' | undefined}
 */
let pending
/** Going closer in the space is a step, so that "back" shows the whole again and doesn't leave the page. @param {string} [task] the one he goes into */
function went(task) {
  if (views.view() !== 'shape') return
  const wait = gone()
  if (wait) return void wait.then(() => went(task))
  inside = true
  far = false
  // Closer to a piece he is still in its task.
  within = task ?? within
  if (pending === 'undone') pending = undefined
  const { state } = history
  // One that is being taken away comes back once it is gone.
  if (state?.inside) return history.replaceState({ ...state, ...closer() }, '')
  if (state?.page) {
    pending = 'owed'
    return
  }
  const { hash, pathname } = location
  if (!/^#task\//.test(hash)) return history.pushState(closer(), '')
  // A card closes first, so the step goes under it.
  history.replaceState(state?.card ? closer() : null, '', pathname)
  if (!state?.card) history.pushState(closer(), '')
  history.pushState({ ...state, ...card.over() }, '', hash)
}

/** The whole is in sight again by another way, so "back" has nothing to undo; or he is in no task any more, but still closer to something. @param {boolean} [still] */
function returned(still) {
  const wait = gone()
  if (wait) return void wait.then(() => returned(still))
  within = undefined
  far = !still
  if (!inside) return
  if (still) {
    if (history.state?.inside) history.replaceState({ ...history.state, ...closer() }, '')
    return
  }
  inside = false
  if (!history.state?.inside || pending === 'leaves') return
  if (history.state.card) pending = 'undone'
  else {
    pending = 'leaves'
    history.back()
  }
}

// A step back, as a card or a small window closes, leaves him where he reads: the browser would go to the view that the address
// names, or to where he was before. A page loaded anew has its place from the browser.
addEventListener('pagehide', () => { history.scrollRestoration = 'auto' })
addEventListener('pageshow', () => { history.scrollRestoration = 'manual' })

addEventListener('popstate', ({ state }) => {
  if (turned(state)) return
  const before = views.view()
  views.draw()
  const turns = views.view() !== before
  if (turns) scrollTo({ top: 0, behavior: 'instant' })
  views.role()
  reading.opened(turns)
  void card.draw()
  views.entry(turns)
  if (state?.page) return
  if (pending === 'owed') {
    pending = undefined
    if (inside) return went(within)
  }
  // A card lies over the step below it.
  if (state?.card) return
  if (pending === 'leaves') {
    pending = undefined
    if (inside) history.pushState(closer(), '')
    return
  }
  if (pending === 'undone' && state?.inside) {
    pending = undefined
    return history.back()
  }
  if (inside && !state?.inside && views.view() === 'shape') {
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
  await playback(byId('shape'), () => shape, missed, tasks, cardOf, card.closed, signal)
  if (playing?.signal === signal) playing = undefined
}

/** Opens a task's card; an ended task has none. @param {string} task */
function cardOf(task) {
  if (reading.parts().tasks?.tasks.some(({ id }) => id === task)) card.open(task)
}

document.addEventListener('visibilitychange', reading.visible)
looks(() => !!playing || !!shape.away?.())
meant()
finger()
onOtherFiles(fresh())
draw()
if (deep) void enter()
else enlist(NO_DEPTH)
reading.visible()
