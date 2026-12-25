// Loads the page anew once the server has other files, at a moment that disturbs nothing, and finds the place again.

/** So long after the last touch nothing is being done. */
const QUIET_MS = 20_000
/** How long the lists have to come before the place is given up. */
const COMES_MS = 10_000
const PLACE = 'place'

/** Whether something is being written, or stands written and not sent. */
const writes = () =>
  !!document.activeElement?.matches('input, textarea, select') || [...document.querySelectorAll('textarea')].some((field) => field.value)

/**
 * @param {() => boolean | Promise<boolean>} busy whether anything goes on that a load would end
 * @returns {() => void} hears that the server has other files
 */
export function fresh(busy) {
  let old = false, held = false, touched = -Infinity
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer
  /** @param {Event} event */
  const touch = ({ type }) => {
    touched = performance.now()
    if (type === 'pointerdown') held = true
    else if (type === 'pointerup' || type === 'pointercancel') held = false
  }
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'pointermove', 'keydown', 'wheel', 'scroll'])
    addEventListener(type, touch, { capture: true, passive: true })
  // Nobody looks at a tab behind another one, or has touched it yet as it comes back.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    touched = -Infinity
    held = false
  })
  const quiet = () =>
    !held && performance.now() - touched >= QUIET_MS && !writes() && !document.querySelector('dialog[open], :popover-open') && getSelection()?.isCollapsed !== false
  async function look() {
    if (!quiet() || (await busy()) || !quiet()) {
      timer = setTimeout(look, QUIET_MS)
      return
    }
    sessionStorage.setItem(PLACE, JSON.stringify({ hash: location.hash, y: scrollY }))
    // Safari goes to its own place once all is loaded, after `back` went to this one.
    history.scrollRestoration = 'manual'
    location.reload()
  }
  return () => {
    if (old) return
    old = true
    clearTimeout(timer)
    void look()
  }
}

/** Goes back to where the page stood before it loaded itself anew, once its lists are long enough. */
export function back() {
  const kept = sessionStorage.getItem(PLACE)
  if (!kept) return
  sessionStorage.removeItem(PLACE)
  addEventListener('load', () => setTimeout(() => { history.scrollRestoration = 'auto' }), { once: true })
  /** @type {{ hash: string, y: number }} */
  const { hash, y } = JSON.parse(kept)
  if (!y || hash !== location.hash) return
  const over = new AbortController()
  const { signal } = over
  const grown = new ResizeObserver(() => {
    if (document.documentElement.scrollHeight - innerHeight < y) return
    scrollTo(0, y)
    over.abort()
  })
  const timer = setTimeout(() => over.abort(), COMES_MS)
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    grown.disconnect()
  })
  for (const type of ['pointerdown', 'keydown', 'wheel']) addEventListener(type, () => over.abort(), { signal, passive: true })
  grown.observe(document.body)
}
