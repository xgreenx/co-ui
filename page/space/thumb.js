// What a thumb has in place of the keys: an eye that shows the cards while it is held, and a press for the whole system.

import { el } from '../dom.js'
import { svg } from '../svg.js'

/** An eye let go sooner than this showed the names too short to read one, ms. */
const SHORT_MS = 500
/** How long the page says what to do then, ms. */
const SAYS_MS = 2_000

/** @param {string} label @param {string} path */
function button(label, path) {
  const one = el('button', 'button icon', svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: path })))
  one.type = 'button'
  one.ariaLabel = label
  return one
}

/** @param {{ cards: (shown: boolean) => void, whole: () => void }} calls */
export function thumb({ cards, whole }) {
  const eye = button('Names, while held', 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0M12 9a3 3 0 1 0 .1 0')
  const out = el('b', '')
  eye.append(out)
  const told = el('p', '')
  told.role = 'status'
  /** When the finger came down on the eye. @type {number | undefined} */
  let since
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let ends
  const all = button('The whole', 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5')
  eye.addEventListener('pointerdown', ({ pointerId }) => {
    eye.setPointerCapture(pointerId)
    clearTimeout(ends)
    told.textContent = ''
    since = performance.now()
    cards(true)
  })
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) eye.addEventListener(end, () => {
    cards(false)
    out.textContent = ''
    if (since !== undefined && performance.now() - since < SHORT_MS) {
      told.textContent = 'Hold to see the names'
      ends = setTimeout(() => { told.textContent = '' }, SAYS_MS)
    }
    since = undefined
  })
  // A long press opens no menu of the browser.
  eye.addEventListener('contextmenu', (event) => event.preventDefault())
  all.addEventListener('click', whole)
  return {
    element: el('div', 'space-thumb', eye, all, told),
    /** How many names found no room while the eye is held. @param {number} many */
    left(many) {
      const said = many ? `+${many}` : ''
      if (out.textContent !== said) out.textContent = said
    },
  }
}
