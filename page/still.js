// Buttons that take no tap for a moment after they came or moved: it was meant for what stood there before. One that
// sends nothing by itself has `data-opens` and takes each tap.

import { SETTLES, stands, takes } from './dom.js'

/** How far an edge slips while the button still stands under the finger, px. */
const SLIP = 4

/**
 * Guards the buttons inside `places`. A key goes to its button wherever that stands. A button is known by its
 * `data-name` where it has one, else by its words.
 * @param {HTMLElement[]} places @param {string} [buttons] which of their elements are the buttons
 * @returns {(() => void) & { anew: () => void }} notes where they stand now: called whenever something may have moved them;
 *   `anew` where the page itself brought another part of them before his eyes: all of them came just now
 */
export function still(places, buttons = '.button') {
  /** @type {import('./dom.js').Shows<string>} */
  const spots = new Map()
  /** What each is known by, however often it is drawn. @type {WeakMap<Element, string>} */
  const names = new WeakMap()
  /** Whether some stood already: those that are there from the start take a tap at once. */
  let looked = false
  for (const place of places) {
    // He sees what a tick of his moves or names anew, and a tick sends nothing. By now it is drawn.
    place.addEventListener('change', ({ target }) => {
      if (target instanceof HTMLInputElement && target.type === 'checkbox') look(true)
    })
    place.addEventListener('click', (event) => {
      const button = event.target instanceof Element && /** @type {HTMLElement | null} */ (event.target.closest(buttons))
      const name = (button && names.get(button)) || ''
      if (!button || 'opens' in button.dataset || !event.detail || takes(spots, name)) return
      event.preventDefault()
      event.stopPropagation()
      // It shows that it took nothing, and is whole again once it takes a tap.
      const left = SETTLES - performance.now() + (spots.get(name)?.since ?? 0)
      button.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: Math.max(left, 0), easing: 'ease-in' })
    }, true)
  }
  return Object.assign(() => look(false), {
    anew() {
      spots.clear()
      looked = true
      look(false)
    },
  })

  /** @param {boolean} his whether a tick of his drew what stands here now */
  function look(his) {
    /** @type {Map<string, number>} */
    const seen = new Map()
    const gone = new Set(spots.keys())
    for (const place of places)
      for (const button of /** @type {NodeListOf<HTMLElement>} */ (place.querySelectorAll(buttons))) {
        const words = `${button.closest('[id]')?.id ?? ''} ${button.dataset.name ?? (button.querySelector('b') ?? button).textContent}`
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
        const ready = his && takes(spots, name)
        if (looked && !spots.has(name)) spots.set(name, { what: '', since: performance.now() })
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

/** Where the hand was last. @type {{ x: number, y: number } | undefined} */
let hand
for (const heard of ['pointermove', 'pointerdown'])
  addEventListener(heard, (event) => {
    const { clientX: x, clientY: y } = /** @type {PointerEvent} */ (event)
    hand = { x, y }
  }, { capture: true, passive: true })

/** The place keeps the height that it has now, so that nothing moves up from below it; or takes its own again. @param {HTMLElement} place @param {boolean} [on] */
export function holds(place, on = true) {
  if (!on) return void place.style.removeProperty('min-height')
  const { height } = getComputedStyle(place)
  if (height !== 'auto') place.style.minHeight = height
}

/**
 * Draws a list, and scrolls by as much as this moved what lies under the hand: the button nearest to it in one of the
 * `blocks`, else the block itself.
 * @param {HTMLElement} list @param {string} blocks each stays the same element @param {() => void} draw
 */
export function steady(list, blocks, draw) {
  const block = hand && document.elementFromPoint(hand.x, hand.y)?.closest(blocks)
  if (!hand || !(block instanceof HTMLElement) || !list.contains(block)) return draw()
  const { y } = hand
  const buttons = () => /** @type {HTMLElement[]} */ ([...block.querySelectorAll('.button')]).filter((one) => one.offsetHeight)
  const far = (/** @type {HTMLElement} */ one) => Math.abs(one.getBoundingClientRect().top + one.offsetHeight / 2 - y)
  const near = buttons().toSorted((one, other) => far(one) - far(other))[0]
  const [words, was, stood] = [near?.textContent, near?.getBoundingClientRect().top, block.getBoundingClientRect().top]
  draw()
  const same = buttons().find((one) => one.textContent === words)
  const by = same && was !== undefined ? same.getBoundingClientRect().top - was : block.getBoundingClientRect().top - stood
  if (Math.abs(by) < 1) return
  /** @type {Element | null} */
  let scrolls = list
  while (scrolls && !(scrolls.scrollHeight > scrolls.clientHeight && /auto|scroll/.test(getComputedStyle(scrolls).overflowY))) scrolls = scrolls.parentElement
  ;(scrolls ?? document.scrollingElement)?.scrollBy({ top: by, behavior: 'instant' })
}
