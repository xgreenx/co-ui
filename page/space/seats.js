// Where each planet stands: a seat on one of many rings round the sun, all as far from each other as the rings are. All
// rings turn at one pace, so what fits at one moment fits at every other, but for what the camera does to it.

import { HALF } from './view.js'

/** @import { Orbit } from '../answers.js' */

/** From ring to ring, and at least from seat to seat. A planet's radius is 32 to 74. */
export const APART = 900
/** The orbits from the sun outwards; the unplaced stand on the last with the later ones. */
const GROUPS = /** @type {const} */ (['now', 'next', 'later'])

/** @typedef {{ ring: number, seat: number }} Seat */
/** @typedef {{ at: Map<string, Seat>, last: number[] }} Seats last: the outmost ring of each orbit */

/** How many seats a ring has. @param {number} ring */
const seats = (ring) => Math.floor(Math.PI / Math.asin(1 / (2 * ring)) + 1e-9)
/** The direction of a seat. @param {Seat} seat */
export const angle = ({ ring, seat }) => (seat / seats(ring)) * 2 * Math.PI + ring * 1.3

/**
 * A task keeps its seat for as long as its ring is one of its orbit's, and one that comes takes the free seat that is
 * farthest from the others on its ring.
 * @param {{ id: string, orbit: Orbit | null }[]} tasks @param {Seats} [before] @returns {Seats}
 */
export function seated(tasks, before) {
  /** @type {Seats} */
  const made = { at: new Map(), last: [] }
  let ring = 0
  for (const group of GROUPS) {
    const mine = tasks.filter(({ orbit }) => (orbit ?? 'later') === group)
    const rings = []
    for (let room = 0; room < mine.length; room += seats(ring)) rings.push(++ring)
    /** @type {Map<number, number[]>} */
    const taken = new Map(rings.map((one) => [one, []]))
    const come = mine.filter(({ id }) => {
      const was = before?.at.get(id)
      const full = was && taken.get(was.ring)
      if (!full || full.includes(was.seat)) return true
      full.push(was.seat)
      made.at.set(id, was)
      return false
    })
    for (const { id } of come) {
      const own = rings.filter((one) => (taken.get(one)?.length ?? 0) < seats(one)).sort((a, b) => (taken.get(a)?.length ?? 0) / seats(a) - (taken.get(b)?.length ?? 0) / seats(b))[0]
      const full = taken.get(own) ?? []
      const all = seats(own)
      /** @param {number} seat */
      const room = (seat) => Math.min(all, ...full.map((one) => Math.min((seat - one + all) % all, (one - seat + all) % all)))
      const seat = Array.from({ length: all }, (_, i) => i).filter((one) => !full.includes(one)).sort((a, b) => room(b) - room(a) || a - b)[0]
      full.push(seat)
      made.at.set(id, { ring: own, seat })
    }
    made.last.push(ring)
  }
  return made
}

/** How high a card is with what must stay free over it, px. */
const HIGH = 23
/** Left of a planet's middle its signs stand, and right of it, from here, its card, px. */
const SIGNS = 21
export const BESIDE = 12
/** Half of the number in the sun, px. */
const NUMBER = 22
/** How wide a card is at most and at least, px. One with less room at some moment is `crowded` wide, and left out while others stand there. */
export const CARD = { most: 170, least: 44, crowded: 90 }
const EDGE = 8
const SLANTS = [0.44, 0.5, 0.56, 0.65, 0.8, 1, 1.35]
/** What the cards at the right edge may take, px. */
const RESERVES = [8, 70, 100, 130]
/** So many moments of a round are looked at. */
const MOMENTS = 120

/**
 * From where the whole system is seen, and how wide the card of each planet may be so that it never covers another, a
 * sign or a planet, whatever the moment.
 * @param {Seats} placed @param {{ w: number, h: number, top: number, foot: number, right: number }} size of the space and what lies over it, px
 */
export function measure({ at, last }, { w: all, h, top, foot, right: end }) {
  const w = all - end
  const outer = Math.max(1, ...last) * APART
  const spots = [...at].map(([id, seat]) => ({ id, r: seat.ring * APART, a: angle(seat) }))
  const free = Math.max(h - top - foot, h * 0.3)
  let best = { score: -1, cards: /** @type {Map<string, number>} */ (new Map()), far: outer * 10, slant: SLANTS[0], x: 0, z: 0 }
  for (const slant of SLANTS) {
    const [sin, cos] = [Math.sin(slant), Math.cos(slant)]
    /** @param {number} r @param {number} a @param {number} far */
    const seen = (r, a, far) => {
      const z = Math.sin(a) * r
      const unit = h / 2 / HALF / (far - z * cos)
      return { x: Math.cos(a) * r * unit, y: z * sin * unit }
    }
    /** How much room the outmost ring takes. @param {number} far */
    const ends = (far) => {
      let wide = 0
      for (let i = 0; i < 60; i++) wide = Math.max(wide, seen(outer, (i / 60) * 2 * Math.PI, far).x)
      return { up: seen(outer, -Math.PI / 2, far).y, down: seen(outer, Math.PI / 2, far).y, wide }
    }
    for (const reserve of RESERVES) {
      let [near, far] = [outer * 1.1, outer * 80]
      for (let i = 0; i < 30; i++) {
        const middle = (near + far) / 2
        const { up, down, wide } = ends(middle)
        if (down - up + HIGH + 2 * EDGE <= free && 2 * wide + SIGNS + BESIDE + reserve + 2 * EDGE <= w) far = middle
        else near = middle
      }
      const { up, down, wide } = ends(far)
      const room = spots.map(() => CARD.most)
      for (let i = 0; i < MOMENTS; i++) {
        const now = spots.map(({ r, a }, n) => ({ n, ...seen(r, a + (i / MOMENTS) * 2 * Math.PI, far) })).sort((a, b) => a.y - b.y)
        for (const [i, one] of now.entries()) {
          room[one.n] = Math.min(room[one.n], wide + reserve - one.x)
          if (one.x < 0 && Math.abs(one.y) < NUMBER + HIGH / 2) room[one.n] = Math.min(room[one.n], -one.x - NUMBER - BESIDE)
          for (let k = i + 1; k < now.length && now[k].y - one.y < HIGH; k++) {
            const [left, right] = one.x < now[k].x ? [one, now[k]] : [now[k], one]
            room[left.n] = Math.min(room[left.n], right.x - left.x - SIGNS - BESIDE - 2)
          }
        }
      }
      // A little more for a card that has little counts for more than the same for a wide one. Where no name fits, as on a
      // phone, the view with the most room for the planets wins.
      const score = room.reduce((sum, one) => sum + Math.sqrt(Math.max(0, one - CARD.least)), 0) + (wide * (down - up)) / (w * free)
      if (score <= best.score) continue
      const unit = h / 2 / HALF / far
      // The signs at the left and the cards at the right take unlike room, and so does what lies over the top and the foot.
      best = { score, cards: new Map(spots.map(({ id }, n) => [id, room[n] < CARD.least ? CARD.crowded : Math.floor(room[n])])), far, slant, x: (reserve + BESIDE - SIGNS + end) / 2 / unit, z: ((up + down) / 2 - (top - foot) / 2) / unit / sin }
    }
  }
  return best
}
