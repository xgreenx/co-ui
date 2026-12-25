// Where he is in the space: at a planet, with the whole in sight, and with which planet he travels.

import { SUN } from './seats.js'

/** @import { bodies, Body } from './bodies.js' */
/** @import { cards } from './cards.js' */
/** @import { Thing } from './hands.js' */
/** @import { view } from './view.js' */

/** A planet that a key leads to stands so much further off than one he flies to: its neighbours stay in sight. */
const BY_KEY = 4
/** From this one he travels with it: more than any planet has with the whole in sight. */
const COMPANY = 60
export const STEP_OUT = 34
/** So close to the place from where the whole is seen, he is there. */
const NEARLY = 90

/**
 * @param {ReturnType<typeof view>} V @param {MediaQueryList} still @param {ReturnType<typeof bodies>} planets @param {ReturnType<typeof cards>} deck
 * @param {{ large: number, moved: () => void, returned?: () => void }} space large: from this radius on the screen a planet
 *   is close, px; returned hears that the whole is in sight again
 */
export function flight(V, still, planets, deck, { large, moved, returned }) {
  /** The whole as he last flew to it: new tasks measure another one, and leave the view where it is. */
  let flown = deck.whole()
  /** The task that the keys came to: its planet has its card. @type {string | undefined} */
  let came
  /** @type {Body | undefined} */
  let company

  /** @param {Thing} thing */
  const close = ({ radius }) =>
    V.from(radius, radius === SUN ? V.size.h * 0.2 : Math.min(V.size.h * 0.29, V.wide() * 0.29, 420))
  /** @param {Thing} thing @param {number} [far] */
  function fly(thing, far = close(thing)) {
    V.fly(thing.at, { far, still: still.matches })
    moved()
  }
  function whole(quick = false) {
    deck.fresh()
    came = undefined
    flown = deck.whole()
    const { far, slant, x, z } = flown
    V.fly(null, { far, slant, x, z, still: quick || still.matches })
    moved()
    if (!quick) returned?.()
  }
  /** @param {typeof flown} place */
  const at = ({ far, slant, x, z }) => Math.abs(V.at.far / far - 1) < 0.02 && Math.abs(V.at.slant - slant) < 0.02 && Math.hypot(V.at.x - x, V.at.z - z) < NEARLY
  /** How far it stands from the middle, px. @param {Thing} one */
  const away = (one) => Math.hypot(one.x - V.middle().x, one.y - V.middle().y)

  return {
    close,
    fly,
    whole,
    at,
    /** Whether he is where the whole is seen. */
    home: () => at(flown),
    /** Whether a thing stands in the last picture with room for its words. @param {Thing} thing */
    stands({ x, y, seen }) {
      const { top, foot } = deck.edges()
      const { left, right } = V.room
      return seen && x > left + STEP_OUT && y > top + STEP_OUT && x < V.size.w - right - STEP_OUT && y < V.size.h - foot - STEP_OUT
    },
    /** The planet he is close to. */
    near: () => planets.order.find((one) => one.px > large && away(one) < one.px),
    /** Goes to a planet by the keys. @param {Body} one */
    comes(one) {
      came = one.id
      fly(one, close(one) * BY_KEY)
    },
    /** What he is close to, he travels with. */
    join() {
      company = planets.order.filter((one) => one.seen && one.px > COMPANY).sort((a, b) => away(a) - away(b))[0]
      V.follow(company?.at ?? null)
    },
    /** He travels with it no more. @param {Body} one */
    leaves(one) {
      if (company === one) company = undefined
      V.follow(company?.at ?? null)
    },
    get came() {
      return came
    },
    get company() {
      return company
    },
  }
}
