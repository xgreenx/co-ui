// What he reads stays under his eyes where something above it leaves or grows: Safari before 27 lets it slip.

/** @import { Parts } from './answers.js' */

/** A scroll rests once the last one is so old. */
const RESTS_MS = 150
let scrolled = -Infinity
// The chat keeps its own place, and the rest of the page goes on while he scrolls there. A test takes the names of the views
// where there is no window.
if (typeof window !== 'undefined') addEventListener('scroll', ({ target }) => {
  if (!(target instanceof Element && target.closest('.log'))) scrolled = performance.now()
}, { capture: true, passive: true })

/** Until when a scroll may still go on, which a write would end: nothing new is drawn before. */
export function rested() {
  const left = scrolled + RESTS_MS - performance.now()
  return left > 0 ? new Promise((done) => setTimeout(done, left)) : undefined
}

/** What scrolls and is held now: a change within a change is held with it. @type {Set<Element>} */
const held = new Set()
/** @param {Element} box @param {() => void} change */
function makes(box, change) {
  held.add(box)
  try {
    change()
  } finally {
    held.delete(box)
  }
}

/** @param {Element} one */
const drawn = (one) => one.getClientRects().length > 0

/** What the upper edge of `box` cuts, the innermost first, each with those beside it that are in sight. @param {Element} box @param {Element} within */
function lines(box, within) {
  const edge = box === document.documentElement ? 0 : box.getBoundingClientRect().top
  const end = edge + box.clientHeight
  /** @type {Element[]} */
  const all = []
  for (let at = /** @type {Element | undefined} */ (within); at; ) {
    const seen = [...at.children].filter((child) => {
      const { top, bottom } = child.getBoundingClientRect()
      return drawn(child) && bottom > edge + 1 && top < end
    })
    all.unshift(...seen)
    at = seen[0] && seen[0].getBoundingClientRect().top < edge ? seen[0] : undefined
  }
  return all
}

/** Makes the `change`; the first of `ones` that still stands, or was drawn anew with the same words, then stands where it stood. @param {Element} box what scrolls @param {Element[]} ones @param {() => void} change */
export function hold(box, ones, change) {
  const were = ones.map((one) => ({ one, top: one.getBoundingClientRect().top, words: one.textContent }))
  makes(box, change)
  for (const { one, top, words } of were) {
    const same = one.isConnected ? [one] : words ? [...box.getElementsByTagName(one.localName)].filter((other) => other.textContent === words) : []
    const [stands, second] = same.filter(drawn)
    // Of two with the same words nobody knows which it was.
    if (!stands || second) continue
    const by = stands.getBoundingClientRect().top - top
    if (Math.abs(by) < 1) return
    box.scrollTop += by
    return
  }
}

/** Makes the `change`, and leaves what he reads in `box` where it stands. @param {Element} box what scrolls @param {Element} within what holds the lines @param {() => void} change */
export function steady(box, within, change) {
  if (held.has(box)) change()
  else if (box.scrollTop < 1) makes(box, change)
  else hold(box, lines(box, within), change)
}

/** The same for a change within `place` alone: on the card's page that holds it, or on the page of the lists. @param {Element} place @param {() => void} change */
export function still(place, change) {
  const card = place.closest('#card .page > .inside')
  const lists = place.closest('main')
  if (card) steady(card, card, change)
  else if (lists) steady(document.documentElement, lists, change)
  else change()
}

/**
 * The same for all of the page. Where what may be shown changes all of it goes: `main` keeps its height, and with it his
 * place, until what waits and the tasks, whose names stand in it, are read. The browser would hold on to what is left.
 * @param {HTMLElement} main @param {Parts} parts @param {() => void} change
 */
export function steadies(main, { tasks, waits }, change) {
  const root = document.documentElement
  if (tasks === undefined && waits === undefined) {
    main.style.minHeight = `${main.offsetHeight}px`
    root.style.overflowAnchor = 'none'
  }
  if (!main.style.minHeight) return steady(root, main, change)
  makes(root, change)
  if (tasks === undefined || waits === undefined) return
  main.style.minHeight = ''
  // Laid out before the browser holds on to something again.
  void root.scrollTop
  root.style.overflowAnchor = ''
}
