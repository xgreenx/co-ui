// What lies under his hand, or else what he reads, stays where it stands as something above it leaves or grows. The browser's
// own hold is off (`look.css`): it knows of no hand, and Safari before 27 has none.

/** @import { Parts } from './answers.js' */

/** A scroll rests once the last one is so old. */
const RESTS_MS = 150
let scrolled = -Infinity
// The chat keeps its own place, and the rest of the page goes on while he scrolls there. The switch of the views is brought
// into sight by the page itself. A test takes the names of the views where there is no window.
if (typeof window !== 'undefined') addEventListener('scroll', ({ target }) => {
  if (!(target instanceof Element && target.closest('.log, .switch'))) scrolled = performance.now()
}, { capture: true, passive: true })

/** Where his pointer rests, or his finger was last. @type {{ x: number, y: number } | undefined} */
let hand
if (typeof window !== 'undefined') {
  for (const heard of /** @type {const} */ (['pointermove', 'pointerdown']))
    addEventListener(heard, ({ clientX: x, clientY: y }) => { hand = { x, y } }, { capture: true, passive: true })
  // A finger that scrolls leaves what it was on, and so does a pointer that leaves the window.
  addEventListener('pointercancel', () => { hand = undefined }, true)
  document.documentElement.addEventListener('pointerleave', ({ pointerType }) => { if (pointerType !== 'touch') hand = undefined })
}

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
    // Of two side by side, one may stick there while the edge cuts the other.
    at = seen.find((child) => child.getBoundingClientRect().top < edge)
  }
  return all
}

/** What lies under his hand and scrolls with `box`, the innermost first. @param {Element} box @param {Element} within */
function under(box, within) {
  const edge = box === document.documentElement ? 0 : box.getBoundingClientRect().top
  /** @type {Element[]} */
  const all = []
  for (let at = hand && document.elementFromPoint(hand.x, hand.y); at !== within; at = at.parentElement) {
    if (!at || !within.contains(at)) return []
    const { overflowY, position } = getComputedStyle(at)
    if (position === 'fixed' || (/auto|scroll/.test(overflowY) && at.scrollHeight > at.clientHeight)) return []
    // One that begins above the edge says nothing of what is in sight.
    if (at.getBoundingClientRect().top >= edge) all.push(at)
  }
  return all
}

/** How far `one` stands below the upper edge of `box`, in the pixels that the box scrolls by: a page that opens is drawn smaller until it stands. @param {Element} box @param {Element} one */
export function below(box, one) {
  const { top } = one.getBoundingClientRect()
  if (box === document.documentElement) return top
  const shown = box.getBoundingClientRect()
  // Not `offsetHeight`: it is rounded, which is many pixels for a line that stands far away.
  return ((top - shown.top) * Number.parseFloat(getComputedStyle(box).height)) / (shown.height || 1)
}

/** Makes the `change`; the first of `ones` that still stands, or was drawn anew with the same words, then stands where it stood. @param {Element} box what scrolls @param {Element[]} ones @param {() => void} change */
export function hold(box, ones, change) {
  const were = ones.map((one) => {
    const around = []
    for (let at = one.parentElement; at && box.contains(at); at = at.parentElement) around.push(at)
    const sticks = [one, ...around].some((at) => at !== box && getComputedStyle(at).position === 'sticky')
    return { one, around, sticks, top: below(box, one), words: one.textContent }
  })
  makes(box, change)
  for (const { one, around, sticks, top, words } of were) {
    const left = around.find((at) => at.isConnected)
    const same = one.isConnected ? [one] : words && left ? [...left.getElementsByTagName(one.localName)].filter((other) => other.textContent === words) : []
    const [stands, second] = same.filter(drawn)
    // Of two with the same words nobody knows which it was.
    if (!stands || second) continue
    const by = below(box, stands) - top
    // One that sticks to an edge stands there, whatever moves behind it.
    if (sticks && Math.abs(by) < 1) continue
    if (Math.abs(by) < 1) return
    box.scrollTop += by
    return
  }
}

/** Makes the `change`, and leaves where it stands what lies under his hand in `box`, else the line at its upper edge. @param {Element} box what scrolls @param {Element} within what holds the lines @param {() => void} change */
export function steady(box, within, change) {
  if (held.has(box)) change()
  else hold(box, [...under(box, within), ...(box.scrollTop < 1 ? [] : lines(box, within))], change)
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
 * place, until what waits and the tasks, whose names stand in it, are read.
 * @param {HTMLElement} main @param {Parts} parts @param {() => void} change
 */
export function steadies(main, { tasks, waits }, change) {
  const root = document.documentElement
  if (tasks === undefined && waits === undefined) main.style.minHeight = `${main.offsetHeight}px`
  if (!main.style.minHeight) return steady(root, main, change)
  makes(root, change)
  if (tasks !== undefined && waits !== undefined) main.style.minHeight = ''
}
