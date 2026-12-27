// The step of a small window that stands over the page, so that "back" closes the window and nothing else.

/** Closes the window that stands. @type {(() => void) | undefined} */
let shut
/** Where the page was as it opened. */
let at = ''
/** Whether its step is on the way out. A page loaded anew at one has no window for it. */
let leaving = !!history.state?.window
/** What waits until no such step stands. @type {(() => void)[]} */
const late = []
if (leaving) history.back()

/** The browser moves the page again as a step leads back. As the window's own step goes it moves nothing, which it asks after all that hears of the step. */
const places = () => void setTimeout(() => {
  if (!shut && !leaving) history.scrollRestoration = 'auto'
})

const step = () => {
  at = location.href
  // He stays where he is as the window closes: else the browser goes to the view that the address names, or to where he was
  // as it opened.
  history.scrollRestoration = 'manual'
  // One that opens out of another takes over its step.
  if (!history.state?.window) history.pushState({ ...history.state, window: true }, '')
}

/** A window opened. @param {() => void} close */
export function opened(close) {
  shut = close
  if (!leaving) step()
}

/** The window closed by another way than "back". @param {() => void} close */
export function closed(close) {
  if (shut !== close) return
  shut = undefined
  if (leaving) return
  // A press beside the window may have led on already.
  if (!history.state?.window) return free()
  leaving = true
  history.back()
}

/** Undefined where no window's step stands; else it is done once that is gone. A step of the page waits for it. @returns {Promise<void> | undefined} */
export const gone = () => (shut || leaving ? new Promise((done) => void late.push(done)) : undefined)

function free() {
  for (const done of late.splice(0)) done()
}

/** Hears of each step first. @param {{ window?: boolean } | null} state @returns {boolean} whether it was a window's, and nothing else changes */
export function turned(state) {
  if (leaving) {
    leaving = false
    places()
    if (shut) step()
    else free()
    return true
  }
  const close = shut
  if (close && !state?.window) {
    shut = undefined
    places()
    close()
    free()
    return location.href === at
  }
  // "Forward" leads to a step whose window is gone.
  if (!close && state?.window) {
    history.back()
    return true
  }
  return false
}
