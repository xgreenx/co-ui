// Buttons that take no tap for a moment after they came or moved: it was meant for what stood there before.

import { SETTLES, stands, takes } from './dom.js'

/** How long after a tick what moves was moved by it, ms. */
const TICKED = 200
/** How far an edge slips while the button still stands under the finger, px. */
const SLIP = 4

/**
 * Guards the buttons inside `places`. A key goes to its button wherever that stands.
 * @param {HTMLElement[]} places
 * @returns {() => void} notes where they stand now: called whenever something may have moved them
 */
export function still(places) {
  /** @type {import('./dom.js').Shows<string>} */
  const spots = new Map()
  /** What each is known by, however often it is drawn. @type {WeakMap<Element, string>} */
  const names = new WeakMap()
  /** Whether some stood already: those that are there from the start take a tap at once. */
  let looked = false
  /** When he last ticked a box here: he sees what that moves, and a tick sends nothing. */
  let ticked = -Infinity
  for (const place of places) {
    place.addEventListener('change', ({ target }) => {
      if (target instanceof HTMLInputElement && target.type === 'checkbox') ticked = performance.now()
    })
    place.addEventListener('click', (event) => {
      const button = event.target instanceof Element && event.target.closest('.button')
      if (!button || !event.detail || takes(spots, names.get(button) ?? '')) return
      event.preventDefault()
      event.stopPropagation()
    }, true)
  }
  return () => {
    /** @type {Map<string, number>} */
    const seen = new Map()
    const gone = new Set(spots.keys())
    const his = performance.now() - ticked < TICKED
    for (const place of places)
      for (const button of /** @type {NodeListOf<HTMLElement>} */ (place.querySelectorAll('.button'))) {
        const words = `${button.closest('[id]')?.id ?? ''} ${(button.querySelector('b') ?? button).textContent}`
        const nth = (seen.get(words) ?? 0) + 1
        seen.set(words, nth)
        const name = `${words} ${nth}`
        names.set(button, name)
        // By the layout: a pressed button that shrinks a little has not moved.
        let [x, y] = [0, 0]
        for (let at = /** @type {Element | null} */ (button); at instanceof HTMLElement; at = at.offsetParent) [x, y] = [x + at.offsetLeft, y + at.offsetTop]
        const { offsetWidth, offsetHeight } = button
        if (!offsetHeight) continue
        gone.delete(name)
        if (looked && !spots.has(name)) spots.set(name, { what: '', since: performance.now() - (his ? SETTLES : 0) })
        const ready = his && takes(spots, name)
        const spot = spots.get(name)
        const was = spot?.what.split(' ').map(Number) ?? []
        const edges = [x, y, x + offsetWidth, y + offsetHeight]
        if (!edges.every((edge, i) => Math.abs(edge - was[i]) <= SLIP)) stands(spots, name, edges.join(' '))
        if (ready) spots.set(name, { what: edges.join(' '), since: -Infinity })
      }
    for (const name of gone) spots.delete(name)
    looked ||= spots.size > 0
  }
}
