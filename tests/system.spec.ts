// How a task with pieces of its own is drawn from outside.

import { expect, test } from '@playwright/test'
import { ringed } from '../page/space/look/system.js'

// Breaks: let the rings hold one body fewer than were asked for; or a ring reach past the edge, over the next planet's card.
test('the rings of a small system hold every body, inside its radius', () => {
  for (const bodies of [2, 3, 7, 12, 18, 28]) {
    const rings = ringed(bodies)
    expect(rings.reduce((sum, { holds }) => sum + holds, 0), `${bodies}`).toBe(bodies)
    for (const { far, holds } of rings) {
      expect(holds, `${bodies} at ${far}`).toBeGreaterThan(0)
      expect(far).toBeLessThan(1)
    }
  }
})
