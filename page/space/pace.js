// When the next picture of the space is drawn, and with how many dots: often while something moves, seldom at rest, and
// none where nobody looks.

import { within } from '../map/camera.js'

/** @import { view } from './view.js' */

/** Seconds for a whole round, on every ring. */
export const LAP = 600
/** Pictures a second: at rest from `rest` to `close`, and `close` with a planet close by; `touched` to `most` just after a touch or while a member flies; `away` once he has been away for a while. */
const PICTURES = { rest: 12, close: 20, touched: 30, away: 5, most: 60 }
const TOUCHED_MS = 10_000
const AWAY_MS = 180_000
const GONE_MS = 1_200_000
/** Behind another window it goes on this long. */
const BEHIND_MS = 5000
const SLOW_PICTURE_MS = 20

/**
 * @param {ReturnType<typeof view>} V @param {MediaQueryList} still @param {number} sharp dots a point, each way
 * @param {{ draw: (now: number) => void, resize: () => void }} space resize takes the `dots()`
 * @param {AbortSignal} signal
 */
export function pace(V, still, sharp, { draw, resize }, signal) {
  let frame = 0
  let timer = 0
  let last = 0
  let clock = 0
  /** How far all of it has turned. */
  let turned = 0
  let calm = 1
  let touched = performance.now()
  let front = true
  let behind = 0
  let blunt = false
  /** @type {number[]} */
  let took = []

  /** Whether another view hides the space. */
  let hides = false

  /** Whether anybody can see the space. */
  const seen = () => !hides && !document.hidden
  const travels = () => !still.matches && seen() && (front || !!behind)

  /** He has done something. */
  function moved() {
    touched = performance.now()
    ask()
  }
  /** An unseen space and a closed one get no pictures: what was on its way for them may still ask. */
  function ask() {
    clearTimeout(timer)
    timer = 0
    if (V.size.w && seen() && !signal.aborted) frame ||= requestAnimationFrame(draw)
  }

  /** A picture begins: how long after the one before, how many seconds of it count, and for how long he has done nothing. @param {number} now */
  function begins(now) {
    frame = 0
    const gap = now - last
    last = now
    const dt = within(gap / 1000, 0, 0.1)
    const alone = now - touched
    if (travels()) {
      const away = alone > AWAY_MS
      calm += ((away ? 0.25 : 1) - calm) * Math.min(1, dt * (away ? 0.3 : 4))
      clock += dt * calm
      turned += ((dt * calm) / LAP) * 2 * Math.PI
    }
    return { gap, dt, alone }
  }

  /** A picture ended: when the next comes. @param {ReturnType<typeof begins>} picture @param {{ lively: boolean, flies: boolean, close: () => boolean }} shows whether something moves, whether a member flies, and whether a planet is close by */
  function ends({ gap, alone }, { lively, flies, close }) {
    if (lively) {
      watch(gap)
      return ask()
    }
    if (blunt) resize()
    if (!travels() || alone > GONE_MS) return
    const quick = alone < TOUCHED_MS || flies
    const least = flies ? PICTURES.most : quick ? PICTURES.touched : close() ? PICTURES.close : PICTURES.rest
    const pictures = calm > 0.4 || alone < TOUCHED_MS ? least : PICTURES.away
    timer = window.setTimeout(ask, Math.max(0, 1000 / pictures - 10))
  }

  /** Where pictures come late, the next still moment draws with fewer dots. @param {number} gap */
  function watch(gap) {
    if (gap > 1000 || took.push(gap) < 30) return
    const middle = took.sort((a, b) => a - b)[15]
    took = []
    if (middle > SLOW_PICTURE_MS && sharp > 1) {
      sharp = Math.max(1, sharp - 0.25)
      blunt = true
    }
  }

  /** The picture on its way does not come. */
  function rest() {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    frame = timer = 0
  }

  /** The space travels while its window is in front, and a little longer. */
  function wake() {
    const before = front
    front = document.hasFocus() && !document.hidden
    clearTimeout(behind)
    behind = 0
    if (before && !front && !document.hidden) behind = window.setTimeout(() => { behind = 0 }, BEHIND_MS)
    last = performance.now()
    ask()
  }
  addEventListener('focus', wake, { signal })
  addEventListener('blur', wake, { signal })
  document.addEventListener('visibilitychange', wake, { signal })
  still.addEventListener('change', ask, { signal })
  wake()

  return {
    travels,
    moved,
    ask,
    begins,
    ends,
    seen,
    /** Another view hides the space: no picture comes until it shows again. */
    hide() {
      hides = true
      rest()
    },
    /** The space shows, and the next picture counts from now on. @returns {boolean} whether another view hid it */
    show() {
      const hid = hides
      hides = false
      last = performance.now()
      return hid
    },
    /** Draws at once, in place of the picture on its way. */
    now() {
      cancelAnimationFrame(frame)
      draw(last)
    },
    /** Whether he may still look. */
    looks: () => performance.now() - touched < GONE_MS,
    /** Seconds that the space has travelled. */
    get clock() {
      return clock
    },
    /** How fast all goes: less once he is away. */
    get calm() {
      return calm
    },
    get turned() {
      return turned
    },
    /** How many dots a point has, each way, which the drawing takes now. */
    dots() {
      blunt = false
      return sharp
    },
    stop() {
      rest()
      clearTimeout(behind)
    },
  }
}
