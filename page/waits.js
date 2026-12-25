// The page of all that waits on the owner: a line each, with its whole words and yes and no, which unfolds where it stands.

import { called, el, moment, once, style, swap } from './dom.js'
import { single } from './links.js'
import { hold } from './steady.js'
import { still } from './still.js'
import { answer, listed, missing, waiting, whole } from './waiting.js'

/** @import { Parts } from './answers.js' */
/** @import { buttons } from './press.js' */
/** @import { ways } from './say/ways.js' */

await style('ask.css')

/**
 * @param {HTMLElement} view
 * @param {ReturnType<typeof buttons>} acts
 * @param {HTMLElement} above what stands over the list
 * @param {ReturnType<typeof ways>} says
 */
export function waits(view, acts, above, says) {
  const place = el('div', '')
  /** @type {Map<string, { item: HTMLDetailsElement, line: HTMLElement, quick: HTMLElement, told: HTMLElement, what: HTMLElement, task: HTMLElement, body: HTMLElement, n: number | undefined }>} */
  const drawn = new Map()
  const note = el('p', 'none quiet')
  place.append(note)
  const off = el('summary', '')
  const back = el('ul', '')
  const later = el('details', 'later', off, back)
  view.append(above, place)
  const settle = still([view])
  // Whatever moves a button changes the height of one of these.
  const sizes = new ResizeObserver(settle)
  for (const part of [above, place]) sizes.observe(part)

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
  })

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
    const line = el('div', 'waits-line', item, quick, told)
    item.id = `waits-${key}`
    line.id = `line-${key}`
    const made = { item, line, quick, told, what, task, body, n: /** @type {number | undefined} */ (undefined) }
    item.addEventListener('toggle', () => {
      name()
      if (item.open && made.n !== undefined) acts.opened(made.n)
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

  return {
    show,
    /**
     * @param {Parts} parts
     * @param {string} [named] the one to open first, and the first time to bring into sight
     */
    update(parts, named) {
      // What is answered stays where it stood, with its button to change the answer, until the manager takes it off.
      const all = listed(parts.waits)
      const first = drawn.size === 0
      note.textContent = parts.waits
        ? missing(parts.waits).join(' ') || (waiting(parts.waits).length ? '' : 'Nothing waits for you.')
        : parts.waits === null
          ? 'What waits for you can’t be read right now.'
          : 'Reading what waits for you\u2026'
      const keys = new Set(all.map((wait) => wait.key))
      for (const [key, { line }] of drawn) {
        if (!keys.has(key)) {
          line.remove()
          drawn.delete(key)
        }
      }
      all.forEach((wait, i) => {
        const made = drawn.get(wait.key) ?? make(wait.key)
        const { item, line, quick, told, what, task, body } = made
        made.n = wait.n
        what.textContent = says.said(wait) + wait.what
        const its = parts.tasks?.tasks.find((one) => one.id === wait.task)
        task.textContent = [...(its ? [called(its)] : []), ...(wait.answered ? ['answered'] : [])].join(' · ')
        item.classList.toggle('answered', says.answered(wait))
        const act = wait.n === undefined ? undefined : acts.quick(wait.n)
        swap(told, el('div', '', ...(act?.told ?? [])))
        swap(quick, el('div', '', ...says.quick(wait, act, () => { item.open = true })), item.querySelector('summary'))
        const fresh = single(el('div', '', ...answer(wait), ...whole(wait, parts, wait.n === undefined ? undefined : acts.of(wait.n, item.open)), ...says.wait(wait)))
        swap(body, fresh, item.querySelector('summary'))
        if (place.children[i] !== line) place.insertBefore(line, place.children[i] ?? null)
      })
      const its = named === undefined ? undefined : drawn.get(named)
      if (first && its) {
        if (!stood) show(/** @type {string} */ (named))
        else its.item.open = true
      }
      stood ||= drawn.size > 0
      settle()
      const { later: put = [], later_hidden: more = 0 } = parts.waits ?? {}
      if (!put.length && !more) return later.remove()
      off.textContent = [`${put.length + more} put off`, ...(put[0] ? [`the next comes back at ${moment(put[0].until)}`] : [])].join(', ')
      back.replaceChildren(
        ...put.map(({ what, until }) => el('li', '', el('strong', '', what), el('span', 'quiet', `Comes back at ${moment(until)}`))),
        ...(more ? [el('li', 'quiet', `${more} more ${more === 1 ? 'is' : 'are'} put off, hidden on this page.`)] : []),
      )
      if (!later.isConnected) view.append(later)
    },
  }
}
