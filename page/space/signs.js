// The emblem of each member's role at its member: small from far, larger and over it close by. It glides with its member and
// gives way to the signs and the words.

import { el } from '../dom.js'
import { within } from '../map/camera.js'
import { sigil } from '../sigils.js'
import { MEMBER } from './look.js'

/** @import { Spot } from './members.js' */
/** @import { Box } from './titles.js' */
/** @import { view } from './view.js' */

/** The side of an emblem from far and close by, and from it to its member, px. */
const SIZE = { far: 12, close: 16 }
const NEXT = 2
/** The highest creature's upper part, in half lengths of a member. */
const TALL = 1.4
/** Up to the first half length, px, its member is too small to see and the emblem is in its place; from the second on it is
 * over it, at its full size. */
const RISES = [1.5, 8]

/** @param {HTMLElement} layer */
export function signs(layer) {
  /** @type {Map<string, { element: HTMLElement, sign: string, rank: number }>} */
  const all = new Map()

  /**
   * Puts them where their members are in this picture; one that would lie on a box of `written` is not seen.
   * @param {{ name: string, at: Spot, sign?: string, rests: boolean, close: number }[]} fliers
   * @param {ReturnType<typeof view>} V
   * @param {Box[]} written where signs and words stand
   */
  return (fliers, V, written) => {
    const seen = fliers.flatMap(({ name, at, sign, rests, close }) => {
      const { x, y, deep, unit } = V.seen(at)
      const out = x < -SIZE.close || x > V.size.w + SIZE.close || y < -SIZE.close || y > V.size.h + 2 * SIZE.close
      if (sign === undefined || deep < V.eye.near || out) return []
      return [{ name, sign, rests, close, x, y, deep, px: MEMBER * unit }]
    })
    const shown = new Set()
    for (const [rank, { name, sign, rests, close, x, y, px }] of seen.sort((a, b) => a.deep - b.deep).entries()) {
      let one = all.get(name)
      if (one?.sign !== sign) {
        const drawn = sigil(sign, SIZE.close)
        if (!drawn) continue
        one?.element.remove()
        one = { element: el('span', 'space-sign', drawn), sign, rank: -1 }
        layer.append(one.element)
        all.set(name, one)
      }
      shown.add(name)
      const rises = within((px - RISES[0]) / (RISES[1] - RISES[0]), 0, 1)
      const half = (SIZE.far + (SIZE.close - SIZE.far) * rises) / 2
      const middle = y - rises * (px * TALL + NEXT + half)
      // Not rounded: a step of its own beside its member's would show.
      one.element.style.transform = `translate(${x - half}px, ${middle - half}px) scale(${(2 * half) / SIZE.close})`
      const lies = written.some((box) => x + half > box.x && x - half < box.right && middle + half > box.y && middle - half < box.bottom)
      one.element.classList.toggle('space-unseen', lies)
      one.element.classList.toggle('space-rests', rests)
      one.element.classList.toggle('space-asking', close > 0)
      if (one.rank === rank) continue
      one.rank = rank
      one.element.style.zIndex = `${-1 - rank}`
    }
    for (const [name, { element }] of all) {
      if (shown.has(name)) continue
      element.remove()
      all.delete(name)
    }
  }
}
