// Where the planets stand round the sun.

import { expect, test } from '@playwright/test'
import { CARD, measure, past, seated } from '../page/space/seats.js'
import { HALF } from '../page/space/view.js'
import { PerspectiveCamera, Vector3 } from '../page/three/three.js'

const ORBITS = ['now', 'next', 'later', null] as const
const tasks = (many: number) => Array.from({ length: many }, (_, i) => ({ id: `T-${1000 + i}`, orbit: ORBITS[i % 4]! }))
/** Every third is a large one. */
const radius = (id: string) => (Number(id.slice(2)) % 3 ? 40 : 100)

// Breaks, each in turn, in seats.js: put each on its orbit's middle, or all in one plane; let `fits` answer yes to any.
for (const many of [5, 39, 60, 250, 2000]) {
  test(`${many} planets stand in groups and gaps, over and under the plane, none in another`, () => {
    const { at } = seated(tasks(many), radius)
    expect(at.size).toBe(many)
    const spots = [...at].map(([id, { angle, distance, height }]) => ({ id, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, height }))
    const nearest = spots.map((one) =>
      Math.min(...spots.filter((other) => other !== one).map((other) => Math.hypot(one.x - other.x, one.y - other.y) - radius(one.id) - radius(other.id))))
    expect(Math.min(...nearest)).toBeGreaterThan(0)
    expect(Math.max(...nearest)).toBeGreaterThan(Math.min(...nearest) * 1.5)
    expect(Math.max(...spots.map(({ height }) => height))).toBeGreaterThan(0)
    expect(Math.min(...spots.map(({ height }) => height))).toBeLessThan(0)
  })
}

// Break: seat the finished ones among those on "Later".
test('what is finished goes round outside every orbit, which has its line where it was', () => {
  const done = Array.from({ length: 6 }, (_, i) => ({ id: `T-${2000 + i}`, orbit: null, step: 'done' as const }))
  const open = tasks(12)
  const { at, lines } = seated([...open, ...done], radius)
  const far = (all: { id: string }[]) => all.map(({ id }) => at.get(id)!.distance)
  expect(Math.min(...far(done))).toBeGreaterThan(Math.max(...far(open)))
  expect(lines).toHaveLength(3)
  expect(Math.max(...lines)).toBeLessThan(Math.min(...far(done)))
})

// Breaks: leave `before` out of what `stay` gathers in seats.js, or reckon a kept seat anew.
test('a planet keeps its place as others come and go, and leaves it for another orbit', () => {
  const all = tasks(20)
  const before = seated(all, radius)
  const [gone, moved, ...rest] = all
  const [come] = tasks(21).slice(20)
  const after = seated([...rest, { ...moved!, orbit: 'later' }, come!], radius, before)
  expect(after.at.has(gone!.id)).toBe(false)
  expect(after.at.has(come!.id)).toBe(true)
  expect(after.at.get(moved!.id)).not.toEqual(before.at.get(moved!.id))
  // To the last digit: the whole is measured anew for any other place.
  for (const { id } of rest) expect(after.at.get(id), id).toEqual(before.at.get(id))
})

/** The height of a card, and how far a sign reaches from its planet's middle, px. */
const HIGH = 20
const SIGN = 21

// Breaks, each in turn, in seats.js: free 20 px in place of `WIDE`; take 60 for `MEET`; leave the point the view looks at
// out of `seen`; leave the marks out of `over`, or the letters out of `under`.
for (const [many, w, h, least] of [[39, 1440, 790, 0], [60, 1440, 790, 1], [60, 1280, 720, 1]] as const) {
  test(`of ${many} cards in ${w} by ${h} at most ${least} find no place at any moment of a round`, () => {
    const all = tasks(many)
    const spread = seated(all, radius)
    const marked = new Set(all.filter((_, i) => i % 5 === 0).map(({ id }) => id))
    const written = new Set(all.filter((_, i) => i % 5 === 2).map(({ id }) => id))
    const planet = (id: string) => ({ radius: radius(id), mark: { hidden: !marked.has(id) }, mail: written.has(id) })
    const { far, slant, x, z, cards } = measure(spread, planet, { w, h, top: 72, foot: 72, right: 60 })
    const eye = new PerspectiveCamera((2 * Math.atan(HALF) * 180) / Math.PI, w / h, 1, far * 3)
    eye.position.set(x, far * Math.sin(slant), z + far * Math.cos(slant))
    eye.lookAt(x, 0, z)
    eye.updateMatrixWorld()
    /** Who finds no place, by the moment: the signs stand first, then card by card. */
    const missing: string[][] = []
    const step = 0.13
    for (let turned = 0; turned < 2 * Math.PI; turned += step) {
      const room = cards(turned, step)
      for (const now of [turned, turned + step]) {
        const seen = [...spread.at].map(([id, { angle, distance, height }]) => {
          const at = new Vector3(Math.cos(angle + now) * distance, height, Math.sin(angle + now) * distance).project(eye)
          return { id, mid: ((at.x + 1) * w) / 2, row: ((1 - at.y) * h) / 2 }
        })
        const taken = seen.filter(({ id }) => marked.has(id) || written.has(id)).map(({ id, mid, row }) =>
          ({ left: mid - SIGN, right: mid, top: marked.has(id) ? row - SIGN : row, bottom: written.has(id) ? row + SIGN : row }))
        missing.push(seen.flatMap(({ id, mid, row }) => {
          const { wide, down } = room.get(id)!
          const left = mid + past((radius(id) * h) / 2 / HALF / far)
          const card = { left, right: left + wide, top: row + down - HIGH / 2, bottom: row + down + HIGH / 2 }
          if (card.right > w || taken.some((it) => card.left < it.right && it.left < card.right && card.top < it.bottom && it.top < card.bottom)) return [id]
          taken.push(card)
          return []
        }))
      }
    }
    expect(missing.filter(({ length }) => length > least)).toEqual([])
  })
}

// Breaks, each in turn, in seats.js: let one without a second line get it later; let one that has it lose it wherever that
// costs a name some width.
test('while the cards are shown no second line comes, and few go', () => {
  const all = tasks(40)
  const spread = seated(all, radius)
  const planet = (id: string) => ({ radius: radius(id), mark: { hidden: true }, mail: null })
  let [had, went] = [0, 0]
  for (let begins = 0; begins < 2 * Math.PI; begins += 0.5) {
    const { cards } = measure(spread, planet, { w: 1440, h: 790, top: 72, foot: 72, right: 60 })
    const lines = (turned: number) => new Set([...cards(turned, 0.16)].flatMap(([id, { tall }]) => (tall ? [id] : [])))
    let last = lines(begins)
    had += last.size
    for (let turned = 0.13; turned < 0.7; turned += 0.13) {
      const now = lines(begins + turned)
      expect([...now].filter((id) => !last.has(id))).toEqual([])
      went += last.size - now.size
      last = now
    }
  }
  expect(had).toBeGreaterThan(13 * 20)
  expect(went).toBeLessThan(had / 10)
})

// Breaks, each in turn, in seats.js: seek no room in any large system; seek it in each; take 1e4 for `MOST`.
test('of 300 planets many have a wide card on a large screen, and on a small one or for 450 none is sought', () => {
  const planet = () => ({ radius: 40, mark: { hidden: true }, mail: null })
  const wide = (many: number, w: number, h: number) => {
    const { cards } = measure(seated(tasks(many), () => 40), planet, { w, h, top: 60, foot: 60, right: 60 })
    return [...cards(1, 0.16).values()].filter(({ wide }) => wide > 120).length
  }
  expect(wide(300, 2560, 1300)).toBeGreaterThan(100)
  expect(wide(300, 1440, 850)).toBe(0)
  expect(wide(450, 3840, 2000)).toBe(0)
})

// Break: leave `touch` out of the least in `measure`: a phone on its side, wider than a narrow window, cuts names to a
// letter or two, and no pointer shows the rest.
test('on a touch screen wider than a narrow window no card is narrower than a finger needs', () => {
  const all = tasks(39)
  const spread = seated(all, radius)
  const planet = (id: string) => ({ radius: radius(id), mark: { hidden: true }, mail: null })
  const { cards } = measure(spread, planet, { w: 915, h: 412, top: 56, foot: 56, right: 0, touch: true })
  for (let turned = 0; turned < 2 * Math.PI; turned += 0.5) {
    const narrow = [...cards(turned, 0.16)].filter(([, { wide }]) => wide < CARD.narrow)
    expect(narrow, `at ${turned}`).toEqual([])
  }
})
