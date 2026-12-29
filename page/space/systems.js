// The space with the inside of each big task: a press on one flies into its pieces, and Z or Escape leads back out.

import { plan } from '../source.js'
import { underWay } from '../orbits.js'
import { systems } from './inner.js'
import { space as drawn } from './space.js'

/** @import { Shape } from '../answers.js' */

/** @type {typeof drawn} */
export function space(place, open, head, lost, look) {
  const off = new AbortController()
  const { pieces = underWay() } = head
  const all = systems({
    show: (parts) => shape.update(parts),
    read: async (task) => (await plan(task, off.signal).catch(() => null))?.rows ?? null,
    open,
    went: head.went,
    // He may have flown to a planet while the pieces were on their way.
    returned: () => head.returned?.(!!shape.away?.()),
    into: head.into,
    moves: pieces,
    comes: (task) => shape.comes?.(task),
    renewed: head.renewed,
  })
  /** @type {Shape} */
  const shape = drawn(place, (task, page) => void all.press(task, page), {
    ...head,
    pieces,
    out: all.out,
    press: all.light,
    letGo: all.letGo,
    // The whole of a task is not that of the company.
    returned: () => void (all.inside() || head.returned?.()),
  }, lost, look)
  return {
    ...shape,
    update: (parts) => void all.update(parts),
    away: () => all.inside() || !!shape.away?.(),
    piece: all.piece,
    into: (task) => void all.into(task),
    whole() {
      all.out()
      shape.whole?.()
    },
    tell(beat) {
      // A playback tells of the company's tasks.
      if (beat) all.out()
      shape.tell?.(beat)
    },
    close() {
      off.abort()
      shape.close()
    },
  }
}
