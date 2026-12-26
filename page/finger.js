// Whether he is pressing: nothing is drawn anew under his finger, since Safari sends no click where that happens.

/** The click comes after the finger has left, on a phone some time after; a press that slid away or scrolled has none. */
const CLICK_MS = 50

/** What ends a press. A menu, another window or another tab takes the finger, and its `pointerup` with it. */
const ENDS = ['pointerup', 'pointercancel', 'contextmenu', 'blur']

/** Ends once the press is over; none while nothing is pressed. @type {PromiseWithResolvers<void> | undefined} */
let press
/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer

/** The end of the press that lasts now. */
export const lifted = () => press?.promise

/** Hears each press from now on. */
export function finger() {
  const over = () => {
    clearTimeout(timer)
    press?.resolve()
    press = undefined
  }
  const end = () => {
    clearTimeout(timer)
    timer = setTimeout(over, CLICK_MS)
  }
  addEventListener('pointerdown', () => {
    clearTimeout(timer)
    press ??= Promise.withResolvers()
  }, { capture: true, passive: true })
  // The window's own `blur` alone: a field that loses the focus ends no press.
  for (const type of ENDS) addEventListener(type, ({ target }) => (type !== 'blur' || target === window) && end(), { capture: true, passive: true })
  document.addEventListener('visibilitychange', end)
  // Not captured: whatever the click does is done by then.
  addEventListener('click', over)
}

/** The middle of two points. */
export function middleOf(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
