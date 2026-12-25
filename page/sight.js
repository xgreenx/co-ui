// What one sees of the page: `--high` from `--from` on. In Safari a phone's keyboard covers the window's end and changes
// neither its size nor `dvh`, and Android's does the same.

const sight = window.visualViewport
let high = 0
/** @type {Set<() => void>} */
const told = new Set()

function fit() {
  if (!sight) return
  // Drawn larger by two fingers, the page keeps its place and shows less of itself: the room stays the same.
  const now = sight.height * sight.scale
  const { style } = document.documentElement
  if (sight.scale < 1.01) style.setProperty('--from', `${sight.offsetTop}px`)
  if (Math.abs(now - high) < 1) return
  high = now
  style.setProperty('--high', `${high}px`)
  for (const one of told) one()
}
for (const change of ['resize', 'scroll']) sight?.addEventListener(change, fit)
fit()

/** Runs `then` each time one sees more or less of the page; a drag does neither. @param {() => void} then */
export const seesOther = (then) => void told.add(then)
