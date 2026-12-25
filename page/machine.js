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
      el('span', 'quiet', quiet.since ? `This computer builds one thing at a time since ${moment(quiet.since)}` : 'This computer builds at full speed'),
      quiet.since
        ? turn('Build at full speed', 'What already runs continues.', { says: 'quiet', on: false })
        : turn('Build slowly, keep the computer free', 'One build at a time, on the slow cores. What already runs continues.', { says: 'quiet', on: true }),
    )
  }
}
