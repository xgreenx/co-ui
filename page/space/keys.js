// The keys that show what the space holds without moving it: V names the planets while it is held, Z shows the whole
// system and, pressed again, the system around it, Tab and Shift+Tab go round the planets that wait on the owner, and
// Enter opens the one that is marked.

import { keeps } from '../fresh.js'
import { hasKeys } from './hands.js'

/**
 * @typedef {object} Calls what the space does for a key
 * @property {(shown: boolean) => void} cards shows or hides the card beside each planet
 * @property {() => boolean} whole the whole system in sight; whether it was in sight already
 * @property {() => void} out one system out, from a task's own to the company's; nothing in the company's
 * @property {(task: string) => void} go comes near a planet and marks it
 * @property {() => string | undefined} marked the task whose planet is marked, until the whole system is in sight again
 * @property {(task: string) => void} open opens a planet's card
 * @property {() => string[]} asking the tasks that wait on the owner, in the order of their orbits
 */

/**
 * Lets the keys steer `sky` through `calls` until `signal` ends.
 * @param {HTMLElement} sky
 * @param {Calls} calls
 * @param {AbortSignal} signal
 */
export function keys(sky, calls, signal) {
  /** The task Tab came to last; none before the first press or once it no longer waits. */
  let at = /** @type {string | undefined} */ (undefined)
  let shown = false

  /** @param {boolean} on */
  const cards = (on) => {
    if (shown === on) return
    shown = on
    calls.cards(on)
  }

  /** The next or the last task that waits, round and round; whether there is any. @param {1 | -1} by */
  const round = (by) => {
    const asking = calls.asking()
    if (!asking.length) return false
    const now = at === undefined ? -1 : asking.indexOf(at)
    const next = now === -1 ? (by === 1 ? 0 : asking.length - 1) : (now + by + asking.length) % asking.length
    at = asking[next]
    calls.go(at)
    return true
  }

  document.addEventListener(
    'keydown',
    (event) => {
      // While Cmd is down, a Mac tells of no key that is let go.
      if (event.key === 'Meta') cards(false)
      if (!hasKeys(event, sky)) return
      if (event.code === 'KeyV') {
        if (!event.repeat) cards(true)
      } else if (event.code === 'KeyZ') {
        if (!event.repeat && calls.whole()) calls.out()
      } else if (event.key === 'Tab') {
        // With nothing that waits, Tab leads on through the page.
        if (!round(event.shiftKey ? -1 : 1)) return
      } else if (event.key === 'Enter' && !(event.target instanceof Element && event.target.closest('button, a'))) {
        const marked = calls.marked()
        if (marked === undefined || !calls.asking().includes(marked)) return
        calls.open(marked)
      } else return
      event.preventDefault()
    },
    { signal },
  )
  // V let go anywhere hides the cards, as does a window that loses the keys while it is held. Held on, it only repeats.
  addEventListener('keyup', ({ code }) => { if (code === 'KeyV') cards(false) }, { signal })
  addEventListener('blur', () => cards(false), { signal })
  keeps(() => shown)

  return {
    /** Goes to the next one that waits, as Tab does; whether there is any. */
    next: () => round(1),
  }
}
