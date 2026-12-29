// The keys that show what the space holds without moving it: V names the planets while it is held, Z shows the whole
// system and, pressed again, the system around it, Tab and Shift+Tab go round the planets that wait on the owner, P and
// Shift+P round all of them, N and Shift+N round the stars in sight and once to the belt of notes. Enter opens what they
// came to, and C lights what a planet waits for.

import { el } from '../dom.js'
import { looks } from '../fresh.js'
import { hasKeys } from './hands.js'

/** @import { crystals } from './crystals.js' */
/** @import { said } from './said.js' */

/**
 * @typedef {object} Calls what the space does for a key
 * @property {(shown: boolean) => void} cards shows or hides the card beside each planet
 * @property {() => boolean} whole the whole system in sight; whether it was in sight already
 * @property {() => void} out one system out, from a task's own to the company's; nothing in the company's
 * @property {(task: string) => void} go comes near a planet and marks it
 * @property {() => string | undefined} marked the task whose planet is marked, until the whole system is in sight again
 * @property {(task: string) => void} open opens a planet's card
 * @property {() => string[]} all the tasks with a planet, in the order of their orbits
 * @property {() => string[]} asking those that wait on the owner, in the same order
 * @property {() => string | undefined} focused the task whose name has the focus
 * @property {(task: string) => void} chain lights the chain of a planet, or lets go of what is lit
 * @property {() => { stars: ReturnType<typeof said>, belt: ReturnType<typeof crystals> }} shining what shines behind the planets
 */

/**
 * Lets the keys steer `sky` through `calls` until `signal` ends.
 * @param {HTMLElement} sky
 * @param {Calls} calls
 * @param {AbortSignal} signal
 */
export function keys(sky, calls, signal) {
  /** The task that Tab or P came to last. */
  let at = /** @type {string | undefined} */ (undefined)
  let shown = false

  /** @param {boolean} on */
  const cards = (on) => {
    if (shown === on) return
    shown = on
    calls.cards(on)
  }

  // It stands there before its words do: many readers say nothing of one that appears together with them.
  const heard = el('p', 'space-heard')
  heard.setAttribute('role', 'status')
  sky.append(heard)

  /** Lets go of the star or the belt; whether the keys or a press had come to one. */
  const letGo = () => {
    const { stars, belt } = calls.shining()
    if (stars.open === undefined && !belt.chosen) return false
    stars.choose()
    belt.choose(false)
    heard.textContent = ''
    return true
  }

  /** The next or the last of these tasks, round and round; whether there is any. @param {string[]} tasks @param {1 | -1} by */
  const round = (tasks, by) => {
    if (!tasks.length) return false
    const now = at === undefined ? -1 : tasks.indexOf(at)
    const next = now === -1 ? (by === 1 ? 0 : tasks.length - 1) : (now + by + tasks.length) % tasks.length
    at = tasks[next]
    letGo()
    calls.go(at)
    return true
  }

  /** The next star or the last one, and past the end the belt. @param {1 | -1} by */
  const shine = (by) => {
    const { stars, belt } = calls.shining()
    const was = belt.chosen
    let star = stars.next(stars.open, by)
    if (star === undefined && !was) {
      letGo()
      if (belt.choose(true)) {
        heard.textContent = 'The notes. Enter opens them.'
        return
      }
      star = stars.next(undefined, by)
    }
    if (star === undefined) return
    belt.choose(false)
    heard.textContent = stars.choose(star)
  }

  /** Opens what the keys came to; whether there is something to open. */
  const opens = () => {
    const { stars, belt } = calls.shining()
    if (belt.chosen) {
      belt.open()
      return true
    }
    const marked = calls.marked()
    if (stars.open !== undefined || marked === undefined) return false
    calls.open(marked)
    return true
  }

  /** Lights the chain of the planet that he is at; whether he is at one. */
  const chain = () => {
    const { stars, belt } = calls.shining()
    const task = calls.focused() ?? (stars.open !== undefined || belt.chosen ? undefined : calls.marked())
    if (task === undefined) return false
    calls.chain(task)
    return true
  }

  /**
   * What each key does, by its name or its place on the keyboard; whether it did anything, else the page has the press.
   * @type {Record<string, ((event: KeyboardEvent, by: 1 | -1) => boolean) | undefined>}
   */
  const plays = {
    KeyV: ({ repeat }) => {
      if (!repeat) cards(true)
      return true
    },
    KeyZ: ({ repeat }) => {
      if (!repeat && calls.whole()) calls.out()
      return true
    },
    // With nothing that waits, Tab leads on through the page.
    Tab: (_, by) => round(calls.asking(), by),
    KeyP: (_, by) => {
      round(calls.all(), by)
      return true
    },
    KeyN: (_, by) => {
      shine(by)
      return true
    },
    KeyC: ({ repeat }) => !repeat && chain(),
    Enter: ({ target }) => !(target instanceof Element && target.closest('button, a')) && opens(),
  }

  document.addEventListener(
    'keydown',
    (event) => {
      // While Cmd is down, a Mac tells of no key that is let go.
      if (event.key === 'Meta') cards(false)
      if (!hasKeys(event, sky)) return
      const play = plays[event.key] ?? plays[event.code]
      if (play?.(event, event.shiftKey ? -1 : 1)) event.preventDefault()
    },
    { signal },
  )
  // V let go anywhere hides the cards, as does a window that loses the keys while it is held. Held on, it only repeats.
  addEventListener('keyup', ({ code }) => { if (code === 'KeyV') cards(false) }, { signal })
  addEventListener('blur', () => cards(false), { signal })
  looks(() => shown)

  return {
    /** Goes to the next one that waits, as Tab does; whether there is any. */
    next: () => round(calls.asking(), 1),
    letGo,
  }
}
