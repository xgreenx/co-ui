// How fast the machine builds, above the roles, and the button that changes it.

import { el, moment } from './dom.js'

/** @import { Parts } from './answers.js' */
/** @import { forms } from './say/say.js' */

/** @param {HTMLElement} place @param {ReturnType<typeof forms>} says */
export function machine(place, { turn }) {
  /** What the last answer said, so a new one with the same leaves the button that has the keyboard. */
  let drawn = ''

  /** @param {Parts} parts */
  return ({ switches }) => {
    const quiet = switches?.quiet
    const now = JSON.stringify(quiet ?? null)
    if (now === drawn) return
    drawn = now
    place.hidden = !quiet
    if (!quiet) return place.replaceChildren()
    place.replaceChildren(
      el('span', 'quiet', quiet.since ? `This machine builds one thing at a time since ${moment(quiet.since)}` : 'This machine builds at full speed'),
      quiet.since
        ? turn('Build at full speed', 'What runs goes on.', { says: 'quiet', on: false })
        : turn('Build slowly', 'One build at a time, on the slow cores. Nothing that runs stops.', { says: 'quiet', on: true }),
    )
  }
}
