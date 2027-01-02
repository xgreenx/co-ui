// Where each planet stands: at a distance and a height of its own, near the line of its orbit, in pairs, loose groups and
// wide gaps. All go round at one pace, so what fits at one moment fits at every other, but for what the camera does to it.

import { ORBITS } from '../orbits.js'
import { numbers, seed } from './numbers.js'
import { HALF } from './view.js'

/** @import { Orbit, Task } from '../answers.js' */

/** @typedef {{ angle: number, distance: number, height: number }} Seat height: over the plane */
/** @typedef {{ at: Map<string, Seat>, lines: number[], belt: number }} Seats lines: how far each orbit's line is from the sun, 0 without one; belt: between the last two */

/** Places are worked out in the px of a usual window, which has the whole system in sight: so many units each. */
const UNIT = 8
/** How far the outermost planets stand, for so many tasks and more, and the innermost; how high above and below the plane. */
const FAR = 490
const MANY = 26
const NEAREST = 95
const HEIGHT = 45
/** Half of what the sun and a card before it take, px: an inner planet stands no higher than leaves this free. */
const CLEAR = 40
/** How steep the plane is seen there. */
const [SIN, COS] = [0.56, 0.83]
/** How wide a card is free at every moment, px: enough for the least one in a smaller window too. */
const WIDE = 48
/** How much of the height is tried until all find a place, before the outermost planets stand further out. */
const HEIGHTS = [1, 0.6, 0.3]
/** So many stand beside another one, at up to so many times the least distance. */
const TOGETHER = 0.6
const LOOSE = 1.18
const TRIES = 800
/** More planets than this are a large system: its seats and its view are chosen without a look at the cards, which takes long and is done at each change. */
export const LARGE = 160
/**
 * In a large system room is sought for the cards where the screen has so much for each planet, px². With half of it few
 * cards are wider for the search, and it takes half a second with 300 planets; with much more it takes a tenth.
 */
const ROOMY = 5000
/** For more planets than this none is sought, however large the screen: the search takes longer with each, and halts the page. */
const MOST = 400
/** So much of the plane each planet needs at least, px²: nearer to the sun not all found a place. */
const AREA = 5000
/** The orbits, and outside them that of the finished pieces, which has no line. */
const RINGS = [...ORBITS, 'done']

/**
 * A task keeps its place for as long as its orbit is the same; one that comes takes a free one, always the same for the
 * same tasks.
 * @param {{ id: string, orbit: Orbit | null, step?: Task['step'] }[]} tasks @param {(id: string) => number} radius of its planet
 * @param {Seats & { of?: Map<string, string> }} [before] @returns {Seats & { of: Map<string, string> }}
 */
export function seated(tasks, radius, before) {
  /** @typedef {{ id: string, r: number, x: number, y: number, up: number }} Spot */
  const of = new Map(tasks.map(({ id, orbit, step }) => [id, step === 'done' ? 'done' : (orbit ?? 'later')]))
  const all = tasks.map(({ id }) => ({ id, r: radius(id) / UNIT })).sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1))
  /** The least distance of two in the plane, so that at no moment one's card, `wide` px, meets the other. @param {Omit<Spot, 'x' | 'y'>} a @param {Omit<Spot, 'x' | 'y'>} b @param {number} wide */
  const least = (a, b, wide) => Math.hypot(Math.max(past(a.r) + signs(b.r), past(b.r) + signs(a.r)) + wide + 4, (Math.max(HIGH + 5, a.r + b.r + 4, HIGH / 2 + Math.max(a.r, b.r) + 3) + Math.abs(a.up - b.up)) / SIN)
  /** @param {Spot[]} spots @param {Spot} one @param {number} wide */
  const fits = (spots, one, wide) => spots.every((other) => Math.hypot(one.x - other.x, one.y - other.y) >= least(one, other, wide))

  const rMost = Math.max(0, ...all.map(({ r }) => r))
  /**
   * The spots by where they stand: a cell is as wide as the most that two must keep apart, so only the cells around a
   * spot are asked. @param {number} up how far over or under the plane one stands at most
   */
  function grid(up) {
    const cell = least({ id: '', r: rMost, up }, { id: '', r: rMost, up: -up }, WIDE)
    /** @type {Map<string, Spot[]>} */
    const bins = new Map()
    return {
      /** @param {Spot} one */
      put(one) {
        const key = `${Math.floor(one.x / cell)},${Math.floor(one.y / cell)}`
        const bin = bins.get(key)
        if (bin) bin.push(one)
        else bins.set(key, [one])
      },
      /** Whether `one` keeps its distance from every spot. @param {Spot} one @param {number} wide */
      free(one, wide) {
        const [i, j] = [Math.floor(one.x / cell), Math.floor(one.y / cell)]
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) if (!fits(bins.get(`${i + di},${j + dj}`) ?? [], one, wide)) return false
        return true
      },
    }
  }

  /** @type {Spot[]} */
  const stay = []
  const stands = grid(Math.max(0, ...[...(before?.at.values() ?? [])].map(({ height }) => Math.abs(height * COS) / UNIT)))
  /** The seats of those that stay, as they were: reckoned anew they would differ in the last digits. @type {Seats['at']} */
  const kept = new Map()
  for (const { id, r } of all) {
    const was = before?.of?.get(id) === of.get(id) ? before?.at.get(id) : undefined
    if (!was) continue
    const one = { id, r, x: (Math.cos(was.angle) * was.distance) / UNIT, y: (Math.sin(was.angle) * was.distance) / UNIT, up: (was.height * COS) / UNIT }
    if (!stands.free(one, 0)) continue
    stay.push(one)
    stands.put(one)
    kept.set(id, was)
  }
  const come = all.filter(({ id }) => !kept.has(id))

  /** From where to where each orbit reaches: as much of the plane as its planets need. @param {number} far */
  function bands(far) {
    const need = RINGS.map((group) => all.filter(({ id }) => of.get(id) === group).reduce((sum, { r }) => sum + 60 + 2 * r, 0))
    const whole = need.reduce((a, b) => a + b, 0) || 1
    let from = NEAREST ** 2
    const room = far ** 2 - from
    return need.map((part) => {
      const inner = Math.sqrt(from)
      from += (room * part) / whole
      return [inner, Math.sqrt(from)]
    })
  }

  /** @param {number} far @param {number} high */
  function placed(far, high) {
    const reach = bands(far)
    const spots = [...stay]
    const { put, free } = grid(Math.max(high, ...stay.map(({ up }) => Math.abs(up))))
    /** The spots of each orbit. */
    const rings = new Map(RINGS.map((group) => [group, /** @type {Spot[]} */ ([])]))
    for (const one of spots) {
      put(one)
      rings.get(of.get(one.id) ?? '')?.push(one)
    }
    for (const { id, r } of come) {
      const next = numbers(seed(id, 9, 99991))
      const group = of.get(id)
      const [from, to] = reach[RINGS.findIndex((one) => one === group)]
      const own = rings.get(group ?? '') ?? []
      let one
      for (let i = 0; i < TRIES && !one; i++) {
        const way = next() * 2 * Math.PI
        const other = own.length && next() < TOGETHER ? own[Math.floor(next() * own.length)] : undefined
        const up = other ? Math.max(-high, Math.min(high, other.up + (next() - 0.5) * high * 0.6)) : (next() * 2 - 1) * high
        const off = other ? least({ id, r, up }, other, WIDE) * (1 + next() * (LOOSE - 1)) : Math.sqrt(from ** 2 + next() * (to ** 2 - from ** 2))
        const spot = { id, r, x: (other?.x ?? 0) + Math.cos(way) * off, y: (other?.y ?? 0) + Math.sin(way) * off, up }
        const out = Math.hypot(spot.x, spot.y)
        if (out >= from && out <= to && Math.abs(up) <= out * SIN - CLEAR && free(spot, WIDE)) one = spot
      }
      if (!one) return undefined
      spots.push(one)
      own.push(one)
      put(one)
    }
    return spots
  }

  let far = Math.max(FAR * Math.min(1, Math.sqrt(all.length / MANY)), 180, ...stay.map(({ x, y }) => Math.hypot(x, y)))
  const large = all.length > LARGE
  // As far out as the steps below would come without room for all; a large system begins one step further, where it mostly has room.
  while ((large ? far : far * 1.12) <= Math.sqrt(AREA * all.length)) far *= 1.12
  const heights = large ? HEIGHTS.slice(-1) : HEIGHTS
  let spots
  for (;;) {
    const high = HEIGHT * Math.min(1, far / FAR)
    for (const up of heights) if ((spots = placed(far, high * up))) break
    if (spots) break
    far *= 1.12
  }
  const reach = bands(far)
  const lines = ORBITS.map((group, i) => (![...of.values()].includes(group) ? 0 : before?.lines[i] || ((reach[i][0] + reach[i][1]) / 2) * UNIT))
  return {
    of, lines,
    belt: before?.belt || reach[2][0] * UNIT,
    at: new Map(spots.map(({ id, x, y, up }) => [id, kept.get(id) ?? { angle: Math.atan2(y, x), distance: Math.hypot(x, y) * UNIT, height: (up * UNIT) / COS }])),
  }
}

/** How high a card is with what must stay free over it, px. */
const HIGH = 23
/** The same for one with a second line. */
const TALL = 37
/** How far left of a planet's middle its signs reach. @param {number} px the planet's radius on the screen */
const signs = (px) => Math.max(4, px * Math.SQRT1_2) + 17
/** How far right of its middle its card begins. @param {number} px */
export const past = (px) => Math.max(12, px * 1.3 + 5)
/** The sun's radius, and half of the width and of the height of the number on its edge, px. */
export const SUN = 210
const NUMBER = { wide: 22, high: 18 }
/**
 * How wide a card is at most and at least, px. On a touch screen or in a `narrow` window it is wider at least: a finger has
 * no pointer that shows the whole name. One with less room is `crowded` wide, and left out while others stand there.
 */
export const CARD = { most: 170, least: 28, narrow: 60, crowded: 90 }
/** Up to this width a window is narrow, px: the 37.5rem of the page's own rules. */
const NARROW = 600
/** What stays free at the window's edge, px. */
export const EDGE = 8
/** What a card without room costs a view, against the root of the px that another one has more. */
const NONE = 2
/** What the signs at the left edge may take, px. */
const LEFT = 24
const SLANTS = [0.44, 0.5, 0.56, 0.65, 0.8, 1, 1.35]
/** What the cards at the right edge may take, px. */
const RESERVES = [16, 82, 112, 142]
/** So many moments of a round are looked at to choose the view, and of the stretch ahead for the cards. */
const MOMENTS = 90
/** Every so many moments the count of a view's room asks whether it can still win. */
const CHECK = 6
const AHEAD = 7
/** So far under its planet's middle a card may stand, px. */
const DOWNS = [0, -7, 7, -14, 14, -20, 20, -27, 27, -34, 34, -41, 41, -48, 48]
/** From this height between two planets on their cards never meet, px. */
const MEET = 2 * Math.max(...DOWNS) + TALL

/**
 * Tells `meet` of each two that lie less than `apart` from one another in height, the upper one first.
 * @param {ArrayLike<number>} order all of them, from top to foot
 * @param {ArrayLike<number>} ys the height of each
 * @param {number} apart
 * @param {(upper: number, lower: number) => void} meet
 */
function nearPairs(order, ys, apart, meet) {
  for (let i = 0; i < order.length; i++) {
    const from = ys[order[i]]
    for (let k = i + 1; k < order.length && ys[order[k]] - from < apart; k++) meet(order[i], order[k])
  }
}

/**
 * From where the whole system is seen, and how wide the card of each planet may be there so that it covers no other, no
 * sign and no planet. In a large system the view has the most room for the planets, and where they stand close each card is as wide as a narrow one.
 * @param {Seats} placed @param {(id: string) => { radius: number, mark: { hidden: unknown }, mail: unknown }} planet its red mark and its letter count where they stand @param {{ w: number, h: number, top: number, foot: number, right: number, touch?: boolean }} size of the space and what lies over it, px, and whether a finger points in it
 */
export function measure({ at }, planet, { w: all, h, top, foot, right: end, touch }) {
  const least = touch || all <= NARROW ? CARD.narrow : CARD.least
  const w = all - end
  const spots = [...at].map(([id, { angle, distance, height }]) => ({ id, r: distance, a: angle, y: height, planet: planet(id) }))
  const outer = Math.max(NEAREST * UNIT, ...spots.map(({ r }) => r))
  const free = Math.max(h - top - foot, h * 0.3)
  const lens = h / 2 / HALF
  const large = spots.length > LARGE
  /**
   * Where a place of the space stands on the screen, from the sun, px.
   * @param {number} r @param {number} a @param {number} y @param {{ slant: number, far: number, x?: number, z?: number }} view x, z: the point of the plane that the view looks at
   */
  const seen = (r, a, y, { slant, far, x = 0, z = 0 }) => {
    const near = Math.sin(a) * r - z
    const unit = lens / (far - near * Math.cos(slant) - y * Math.sin(slant))
    const sun = lens / (far + z * Math.cos(slant))
    return { x: (Math.cos(a) * r - x) * unit + x * sun, y: (near * Math.sin(slant) - y * Math.cos(slant)) * unit + z * Math.sin(slant) * sun }
  }
  /** How much room all take over a whole round. @param {number} slant @param {number} far */
  const ends = (slant, far) => {
    let [up, down, wide] = [0, 0, 0]
    const [sin, cos] = [Math.sin(slant), Math.cos(slant)]
    /** How far under the sun one is seen that stands so near before it. @param {number} near @param {number} y */
    const row = (near, y) => (near * sin - y * cos) * (lens / (far - near * cos - y * sin))
    for (const { r, y, planet } of spots) {
      const px = (planet.radius * lens) / far
      up = Math.min(up, row(-r, y) - Math.max(px, HIGH / 2))
      down = Math.max(down, row(r, y) + Math.max(px, HIGH / 2))
      wide = Math.max(wide, (r * lens) / Math.sqrt((far - y * sin) ** 2 - (r * cos) ** 2) + px)
    }
    return { up, down, wide }
  }
  /**
   * Room for a card that begins at `from` and has its middle at `row`, as far as the sun lets it and the number on its
   * edge, at its upper left.
   * @param {number} from @param {number} row @param {number} high @param {number} sun the radius that it is seen with
   */
  const beforeSun = (from, row, high, sun) => {
    const brim = -sun * Math.SQRT1_2
    const disc = from < sun && Math.abs(row) < sun + high / 2 ? -sun - from : Infinity
    return Math.min(disc, from < brim + NUMBER.wide && Math.abs(row - brim) < NUMBER.high + high / 2 ? brim - NUMBER.wide - from : Infinity)
  }
  /**
   * The least room each card has at these angles of the round.
   * @param {{ slant: number, far: number, x: number, z: number, edge: number }} view edge: where cards end at the right @param {number[]} turns
   * @param {(room: number[]) => boolean} lost whether a view with this room, or less, cannot win: the count then stops
   * @returns {number[] | undefined} nothing where it stopped
   */
  function rooms(view, turns, lost) {
    const { far, edge } = view
    const room = spots.map(() => CARD.most)
    const px = spots.map(({ planet }) => (planet.radius * lens) / far)
    const left = px.map(signs)
    const begins = px.map(past)
    const sun = (SUN * lens) / far
    // The red mark of one reaches higher than its card, and its letter lower.
    const over = spots.map(({ planet }, n) => Math.max(HIGH / 2, px[n] + 2, planet.mark.hidden ? 0 : left[n]))
    const under = spots.map(({ planet }, n) => Math.max(HIGH / 2, px[n] + 2, planet.mail ? left[n] : 0))
    const highest = HIGH / 2 + Math.max(...over)
    const count = spots.length
    const xs = new Float64Array(count)
    const ys = new Float64Array(count)
    // From top to foot, the same order as a stable sort by height: the moment before is nearly sorted already.
    const order = Int32Array.from(spots.keys())
    for (const [t, turned] of turns.entries()) {
      // A card's room only shrinks from one moment to the next, and so does its worth.
      if (t % CHECK === CHECK - 1 && lost(room)) return undefined
      for (let n = 0; n < count; n++) {
        const { r, a, y } = spots[n]
        const at = seen(r, a + turned, y, view)
        xs[n] = at.x
        ys[n] = at.y
      }
      for (let i = 1; i < count; i++) {
        const n = order[i]
        let j = i - 1
        while (j >= 0 && (ys[order[j]] > ys[n] || (ys[order[j]] === ys[n] && order[j] > n))) order[j + 1] = order[j--]
        order[j + 1] = n
      }
      for (let i = 0; i < count; i++) {
        const one = order[i]
        const [x, y] = [xs[one], ys[one]]
        room[one] = Math.min(room[one], edge - x - begins[one])
        if (x < 0) room[one] = Math.min(room[one], beforeSun(x + begins[one], y, HIGH, sun))
      }
      nearPairs(order, ys, highest, (one, other) => {
        const [first, next] = xs[one] < xs[other] ? [one, other] : [other, one]
        if (ys[other] - ys[one] >= HIGH / 2 + (next === one ? under : over)[next]) return
        room[first] = Math.min(room[first], xs[next] - xs[first] - left[next] - begins[first] - 4)
      })
    }
    return room
  }

  /**
   * What the room of all cards is worth: a little more for a card that has little counts for more than the same for a wide
   * one. @param {number[]} room
   */
  const worth = (room) => room.reduce((sum, one) => sum + (one < least ? -NONE : Math.sqrt(one - least)), 0)
  const round = Array.from({ length: MOMENTS }, (_, i) => (i / MOMENTS) * 2 * Math.PI)
  let best = { score: -Infinity, far: outer * 10, slant: SLANTS[0], edge: 0, x: 0, z: 0 }
  for (const slant of SLANTS) {
    for (const reserve of RESERVES) {
      let [near, far] = [outer * 1.1, outer * 80]
      for (let i = 0; i < 30; i++) {
        const middle = (near + far) / 2
        const { up, down, wide } = ends(slant, middle)
        if (down - up + 2 * EDGE <= free && 2 * wide + LEFT + reserve + 2 * EDGE <= w) far = middle
        else near = middle
      }
      const { up, down, wide } = ends(slant, far)
      const unit = lens / far
      // The signs at the left and the cards at the right take unlike room, and so does what lies over the top and the foot.
      const view = {
        far, slant, edge: w / 2 - EDGE + (reserve - LEFT) / 2,
        x: (reserve - LEFT + end) / 2 / unit, z: ((up + down) / 2 - (top - foot) / 2) / unit / Math.sin(slant),
      }
      // Where no name fits, as on a phone, the view with the most room for the planets wins.
      const filled = (wide * (down - up)) / (w * free)
      const room = large ? [] : rooms(view, round, (some) => worth(some) + filled <= best.score)
      const score = room ? worth(room) + filled : -Infinity
      if (score > best.score) best = { ...view, score }
    }
  }
  const { far, slant, x, z } = best
  /** The cards as they were last. @type {Map<string, { wide: number, down: number, tall: boolean }>} */
  let stood = new Map()
  return {
    far, slant, x, z,
    /**
     * How wide each card may be while the planets go on from `turned` by `on`, and how far under its planet's middle it
     * stands: a little up or down where that gives it, or a neighbour, more room. It is `tall`, with a second line, where
     * that takes no width from its name or another's. From the second call on it keeps that line, whatever width it costs,
     * until a name would be cut to nothing, and none gets one anew: so none comes and goes under his eyes.
     * @param {number} turned @param {number} on @returns {Map<string, { wide: number, down: number, tall: boolean }>}
     */
    cards(turned, on) {
      if (spots.length > MOST || (large && w * free < ROOMY * spots.length)) return new Map(spots.map(({ id }) => [id, { wide: CARD.narrow, down: 0, tall: false }]))
      const px = spots.map(({ planet }) => (planet.radius * lens) / far)
      const things = spots.map(({ planet }, n) => ({ left: signs(px[n]), begins: past(px[n]), over: Math.max(px[n] + 2, planet.mark.hidden ? 0 : signs(px[n])), under: Math.max(px[n] + 2, planet.mail ? signs(px[n]) : 0) }))
      const ways = Array.from({ length: AHEAD }, (_, i) => spots.map(({ r, a, y }) => seen(r, a + turned + (i / (AHEAD - 1)) * on, y, best)))
      const sun = (SUN * lens) / far
      // No card goes down or up into what lies over the space at its foot and its top.
      const middle = (top - foot) / 2 + (z * Math.sin(slant) * lens) / (far + z * Math.cos(slant))
      const [highest, lowest] = [middle - free / 2, middle + free / 2]
      const downs = spots.map(({ id }) => stood.get(id)?.down ?? 0)
      const high = spots.map(() => HIGH)
      /** Those that each card may meet on the way. */
      const meets = spots.map(() => /** @type {Set<number>} */ (new Set()))
      for (const now of ways) {
        const ys = now.map(({ y }) => y)
        nearPairs([...ys.keys()].sort((n, k) => ys[n] - ys[k]), ys, MEET, (n, k) => {
          if (Math.abs(now[k].x - now[n].x) >= CARD.most + 60) return
          meets[n].add(k)
          meets[k].add(n)
        })
      }
      const close = meets.map((some) => [...some].sort((n, k) => n - k))
      /** How wide one card may be beside another card. @param {number} n @param {number} k */
      const beside = (n, k) => {
        let wide = CARD.most
        for (const now of ways) {
          const from = now[n].x + things[n].begins
          const its = now[k].x + things[k].begins
          if (its >= from && Math.abs(now[k].y + downs[k] - now[n].y - downs[n]) < (high[n] + high[k]) / 2) wide = Math.min(wide, its - 4 - from)
        }
        return wide
      }
      /** How wide a card may be, all but some other cards counted. @param {number} n @param {number[]} [but] */
      const room = (n, but = []) => {
        let wide = alone(n)
        for (const k of close[n]) if (!but.includes(k)) wide = Math.min(wide, beside(n, k))
        return wide
      }
      // What leaves a card its room but the other cards hangs on its own height and step down alone.
      const own = new Map()
      /** How wide a card may be, the other cards not counted. @param {number} n */
      const alone = (n) => {
        const key = (n * 256 + downs[n] + 128) * 128 + high[n]
        const was = own.get(key)
        if (was !== undefined) return was
        const { begins } = things[n]
        let wide = CARD.most
        for (const now of ways) {
          const from = now[n].x + begins
          const row = now[n].y + downs[n]
          wide = Math.min(wide, best.edge - from)
          wide = Math.min(wide, beforeSun(from, row, high[n], sun))
          if (row - high[n] / 2 < highest || row + high[n] / 2 > lowest) wide = Math.min(wide, 0)
          for (const k of close[n]) {
            const { left, over, under } = things[k]
            const { x, y } = now[k]
            if (x + under > from && row + high[n] / 2 > y - over && row - high[n] / 2 < y + under) wide = Math.min(wide, x - left - 4 - from)
          }
        }
        own.set(key, wide)
        return wide
      }
      /** What a card's width is worth: the first letters most of all. @param {number} n @param {number} wide */
      const worth = (n, wide) => (wide < least ? wide / 10 - 30 : Math.sqrt(wide - least)) - Math.abs(downs[n]) / 20
      // Each card's three narrowest neighbours, as the cards stand: what one leaves it, one or two cards not counted, is
      // among them. Reckoned anew for a card and its neighbours once one of them moves.
      const narrowest = new Map()
      /** @param {number} m @returns {[number, number][]} */
      const pinch = (m) => {
        let three = narrowest.get(m)
        if (three) return three
        three = []
        for (const k of close[m]) {
          const wide = beside(m, k)
          if (three.length === 3 && wide >= three[2][1]) continue
          let at = three.length
          while (at > 0 && wide < three[at - 1][1]) at--
          three.splice(at, 0, [k, wide])
          if (three.length > 3) three.pop()
        }
        narrowest.set(m, three)
        return three
      }
      /** `room(m, but)` for one or two cards left out, at the cost of its three narrowest. @param {number} m @param {number[]} but */
      const without = (m, but) => Math.min(alone(m), pinch(m).find(([k]) => !but.includes(k))?.[1] ?? Infinity)
      /** All near one or two cards, each with the room that the others leave it. @param {number[]} moved */
      const nearBy = (moved) => [...new Set(moved.flatMap((n) => close[n]))].filter((n) => !moved.includes(n)).map((n) => ({ n, rest: without(n, moved) }))
      /** The cards just moved and their neighbours are reckoned anew. @param {number[]} cards */
      const moved = (cards) => { for (const n of cards) for (const m of [n, ...close[n]]) narrowest.delete(m) }
      for (let pass = 0; pass < 4; pass++) {
        let changed = false
        for (const n of spots.keys()) {
          const was = downs[n]
          const near = nearBy([n])
          let top = { down: was, score: -Infinity }
          for (const down of [was, ...DOWNS.filter((one) => one !== was)]) {
            downs[n] = down
            let score = worth(n, room(n))
            for (const { n: other, rest } of near) score += worth(other, Math.min(rest, beside(other, n)))
            if (down === was) score += 0.5
            if (score > top.score) top = { down, score }
          }
          downs[n] = top.down
          if (top.down !== was) {
            changed = true
            moved([n])
          }
        }
        if (!changed) break
      }
      // Where one still has no room, a neighbour gives way with it: each alone would only take the other's place.
      for (const n of spots.keys()) {
        if (room(n) >= least) continue
        const own = downs[n]
        // A place that something else covers too is freed by no neighbour: in a small window that is nearly every one.
        const free = DOWNS.flatMap((down) => {
          downs[n] = down
          if (room(n, close[n]) < least) return []
          const block = close[n].filter((k) => beside(n, k) < least)
          return block.length > 1 ? [] : [{ down, by: block[0] }]
        })
        downs[n] = own
        for (const k of close[n]) {
          const places = free.filter(({ by }) => by === undefined || by === k).map(({ down }) => down)
          if (!places.length) continue
          const its = downs[k]
          const near = nearBy([n, k])
          /** What a place of one of the two leaves to it and to those near, but for the other one. @param {number} one @param {number} other @param {number[]} all */
          const tried = (one, other, all) => {
            const was = downs[one]
            const each = all.map((down) => {
              downs[one] = down
              return { down, rest: room(one, [other]), beside: near.map(({ n: third }) => beside(third, one)) }
            })
            downs[one] = was
            return each
          }
          /** @typedef {ReturnType<typeof tried>[number]} Tried */
          /** @param {Tried} mine @param {Tried} yours */
          const score = (mine, yours) => {
            let sum = worth(n, Math.min(mine.rest, beside(n, k))) + worth(k, Math.min(yours.rest, beside(k, n)))
            for (const [i, { n: third, rest }] of near.entries()) sum += worth(third, Math.min(rest, mine.beside[i], yours.beside[i]))
            return sum
          }
          let top = { downs: [own, its], score: score(tried(n, k, [own])[0], tried(k, n, [its])[0]) }
          const yours = tried(k, n, DOWNS)
          for (const mine of tried(n, k, places)) {
            for (const one of yours) {
              ;[downs[n], downs[k]] = [mine.down, one.down]
              if (beside(n, k) < least) continue
              const now = score(mine, one)
              if (now > top.score) top = { downs: [mine.down, one.down], score: now }
            }
          }
          ;[downs[n], downs[k]] = top.downs
          if (top.downs[0] !== own || top.downs[1] !== its) {
            moved([n, k])
            break
          }
        }
      }
      const keeps = stood.size > 0
      // First those that wait on him.
      for (const n of [...spots.keys()].sort((a, b) => Number(spots[a].planet.mark.hidden) - Number(spots[b].planet.mark.hidden))) {
        if (keeps && !stood.get(spots[n].id)?.tall) continue
        const all = [n, ...close[n]]
        const before = all.map((one) => room(one))
        if (before[0] < CARD.crowded) continue
        const was = downs[n]
        high[n] = TALL
        const down = [was, ...DOWNS].find((one) => {
          downs[n] = one
          return all.every((k, i) => room(k) >= (keeps ? Math.min(before[i], least) : before[i]))
        })
        downs[n] = down ?? was
        if (down === undefined) high[n] = HIGH
      }
      stood = new Map(spots.map(({ id }, n) => {
        const wide = room(n)
        return [id, { wide: wide < least ? CARD.crowded : Math.floor(wide), down: downs[n], tall: high[n] === TALL }]
      }))
      return stood
    },
  }
}
