// What his hand does in the space: the pointer and the fingers, the keys, a phone's buttons, and the pull of a planet onto
// another orbit.

import { carry } from './carry.js'
import { STEP_OUT } from './flight.js'
import { hands } from './hands.js'
import { keys } from './keys.js'
import { pull } from './pull.js'
import { thumb } from './thumb.js'

/** @import { Orbit, Parts, Task } from '../answers.js' */
/** @import { underWay } from '../orbits.js' */
/** @import { bodies, Body } from './bodies.js' */
/** @import { cards } from './cards.js' */
/** @import { Put } from './carry.js' */
/** @import { crowd } from './crowd.js' */
/** @import { flight } from './flight.js' */
/** @import { ground } from './ground.js' */
/** @import { Thing } from './hands.js' */
/** @import { Calls } from './keys.js' */
/** @import { pace } from './pace.js' */
/** @import { view } from './view.js' */

/**
 * Whether its form could open; `said` runs once the move is written down, `left` once the form closes without that.
 * @typedef {(task: Task, to: Orbit, then: { said: () => void, left: () => void }) => Promise<boolean>} Move
 */

/**
 * @param {HTMLElement} place @param {HTMLElement} sky @param {HTMLElement} layer @param {ReturnType<typeof view>} V @param {MediaQueryList} still
 * @param {{
 *   sun: Thing, planets: ReturnType<typeof bodies>, crew: ReturnType<typeof crowd>, floor: ReturnType<typeof ground>, deck: ReturnType<typeof cards>,
 *   trip: ReturnType<typeof flight>, pictures: ReturnType<typeof pace>, beside: HTMLElement[], large: number, inside: () => boolean, middle: () => Parts['sun'],
 *   shining: Calls['shining'],
 * }} space large: from this radius on the screen a thing is close, px; inside: whether he is in a task; middle: what stands
 *   there in place of what waits on him
 * @param {{
 *   open: (task: string) => void, put?: Put, move?: Move, moves: ReturnType<typeof underWay>, out?: () => boolean, press?: (id: string) => boolean,
 *   letGo?: () => boolean, went?: () => void,
 * }} head as the space has them
 * @param {AbortSignal} signal
 */
export function steer(place, sky, layer, V, still, { sun, planets, crew, floor, deck, trip, pictures, beside, large, inside, middle, shining }, { open, put, move, moves, out, press, letGo, went }, signal) {
  const { moved } = pictures
  /** Whether each planet has its card, and the one that the pointer is on. */
  let named = false
  /** @type {Body | undefined} */
  let pointed

  const carried = carry(sky, V, crew, () => planets.order, put, (one) => pulled.can(one))
  const pulled = pull(V, floor, {
    // Inside a task the rings tell how far its pieces are.
    lines: () => (move && !inside() ? planets.spread?.lines : undefined),
    ...carried.line,
    move(thing, to, { x, z, line }, q) {
      const one = /** @type {Body} */ (thing)
      // He stays where he is, and the planet where it is seen.
      if (trip.company === one) trip.leaves(one)
      const was = one.at.clone()
      one.angle = Math.atan2(z, x) - pictures.turned
      one.distance = Math.hypot(x, z)
      one.height = 0
      one.at.set(x, 0, z)
      one.touch.left(was.subVectors(one.at, was))
      const { task } = one
      const goal = { angle: one.angle, distance: line, height: 0 }
      const moving = moves.start(one.id, to)
      one.pulled = { moving, goal }
      one.goal = goal
      const back = () => moves.drop(moving)
      void move?.(task, to, { said: () => moves.written(moving), left: back }).then((opened) => {
        if (opened) return
        back()
        carried.line.failed(q, false)
      })
    },
  })
  const hand = hands(
    sky,
    V,
    {
      things: () => [sun, ...planets.order],
      // Pointed at, a planet has its card, with the whole name.
      point(thing) {
        const next = thing === sun ? undefined : /** @type {Body | null} */ (thing) ?? undefined
        if (next === pointed) return
        pointed = next
        moved()
      },
      press(thing) {
        if (thing === sun && middle()) middle()?.press()
        else if (thing === sun && thing.px > large) location.hash = '#waits'
        else if ('task' in thing) {
          const { id } = /** @type {Body} */ (thing)
          // A piece lights its chain, and its card opens all the same.
          press?.(id)
          open(id)
        }
        else {
          went?.()
          trip.fly(thing)
        }
      },
      fly: trip.fly,
      toward({ x, y, z }) {
        went?.()
        V.fly(null, { x, y, z, far: Math.max(V.at.far / 3, 260), still: still.matches })
      },
      home: trip.whole,
      none: () => void letGo?.(),
      back() {
        if (pressed.letGo() || letGo?.()) return
        const one = trip.near()
        if (one) trip.fly(one, V.from(one.radius, STEP_OUT))
        else if (!out?.()) trip.whole()
      },
      moved,
      carry: carried,
      pull: pulled,
    },
    trip.close,
    signal,
  )

  /** @param {Body[]} list */
  const along = (list) => [...list].sort((a, b) => a.goal.distance - b.goal.distance || a.goal.angle - b.goal.angle).map(({ id }) => id)
  /** What the keys do, and a phone's buttons. */
  const does = {
    /** Shows a card beside each planet, or none. @param {boolean} shown */
    cards(shown) {
      if (named === shown) return
      named = shown
      if (shown) {
        deck.fresh()
        deck.widen()
      }
      moved()
    },
    /** Goes to where the whole system is in sight; answers whether it was so already. */
    whole() {
      deck.fresh()
      const was = trip.at(deck.whole())
      trip.whole()
      return was
    },
    /** Goes to a task's planet. @param {string} task */
    go(task) {
      const one = planets.all.get(task)
      if (!one) return
      went?.()
      trip.comes(one)
    },
    /** The tasks from the sun outwards and round it. */
    all: () => along(planets.order),
    /** Those in which something waits on him. */
    asking: () => along(planets.order.filter((one) => one.asks)),
    focused: () => planets.order.find(({ title }) => title === document.activeElement)?.id,
    /** @param {string} task */
    chain(task) {
      if (!press?.(task)) letGo?.()
    },
    shining,
    marked: () => trip.came,
    open,
  }
  const pressed = keys(sky, { ...does, out: () => void out?.() }, signal)
  const thumbs = thumb({ cards: does.cards, whole: () => { if (does.whole()) out?.() } })
  place.append(thumbs.element)
  // Under a thumb the number beside the space leads on as well, for the sun may be out of sight by then.
  for (const number of beside) {
    number.addEventListener('click', (event) => {
      if (!place.hidden && matchMedia('(hover: none)').matches && pressed.next()) event.stopImmediatePropagation()
    }, { capture: true, signal })
  }

  layer.addEventListener(
    'focusin',
    ({ target }) => {
      if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return
      const one = target === sun.title ? sun : planets.order.find(({ title }) => title === target)
      if (!one) return
      if (trip.stands(one)) return pictures.ask()
      trip.fly(one, V.at.far)
    },
    { signal },
  )

  return {
    hand,
    carried,
    pulled,
    thumbs,
    /** Leads to the next one that waits. */
    next: pressed.next,
    /** Whether a planet or a member is meant at a place of the screen. @param {{ x: number, y: number }} q @param {boolean} finger */
    meant: (q, finger) => !!carried.under(q, finger) || !!hand.at(q),
    /** A planet left the space. @param {Body} one */
    gone(one) {
      hand.drop(one)
      if (pointed === one) pointed = undefined
    },
    get named() {
      return named
    },
    get pointed() {
      return pointed
    },
  }
}
