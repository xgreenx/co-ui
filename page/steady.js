// What he reads stays under his eyes where something above it leaves or grows: Safari before 27 lets it slip.

/** A scroll goes on while the last one is no older: a write would end it. */
const RUNS_MS = 150
let scrolled = -Infinity
/** Where a place was put here, whose own scroll is not his. @type {WeakMap<Element, number>} */
const put = new WeakMap()
/** @param {Event} event */
function hears({ target }) {
  const box = target instanceof Element ? target : document.documentElement
  if (!(Math.abs(box.scrollTop - (put.get(box) ?? NaN)) < 1)) scrolled = performance.now()
}
// A test takes the names of the views where there is no window.
if (typeof window !== 'undefined') addEventListener('scroll', hears, { capture: true, passive: true })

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

/** Makes the `change`; the first of `ones` that still stands then stands where it stood. @param {Element} box what scrolls @param {Element[]} ones @param {() => void} change */
export function hold(box, ones, change) {
  const tops = ones.map((one) => one.getBoundingClientRect().top)
  change()
  const at = ones.findIndex((one) => one.isConnected && drawn(one))
  const by = at < 0 ? 0 : ones[at].getBoundingClientRect().top - tops[at]
  if (Math.abs(by) < 1) return
  box.scrollTop += by
  put.set(box, box.scrollTop)
}

/** Makes the `change`, and leaves what he reads in `box` where it stands. @param {Element} box what scrolls @param {Element} within what holds the lines @param {() => void} change */
export function steady(box, within, change) {
  if (performance.now() - scrolled < RUNS_MS || box.scrollTop < 1) change()
  else hold(box, lines(box, within), change)
}
