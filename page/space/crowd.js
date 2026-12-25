// The members in the space, and the pods that fly when a request is merged: where each is comes from the answers, how it
// looks from the look.

import { acts, standings } from '../life.js'
import { SIGILS } from '../sigils.js'
import { Group, Vector3 } from '../three/three.js'
import { POD } from './look.js'
import { least, members, RING } from './members.js'
import { trails } from './trails.js'

/** @import { PerspectiveCamera } from 'three' */
/** @import { Act, Life, Parts } from '../answers.js' */
/** @import { Flock, Pods } from './look.js' */
/** @import { Flier, Spot } from './members.js' */

/** @typedef {{ at: Spot, radius: number }} Ball */

/** Who doesn't work: at rest, waiting, or not able to. */
const IDLE = new Set(['rest', 'wait', 'unable'])
/** The colour of a trail whose role has no emblem. */
const PLAIN = '#9fb3ad'

const ray = new Vector3()
const middle = new Vector3()

/**
 * @param {Flock} flock
 * @param {Pods} pods
 * @param {(task: string | null) => Ball | undefined} spot where a task's planet is now; the sun for null
 */
export function crowd(flock, pods, spot) {
  /** The px of a length of 1 at a distance of 1. */
  let zoom = 1
  const eyes = new Vector3()
  /** @param {string | null} place @param {Ball} ball */
  const far = (place, { at: { x, y, z }, radius }) => {
    if (place === null) return radius * RING.sun
    const px = zoom / eyes.distanceTo(middle.set(x, y, z))
    return Math.max(radius * RING.planet, least(radius * px) / px)
  }
  const all = members(spot, far)
  const lines = trails()
  const object = new Group().add(lines.object, flock.object, pods.object)
  // Until it is painted, or can't be: each member comes whole, with its emblem and its name.
  object.visible = false
  /** The pods on their way, each round its task's planet. @type {{ task: string, since: number, seed: number }[]} */
  let flights = []
  let clock = 0
  /** Who is in the last picture. @type {Flier[]} */
  let shown = []
  /** @type {Set<string | null>} */
  let visited = new Set()
  /** @type {Parts} */
  let parts = {}
  /** @type {Life} */
  let life = {}
  /** The system they are in. @type {string | undefined} */
  let where

  function stand() {
    const { members: staff, tasks, system } = parts
    if (system !== where) lines.clear()
    where = system
    // Without the tasks nobody has a place yet, and all would start at the sun.
    all.stand(staff && tasks ? standings(staff, tasks, life.moves ?? { asks: [], messages: [], more: false }, Date.now()) : [], system)
  }

  /** Sends a pod for each request that is merged. @param {Act[]} done */
  function launch(done) {
    for (const act of done)
      if (act.act === 'moon' && act.what === 'merged') flights.push({ task: act.task, since: clock, seed: Math.random() })
  }

  return {
    object,
    paint: flock.paint,
    shown: () => shown,
    /** The places somebody is at, at work or at rest, or on the way to. */
    visited: () => visited,
    hold: all.hold,
    /** @param {Parts} now */
    update(now) {
      parts = now
      stand()
    },
    /** @param {Life} now @param {boolean} seen whether what happened is played */
    live(now, seen) {
      life = now
      stand()
      if (!life.day || !life.moves) return
      launch(all.play(acts(life.day.events, life.moves.messages), seen ? Date.now() : Infinity))
    },
    /** Shows acts of the past once more. @param {Act[]} past */
    again(past) {
      all.again(past)
      launch(past)
    },
    /**
     * Who is drawn, how far below its place each reaches, and whether a member or a pod flies.
     * @param {number} dt seconds
     * @param {boolean} still each is where it belongs at once
     * @param {Ball[]} balls what may stand before a member
     * @param {PerspectiveCamera} eye
     * @param {number} height of the screen, px
     * @param {number} seconds
     */
    frame(dt, still, balls, eye, height, seconds) {
      clock = seconds
      zoom = (height / 2) * eye.projectionMatrix.elements[5]
      eyes.copy(eye.position)
      const fliers = all.step(dt, still)
      visited = new Set(fliers.map(({ place }) => place))
      const drawn = !object.visible ? [] : fliers.filter(({ at }) => !balls.some((ball) => hides(ball, at, eye.position)))
      shown = drawn
      const kinds = parts.look?.creatures ?? {}
      const reaches = flock.frame(drawn.map((one) => ({ ...one, kind: kinds[one.role ?? ''] })), eye, height, seconds)
      const emblems = parts.look?.sigils ?? {}
      /** @param {{ role: string | null }} one */
      const sign = ({ role }) => (role !== null && Object.hasOwn(emblems, role) ? emblems[role] : undefined)
      /** @param {string | null} place */
      const about = (place) => {
        const ball = spot(place)
        return ball && { at: ball.at, far: far(place, ball) }
      }
      // Who doesn't work lays none, so each trail tells of work.
      lines.frame((still ? [] : fliers).map((one) => ({ ...one, rests: IDLE.has(one.state), colour: SIGILS[sign(one) ?? '']?.colour ?? PLAIN })), about, eye, height, seconds)
      flights = still ? [] : flights.filter(({ task, since }) => seconds - since < pods.lasts && spot(task))
      const round = flights.flatMap(({ task, since, seed }) => {
        const planet = spot(task)
        return planet ? [{ at: planet.at, radius: planet.radius, since, seed }] : []
      })
      pods.frame(round, POD, height, seconds)
      const flies = flights.length > 0 || fliers.some(({ state }) => state === 'way')
      return { drawn: drawn.map((one, i) => ({ name: one.name, at: one.at, reach: reaches[i] ?? 0, sign: sign(one), place: one.place, close: one.close, rests: IDLE.has(one.state) && !(one.state === 'wait' && one.close) })), flies }
    },
    close() {
      flock.close()
      lines.close()
      pods.close()
    },
  }
}

/** Whether a ball stands between the eye and a spot. @param {Ball} ball @param {Spot} at @param {Vector3} eye */
export function hides({ at: { x, y, z }, radius }, at, eye) {
  ray.set(at.x, at.y, at.z).sub(eye)
  const far = ray.length()
  ray.divideScalar(far)
  middle.set(x, y, z).sub(eye)
  const along = middle.dot(ray)
  return along > 0 && along < far && middle.lengthSq() - along * along < radius * radius
}
