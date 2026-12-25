// Buttons that take no tap for a moment after they moved: it was meant for what stood there before.

import { stands, takes } from './dom.js'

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
  for (const place of places)
    place.addEventListener('click', (event) => {
      const button = event.target instanceof Element && event.target.closest('.button')
      if (!button || !event.detail || takes(spots, names.get(button) ?? '')) return
      event.preventDefault()
      event.stopPropagation()
    }, true)
  return () => {
    /** @type {Map<string, number>} */
    const seen = new Map()
    for (const place of places)
      for (const button of /** @type {NodeListOf<HTMLElement>} */ (place.querySelectorAll('.button'))) {
        const words = `${button.closest('.waits-line, details')?.id ?? ''} ${(button.querySelector('b') ?? button).textContent}`
        const nth = (seen.get(words) ?? 0) + 1
        seen.set(words, nth)
        names.set(button, `${words} ${nth}`)
        // By the layout: a pressed button that shrinks a little has not moved.
        let [x, y] = [0, 0]
        for (let at = /** @type {Element | null} */ (button); at instanceof HTMLElement; at = at.offsetParent) [x, y] = [x + at.offsetLeft, y + at.offsetTop]
        const { offsetWidth, offsetHeight } = button
        if (offsetHeight) stands(spots, `${words} ${nth}`, `${x} ${y} ${offsetWidth} ${offsetHeight}`)
      }
  }
}
