// The page of all that waits on the owner: a line each, with its whole words and yes and no, which unfolds where it stands.

import { called, el, moment, once, style, swap } from './dom.js'
import { single } from './links.js'
import { request } from './request.js'
import { hold } from './steady.js'
import { holds, still } from './still.js'
import { answer, listed, missing, opens, waiting, whole } from './waiting.js'

/** @import { Parts, Waits } from './answers.js' */
/** @import { buttons } from './press.js' */
/** @import { ways } from './say/ways.js' */
/** @import { Wait } from './waiting.js' */

await style('ask.css')

/**
 * @param {HTMLElement} view
 * @param {ReturnType<typeof buttons>} acts
 * @param {{ place: HTMLElement, update: (waits: Waits | null | undefined) => void, left: () => void }} above what stands over the list
 * @param {ReturnType<typeof ways>} says
 */
export function waits(view, acts, above, says) {
  const place = el('div', '')
  /** @type {Map<string, { item: HTMLDetailsElement, line: HTMLElement, quick: HTMLElement, requests: HTMLElement, told: HTMLElement, what: HTMLElement, task: HTMLElement, body: HTMLElement, again: HTMLElement, wait: Wait | undefined }>} */
  const drawn = new Map()
  const note = el('p', 'none quiet')
  const list = el('div', '')
  // Under the lines, so that what it says moves none of them.
  place.append(list, note)
  const off = el('summary', '')
  const back = el('ul', '')
  const later = el('details', 'later', off, back)
  view.append(above.place, place)
  const settle = still([view])
  // Whatever moves a button changes the height of one of these.
  const sizes = new ResizeObserver(settle)
  for (const part of [above.place, place]) sizes.observe(part)

  /** Names the question that stands open in the address, so that a page that loads anew opens it again. */
  function name() {
    if (!/^#waits(\/|$)/.test(location.hash)) return
    const key = [...drawn].find(([, { item }]) => item.open)?.[0]
    const to = key === undefined ? '#waits' : `#waits/${key}`
    if (to !== location.hash) history.replaceState(history.state, '', to)
  }
  // Its tab leads back to the list with the question still open. A question that is named before it is read keeps its name.
  addEventListener('hashchange', () => {
    if (location.hash === '#waits') name()
    if (away && /^#waits(\/|$)/.test(location.hash)) {
      away = false
      settle.anew()
    }
    // A card opens over the list, which stands on under it.
    if (/^#(waits|task)(\/|$)/.test(location.hash)) return
    away = true
    left()
  })

  /** Whether he left the view since: its lines may stand elsewhere when he comes back. */
  let away = false
  /** The keys of the list as it was read last, in its order. @type {string[]} */
  let order = []

  /** He left the view: what is off the list goes, and each line takes its own place and height. */
  function left() {
    above.left()
    holds(above.place, false)
    for (const [key, { line }] of drawn) {
      holds(line, false)
      if (order.includes(key)) continue
      line.remove()
      drawn.delete(key)
    }
    sort()
  }

  /** Puts the lines in the order in which the list was read. */
  function sort() {
    order.forEach((key, i) => {
      const line = drawn.get(key)?.line
      if (line && list.children[i] !== line) list.insertBefore(line, list.children[i] ?? null)
    })
  }

  /** One that is off the list: it says so, and takes no press; where he cannot see it, it goes. @param {string} key */
  function over(key) {
    const one = drawn.get(key)
    if (!one?.line.offsetHeight) {
      one?.line.remove()
      drawn.delete(key)
      return
    }
    if (!one.wait) return
    holds(one.line)
    if (!one.item.classList.contains('answered')) one.told.replaceChildren(el('p', 'quiet', 'It no longer waits for you.'))
    one.item.classList.add('answered')
    one.quick.replaceChildren()
    one.again.replaceChildren()
    for (const buttons of one.body.querySelectorAll('.buttons')) buttons.remove()
    one.wait = undefined
  }

  /** @param {string} key */
  function make(key) {
    const what = el('strong', '')
    const task = el('span', 'quiet')
    const body = el('div', '')
    const title = el('summary', '', what, task)
    // It takes the focus of a button that is gone, with the key still held.
    title.addEventListener('keydown', once)
    // The one that was open above it folds, and this one stays under his hand.
    title.addEventListener('click', (event) => {
      event.preventDefault()
      hold(document.documentElement, [title], () => { item.open = !item.open })
    })
    const item = el('details', 'ask', title, body)
    // The browser closes the one that was open.
    item.name = 'waits'
    const quick = el('div', 'quick')
    const told = el('div', 'became')
    told.setAttribute('role', 'status')
    const again = el('div', 'again')
    const requests = el('div', 'requests')
    const line = el('div', 'waits-line', item, quick, requests, told, again)
    item.id = `waits-${key}`
    line.id = `line-${key}`
    const made = { item, line, quick, requests, told, what, task, body, again, wait: /** @type {Wait | undefined} */ (undefined) }
    item.addEventListener('toggle', () => {
      name()
      holds(line, false)
      // What can still be done stands under the title, or under the closed line.
      if (item.open) title.after(again)
      else line.append(again)
      if (item.open && made.wait?.n !== undefined) acts.opened(made.wait.n)
    })
    // One whose answers don't stand on its line is answered anew where they do.
    again.addEventListener('click', () => {
      const { wait } = made
      if (wait && opens(acts, says)(wait) && !(wait.n !== undefined && acts.quick(wait.n)?.goes) && !quick.childElementCount) item.open = true
    })
    drawn.set(key, made)
    return made
  }

  /** Opens the one that his press named, and leads there. @param {string} key */
  function show(key) {
    const one = drawn.get(key)
    if (!one) return
    one.item.open = true
    one.line.scrollIntoView({ block: 'start' })
  }
  /** Whether the list stood here before. */
  let stood = false

  /** @param {Parts} parts */
  function draw(parts) {
    if (drawn.size) holds(above.place)
    above.update(parts.waits)
    // Each keeps its place and height until he leaves the view, also what is answered or off the list.
    const all = listed(parts.waits)
    note.textContent = parts.waits
      ? missing(parts.waits).join(' ') || (waiting(parts.waits).length ? '' : 'Nothing waits for you.')
      : parts.waits === null
        ? 'What waits for you can’t be read right now.'
        : 'Reading what waits for you\u2026'
    const keys = new Set(all.map((wait) => wait.key))
    order = [...keys]
    // While nobody knows what may be shown, nothing stands.
    if (!parts.waits) left()
    else for (const key of drawn.keys()) if (!keys.has(key)) over(key)
    for (const wait of all) {
      const made = drawn.get(wait.key) ?? make(wait.key)
      const { item, line, quick, requests, told, what, task, body, again } = made
      const act = wait.n === undefined ? undefined : acts.quick(wait.n)
      // One that runs in a list pressed above keeps its other answers.
      const still = (opens(acts, says)(wait) && !act?.goes) || (wait.n !== undefined && acts.stand(wait.n)?.is === 'listed')
      if (made.wait) holds(line)
      made.wait = wait
      what.textContent = says.said(wait) + wait.what
      const its = parts.tasks?.tasks.find((one) => one.id === wait.task)
      task.textContent = [...(its ? [called(its)] : []), ...(wait.answered ? ['answered'] : [])].join(' · ')
      item.classList.toggle('answered', says.answered(wait))
      swap(told, el('div', '', ...(act?.told ?? [])))
      swap(requests, el('div', '', ...(wait.requests ?? []).map(request)))
      // Under the hand that answered nothing takes a press: what can still be done stands under the line.
      if (!still && quick.childElementCount) quick.style.minWidth = `${quick.offsetWidth}px`
      else if (still) quick.style.removeProperty('min-width')
      swap(quick, el('div', '', ...(still ? says.quick(wait, act) : [])), item.querySelector('summary'))
      const fresh = single(el('div', '', ...answer(wait), ...whole(wait, parts, wait.n === undefined ? undefined : acts.of(wait.n, item.open)), ...says.wait(wait)))
      const after = still ? [] : [...fresh.querySelectorAll('.buttons')]
      for (const one of after) one.remove()
      swap(again, el('div', '', ...after.filter((one) => !one.matches('.says'))), item.querySelector('summary'))
      swap(body, fresh, item.querySelector('summary'))
      if (!line.isConnected) list.append(line)
    }
    // Where he sees none of them, a new one takes its own place.
    if (!list.offsetHeight) sort()
    const { later: put = [], later_hidden: more = 0 } = parts.waits ?? {}
    if (!put.length && !more) return later.remove()
    off.textContent = [`${put.length + more} put off`, ...(put[0] ? [`the next comes back at ${moment(put[0].until)}`] : [])].join(', ')
    back.replaceChildren(
      ...put.map(({ what, until }) => el('li', '', el('strong', '', what), el('span', 'quiet', `Comes back at ${moment(until)}`))),
      ...(more ? [el('li', 'quiet', `${more} more ${more === 1 ? 'is' : 'are'} put off, hidden on this page.`)] : []),
    )
    if (!later.isConnected) view.append(later)
  }

  return {
    show,
    /**
     * @param {Parts} parts
     * @param {string} [named] the one to open first, and the first time to bring into sight
     */
    update(parts, named) {
      const first = drawn.size === 0
      draw(parts)
      const its = named === undefined ? undefined : drawn.get(named)
      if (first && its) {
        if (!stood) show(/** @type {string} */ (named))
        else its.item.open = true
      }
      stood ||= drawn.size > 0
      settle()
    },
  }
}
