// How a task with pieces of its own is drawn from outside.

import { expect, test } from '@playwright/test'
import { ringed } from '../page/space/look/system.js'

// Breaks: let the rings hold one body fewer than were asked for; or a ring reach past the edge, over the next planet's card.
test('the rings of a small system hold every body, inside its radius', () => {
  const all = [2, 3, 5, 9, 14, 22].flatMap((bodies) => [1, 2, 3, 4].map((most) => ({ bodies, most })))
  for (const { bodies, most } of all) {
    const rings = ringed(bodies, most, 0.64)
    expect(rings.reduce((sum, { holds }) => sum + holds, 0), `${bodies} on ${most}`).toBe(bodies)
    for (const { far, holds } of rings) {
      expect(holds, `${bodies} at ${far}`).toBeGreaterThan(0)
      expect(far).toBeLessThan(1)
    }
  }
})
