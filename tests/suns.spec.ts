// The stars that small systems have as their suns.

import { expect, test } from '@playwright/test'
import { numbered } from '../page/planets.js'
import { SUNS, sunOf } from '../page/space/look/suns.js'

const seeds = Array.from({ length: 60 }, (_, i) => i * 7919)
const given = (pieces: number) => new Set(seeds.map((seed) => sunOf({ id: `${pieces}/${seed}`, seed, pieces })))

// Breaks: give a small system one of the largest one's stars; or name a star that isn't drawn.
test('small systems have dwarfs, the rare stars stand in the largest, and each is drawn', () => {
  const small = given(4)
  const largest = given(150)
  for (const rare of ['blackHole', 'doubleStar']) {
    expect(largest).toContain(rare)
    expect(small).not.toContain(rare)
  }
  const all = new Set([4, 15, 40, 150].flatMap((pieces) => [...given(pieces)]))
  expect([...all].sort()).toEqual(Object.keys(SUNS).sort())
})

// Break: choose by the size alone.
test('a task keeps its star when it grows', () => {
  const grown = (pieces: number) => sunOf({ id: 'grows', seed: 4, pieces })
  const first = grown(3)
  expect(grown(150)).toBe(first)
})

// Breaks: keep the star this browser gave out before the company's number, and two devices draw different stars; pick
// it among those of its size, and it turns into another as the system grows.
test('a task the company numbered has the star of its number at every size', () => {
  sunOf({ id: 'numbered', seed: 0, pieces: 5 })
  numbered([{ id: 'numbered', number: 7 }])
  const stars = Object.keys(SUNS)
  for (const pieces of [5, 30, 100]) expect(sunOf({ id: 'numbered', seed: 0, pieces })).toBe(stars[7 % stars.length])
  numbered([])
})
