// A press counts for what stood under the pointer when the hand decided on it. Where another button has come there since,
// by itself, the click ends here, before the page hears of it. One that sends nothing has `data-opens` and takes each.

import { el } from './dom.js'

/** How far the pointer goes before it was moved on purpose: a hand about to click trembles, px. */
const AWAY = 8

/** How long a press or a key of his may still change what stands under the pointer, ms. */
const OWN_MS = 200

/** How long after a turn of the wheel, or after the last step that followed it, a scroll is his, ms. */
const ROLLS_MS = 100

/** How long the page says why nothing went out, ms. */
const SAYS_MS = 8_000

const WHY = 'Nothing was sent: another button came here by itself. Read it, move the pointer, then press again.'

/**
 * What a press here would do: the question it answers, with the mark of what he read, the place and the button's name, or
 * its words where it has none.
 * Empty where nothing is sent.
 * @param {EventTarget | null} at
 */
function meaning(at) {
  const button = at instanceof Element && /** @type {HTMLElement | null} */ (at.closest('.button'))
  if (!button || 'opens' in button.dataset || button.hasAttribute('popovertarget') || button instanceof HTMLAnchorElement) return ''
  const question = /** @type {HTMLElement | null} */ (button.closest('[data-mark]'))
  const { key, item, mark } = question?.dataset ?? {}
  return JSON.stringify([key, item, mark, button.closest('[id]')?.id, button.ariaLabel || (button.querySelector('b') ?? button).textContent])
}

/** The mark of the question that a press answers; none where it answers none. @param {string} what @returns {string | null} */
const asks = (what) => (what ? JSON.parse(what)[2] : null)

/** Hears each press from now on. */
export function meant() {
  /** Where the pointer rests, and what a press there meant when he brought it there. @type {{ x: number, y: number, what: string } | undefined} */
  let rest
  /** Runs while a scroll is his. @type {ReturnType<typeof setTimeout> | undefined} */
  let rolls
  /** What the press that lasts now is for; undefined where something else had come under the pointer. @type {string | undefined} */
  let down = ''
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let own
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let says
  const why = el('p', 'unsent')
  why.setAttribute('role', 'status')
  // Over the windows too.
  why.popover = 'manual'
  document.body.append(why)

  /** @param {number} x @param {number} y */
  const under = (x, y) => meaning(document.elementFromPoint(x, y))

  /** The pointer is here now. @param {PointerEvent} event */
  function comes({ clientX: x, clientY: y, target }) {
    if (rest?.x === x && rest.y === y) return
    const what = meaning(target)
    // Close by, another meaning is his only where the old one still stands beside it.
    if (!rest || what === rest.what || Math.hypot(x - rest.x, y - rest.y) >= AWAY || under(rest.x, rest.y) === rest.what) rest = { x, y, what }
  }

  /** He did something that may bring another button there: that one is his, but for a question that did not stand there. */
  function did() {
    clearTimeout(own)
    own = setTimeout(() => {
      if (!rest) return
      const what = under(rest.x, rest.y)
      // The same button may come back there, as after a refusal.
      if (!what) return
      const stands = asks(what)
      if (!stands || stands === asks(rest.what)) rest = { ...rest, what }
    }, OWN_MS)
  }

  /** His wheel moves what stands under the pointer. */
  function roll() {
    clearTimeout(rolls)
    rolls = setTimeout(() => {
      rolls = undefined
    }, ROLLS_MS)
  }

  /** @param {boolean} on */
  function tell(on) {
    clearTimeout(says)
    why.textContent = on ? WHY : ''
    why.togglePopover(on)
    if (on) says = setTimeout(() => tell(false), SAYS_MS)
  }

  /** @type {AddEventListenerOptions} */
  const first = { capture: true, passive: true }
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch') comes(event)
  }, first)
  addEventListener('pointerdown', (event) => {
    const what = meaning(event.target)
    // A finger rests nowhere before it presses.
    if (event.pointerType === 'touch') {
      rest = undefined
      down = what
      return
    }
    // A page that loads anew under a pointer at rest has not been pointed at yet.
    if (rest) comes(event)
    down = what && rest?.what !== what ? undefined : what
  }, first)
  addEventListener('click', (event) => {
    // A key goes to the button that has the focus.
    if (!event.detail) return
    const what = meaning(event.target)
    if (what && what !== down) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return tell(true)
    }
    if (what) tell(false)
    did()
  }, { capture: true })
  addEventListener('wheel', ({ clientX: x, clientY: y }) => {
    rest ??= { x, y, what: '' }
    roll()
  }, first)
  // Each step is looked at as it comes: what the page draws by itself afterwards is not his.
  addEventListener('scroll', () => {
    if (!rolls || !rest) return
    rest = { ...rest, what: under(rest.x, rest.y) }
    roll()
  }, first)
  // What he types changes nothing under the pointer.
  addEventListener('keydown', ({ target }) => {
    if (!(target instanceof Element && target.matches('input, textarea, select'))) did()
  }, first)
}
