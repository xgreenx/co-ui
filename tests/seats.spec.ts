// Where the planets stand round the sun.

import { expect, test } from '@playwright/test'
import { seated } from '../page/space/seats.js'

const ORBITS = ['now', 'next', 'later', null] as const
const tasks = (many: number) => Array.from({ length: many }, (_, i) => ({ id: `T-${1000 + i}`, orbit: ORBITS[i % 4]! }))
/** Every third is a large one. */
const radius = (id: string) => (Number(id.slice(2)) % 3 ? 40 : 100)

// Breaks, each in turn, in seats.js: put each on its orbit's middle, or all in one plane; let `fits` answer yes to any.
for (const many of [5, 39, 60]) {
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

// Break: leave `before` out of what `stay` gathers in seats.js.
test('a planet keeps its place as others come and go, and leaves it for another orbit', () => {
  const all = tasks(20)
  const before = seated(all, radius)
  const [gone, moved, ...rest] = all
  const [come] = tasks(21).slice(20)
  const after = seated([...rest, { ...moved!, orbit: 'later' }, come!], radius, before)
  expect(after.at.has(gone!.id)).toBe(false)
  expect(after.at.has(come!.id)).toBe(true)
  expect(after.at.get(moved!.id)).not.toEqual(before.at.get(moved!.id))
  for (const { id } of rest) {
    const [was, is] = [before.at.get(id)!, after.at.get(id)!]
    expect(is.distance, id).toBeCloseTo(was.distance, 6)
    expect(is.height, id).toBeCloseTo(was.height, 6)
    expect(Math.cos(is.angle - was.angle), id).toBeCloseTo(1, 9)
  }
})
