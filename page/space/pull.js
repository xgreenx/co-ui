// A planet pulled onto another orbit: it gives a little, and once the hand is well on its way it comes along, with the
// orbit under the hand alight. Let go there, its task moves to that orbit.

import { called } from '../dom.js'
import { ORBITS } from '../orbits.js'
import { Plane, Vector3 } from '../three/three.js'

/** @import { Orbit, Task } from '../answers.js' */
/** @import { ground } from './ground.js' */
/** @import { Thing } from './hands.js' */
/** @import { view } from './view.js' */

/** @typedef {Thing & { task: Task }} Pulled */

/** A planet with a larger radius on the screen fills the view, with no other orbit in reach, px. */
const FILLS = 120
/** The hand means another orbit once it has gone this part of the way there. */
const FAR_ENOUGH = 1 / 3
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
 * @param {number[]} lines of all orbits @param {number} own @param {number} from how far from the sun the planet is @param {number} to how far the hand is
 */
export function meant(lines, own, from, to) {
  // Outside the last orbit and inside the first the hand means that one.
  const hand = Math.min(Math.max(to, lines[0]), Math.max(...lines))
  const off = (/** @type {number} */ line) => Math.abs(line - hand)
  const at = lines.reduce((best, line, i) => (off(line) < off(lines[best]) ? i : best), own)
  const gone = Math.abs(from - lines[at]) - off(lines[at])
  return at === own || gone < Math.abs(lines[at] - lines[own]) * FAR_ENOUGH ? undefined : at
}

/**
 * @param {ReturnType<typeof view>} V
 * @param {ReturnType<typeof ground>} floor
 * @param {object} does
 * @param {() => number[] | undefined} does.lines the orbits as they are drawn; none where nothing can be moved
 * @param {(words: string, q: { x: number, y: number }, touch: boolean) => void} does.say
 * @param {() => void} does.hush
 * @param {(one: Pulled, to: Orbit, at: { x: number, z: number, line: number }, q: { x: number, y: number }) => void} does.move
 */
export function pull(V, floor, { lines, say, hush, move }) {
  /** @type {{ one: Pulled, touch: boolean, q: { x: number, y: number }, to: number | undefined, all: number[] } | undefined} */
  let held
  const plane = new Plane(new Vector3(0, 1, 0), 0)
  const spot = new Vector3()
  const by = new Vector3()

  /** The hand's place among the orbits. @param {{ x: number, y: number }} q */
  const under = ({ x, y }) => V.aim(x, y).intersectPlane(plane, spot)

  /** Holds the planet under the hand where that means another orbit, and answers whether it does. */
  function place() {
    if (!held) return false
    const { one, q, all } = held
    const own = ORBITS.findIndex(([orbit]) => orbit === (one.task.orbit ?? 'later'))
    const here = under(q)
    held.to = here ? meant(all, own, Math.hypot(one.at.x, one.at.z), Math.hypot(here.x, here.z)) : undefined
    floor.aim(all, held.to)
    if (!here || held.to === undefined) return false
    one.touch?.hold(by.copy(here).sub(one.at))
    return true
  }

  function stop() {
    held = undefined
    floor.aim()
    hush()
  }

  return {
    /** Whether a hand can pull it to another orbit from here. @param {Thing | null} thing @returns {thing is Pulled} */
    can: (thing) => !!thing && 'task' in thing && !!thing.touch && thing.px < FILLS && !!lines()?.some(Boolean),
    /** @param {Pulled} one @param {boolean} touch a finger */
    take(one, touch) {
      const now = lines()
      if (now) held = { one, touch, q: { x: one.x, y: one.y }, to: undefined, all: reached(now) }
    },
    /** Answers whether the hand means another orbit; else the planet only gives. @param {{ x: number, y: number }} q */
    move(q) {
      if (!held) return false
      held.q = q
      const goes = place()
      const name = called(held.one.task)
      say(goes && held.to !== undefined ? `Move ${name} to ${ORBITS[held.to][1]}` : `${name}: pull it to another orbit`, q, held.touch)
      return goes
    },
    /** The planet goes on along its orbit, and the hand rests where it is. */
    frame() {
      if (held?.to !== undefined) place()
    },
    /** @param {boolean} lets whether he let go, and did not break it off */
    end(lets) {
      if (!held) return
      const { one, to, all, q } = held
      const here = lets && to !== undefined ? under(q) : null
      stop()
      if (here && to !== undefined) move(one, ORBITS[to][0], { x: here.x, z: here.z, line: all[to] }, q)
    },
    /** @param {Thing} thing */
    drop(thing) {
      if (held?.one === thing) stop()
    },
  }
}
