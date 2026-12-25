// Loads the page anew once the server has other files, at a moment that disturbs nothing, and finds the place again.

/** So long after the last touch nothing is being done. */
const QUIET_MS = 20_000
/** How long the lists have to come. */
const COMES_MS = 10_000
const PLACE = 'place'

/** Whether something is being written. */
const writes = () => !!document.activeElement?.matches('input, textarea, select')

/** Each says whether it holds something now that a load would take from him. @type {(() => boolean)[]} */
const keepers = []
/** @param {() => boolean} keeper */
export const keeps = (keeper) => void keepers.push(keeper)

/** @returns {() => void} hears that the server has other files */
export function fresh() {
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
    !held && performance.now() - touched >= QUIET_MS && !writes() && !document.querySelector('dialog[open], :popover-open') && getSelection()?.isCollapsed !== false && !keepers.some((keeps) => keeps())
  function look() {
    if (!quiet()) {
      timer = setTimeout(look, QUIET_MS)
      return
    }
    sessionStorage.setItem(PLACE, JSON.stringify({ hash: location.hash, y: scrollY }))
    location.reload()
  }
  return () => {
    if (old) return
    old = true
    clearTimeout(timer)
    look()
  }
}

/** Goes back to where the page stood before it loaded itself anew, once its lists are long enough, and holds it there while
 * they come, until he does something: a list may bring what the address names into sight. */
export function back() {
  const kept = sessionStorage.getItem(PLACE)
  if (!kept) return
  sessionStorage.removeItem(PLACE)
  /** @type {{ hash: string, y: number }} */
  const { hash, y } = JSON.parse(kept)
  if (hash !== location.hash) return
  const over = new AbortController()
  const { signal } = over
  const go = () => {
    if (document.documentElement.scrollHeight - innerHeight >= y) scrollTo(0, y)
  }
  const grown = new ResizeObserver(go)
  // Safari may still hold the page to the height it had a moment ago, and says where it stands instead.
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - y) >= 1) go()
  }, { signal, passive: true })
  const timer = setTimeout(() => over.abort(), COMES_MS)
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    grown.disconnect()
  })
  for (const type of ['pointerdown', 'keydown', 'wheel', 'hashchange']) addEventListener(type, () => over.abort(), { signal, passive: true })
  grown.observe(document.body)
}
