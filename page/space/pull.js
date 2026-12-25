// A planet pulled onto another orbit: it gives a little, and once the hand is well on its way it comes along, with the
// orbit under the hand alight. Let go there, its task moves to that orbit.

import { called } from '../dom.js'
import { orbitOf } from '../named.js'
import { ORBITS } from '../orbits.js'
import { Plane, Vector3 } from '../three/three.js'
import { movable } from './inner.js'

/** @import { Orbit, Task } from '../answers.js' */
/** @import { ground } from './ground.js' */
/** @import { Thing } from './hands.js' */
/** @import { view } from './view.js' */

/** @typedef {Thing & { task: Task }} Pulled */

/** A planet with a larger radius on the screen fills the view, with no other orbit in reach, px. */
const FILLS = 120
/** The hand means another orbit once it has gone this part of the way there. */
const FAR_ENOUGH = 1 / 3
/** And at least so far on the screen, px: a hand that only presses shakes less. */
const SHAKES = 16
/** How far an orbit without a planet lies outside the last one, and inside the first. */
const OUTSIDE = 1.3
const INSIDE = 0.55

/**
 * How far each orbit is from the sun, those without a planet too: they lie between their neighbours.
 * @param {number[]} lines as they are drawn, 0 without one
 */
export function reached(lines) {
  /** @type {number[]} */
  const all = []
  lines.forEach((line, i) => {
    const next = lines.slice(i + 1).find(Boolean) ?? 0
    const last = all[i - 1] ?? 0
    all.push(line || (last && next ? (last + next) / 2 : last ? last * OUTSIDE : next * INSIDE ** lines.slice(i).findIndex(Boolean)))
  })
  return all
}

/**
 * The orbit that the hand means, by its number; none while it is still at the planet's own.
 * @param {number[]} lines of all orbits @param {number} own -1 for one on no orbit @param {number} from how far from the sun the hand took the planet @param {number} to how far it is now
 */
export function meant(lines, own, from, to) {
  // Outside the last orbit and inside the first the hand means that one.
  const hand = Math.min(Math.max(to, lines[0]), Math.max(...lines))
  const off = (/** @type {number} */ line) => Math.abs(line - hand)
  const at = lines.reduce((best, line, i) => (off(line) < off(lines[best]) ? i : best), Math.max(own, 0))
  if (at === own) return undefined
  // A planet may stand far off its orbit's line, on another one's even, so what counts is how far the hand went:
  // a part of the way between the two orbits, and of the room in which the hand is nearest to the one it means.
  const inside = (Math.max(0, ...lines.filter((line) => line < lines[at])) + lines[at]) / 2
  const outside = (Math.min(...lines.filter((line) => line > lines[at])) + lines[at]) / 2
  // Outside the last one the room has no end: it counts as it is inside.
  const room = Math.min(outside - inside, 2 * (lines[at] - inside))
  const needs = Math.min(own < 0 ? Infinity : Math.abs(lines[at] - lines[own]), room) * FAR_ENOUGH
  return Math.abs(to - from) < needs ? undefined : at
}

/**
 * @param {ReturnType<typeof view>} V
 * @param {ReturnType<typeof ground>} floor
 * @param {object} does
 * @param {() => number[] | undefined} does.lines the orbits as they are drawn; none where nothing can be moved
 * @param {(words: string, name: string, q: { x: number, y: number }, touch: boolean) => void} does.say
 * @param {() => void} does.hush
 * @param {(one: Pulled, to: Orbit, at: { x: number, z: number, line: number }, q: { x: number, y: number }) => void} does.move
 */
export function pull(V, floor, { lines, say, hush, move }) {
  /** @type {{ one: Pulled, touch: boolean, q: { x: number, y: number }, began: { x: number, y: number }, from: number, to: number | undefined, all: number[] } | undefined} */
  let held
  const plane = new Plane(new Vector3(0, 1, 0), 0)
  const spot = new Vector3()
  const by = new Vector3()

  /** The hand's place among the orbits. @param {{ x: number, y: number }} q */
  const under = ({ x, y }) => V.aim(x, y).intersectPlane(plane, spot)

  /** Holds the planet under the hand where that means another orbit, and answers whether it does. */
  function place() {
    if (!held) return false
    const { one, q, began, from, all } = held
    const own = ORBITS.findIndex((orbit) => orbit === one.task.orbit)
    const here = under(q)
    held.to = here && Math.hypot(q.x - began.x, q.y - began.y) >= SHAKES ? meant(all, own, from, Math.hypot(here.x, here.z)) : undefined
    floor.aim(all, held.to)
    if (!here || held.to === undefined) return false
    one.touch?.hold(by.copy(here).sub(one.at))
    return true
  }

  /** Says at the hand where the planet would go. */
  function tell() {
    if (!held) return
    const { one, to, q, touch } = held
    say(to === undefined ? 'Pull it to another orbit' : `To ${orbitOf(ORBITS[to])}`, called(one.task), q, touch)
  }

  function stop() {
    held = undefined
    floor.aim()
    hush()
  }

  return {
    /** Whether a hand can pull it to another orbit from here. @param {Thing | null} thing @returns {thing is Pulled} */
    can: (thing) => !!thing && 'task' in thing && !!thing.touch && movable(/** @type {Task} */ (thing.task)) && thing.px < FILLS && !!lines()?.some(Boolean),
    /** @param {Pulled} one @param {boolean} touch a finger @param {{ x: number, y: number }} q */
    take(one, touch, q) {
      const now = lines()
      // The planet stands over the plane or under it, the hand goes on it: both ends of its way are measured there.
      const { x, z } = under(q) ?? one.at
      if (now) held = { one, touch, q, began: q, from: Math.hypot(x, z), to: undefined, all: reached(now) }
    },
    /** Answers whether the hand means another orbit; else the planet only gives. @param {{ x: number, y: number }} q */
    move(q) {
      if (!held) return false
      held.q = q
      const goes = place()
      tell()
      return goes
    },
    /** The planet goes on along its orbit, or the view moves, and the hand rests where it is. */
    frame() {
      const was = held?.to
      place()
      if (held?.to !== was) tell()
    },
    /** @param {boolean} lets whether he let go, and did not break it off */
    end(lets) {
      if (!held) return
      const { one, to, all, q } = held
      const here = lets && to !== undefined ? under(q) : null
      stop()
      if (here && to !== undefined) move(one, ORBITS[to], { x: here.x, z: here.z, line: all[to] }, q)
    },
    /** @param {Thing} thing */
    drop(thing) {
      if (held?.one === thing) stop()
    },
  }
}
