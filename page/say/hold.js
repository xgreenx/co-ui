// A button that acts after it was held for a second, so that a press by mistake does nothing.

/** What ends the hold before its time. The window's own `blur` comes as the page goes behind another. */
const ENDS = ['pointerup', 'pointercancel', 'pointerleave', 'keyup', 'blur']

/**
 * @param {HTMLElement} it
 * @param {HTMLElement} told where it says what to do after a short press
 * @param {() => void} does
 */
export function hold(it, told, does) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let held
  /** @param {boolean} [short] */
  const end = (short = true) => {
    if (held === undefined) return
    clearTimeout(held)
    held = undefined
    it.classList.remove('held')
    told.textContent = short ? 'Hold for one second' : ''
  }
  /** @param {Event} event */
  const begin = (event) => {
    // A script's press is none, and a key that repeats was pressed before.
    if (!event.isTrusted || held !== undefined) return
    told.textContent = ''
    it.classList.add('held')
    held = setTimeout(() => {
      end(false)
      if (!it.hidden) does()
    }, 1000)
  }
  it.addEventListener('pointerdown', (event) => {
    if (event.button) return
    // A finger's events stay with what it touched first, so one that slides off would never leave.
    it.releasePointerCapture(event.pointerId)
    begin(event)
  })
  it.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) begin(event)
  })
  for (const name of ENDS) it.addEventListener(name, () => end())
  addEventListener('blur', () => end())
  document.addEventListener('visibilitychange', () => end())
  // The menu of a long press would take the finger.
  it.addEventListener('contextmenu', (event) => event.preventDefault())
}
