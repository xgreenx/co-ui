// The buttons about the whole company: a new task, the stop of all work and what lifts it.

import { el, moment } from '../dom.js'
import { svg } from '../svg.js'
import { hold } from './hold.js'

/** @import { Parts } from '../answers.js' */
/** @import { forms } from './say.js' */

/** Turns a button's words into an icon with a name. @param {HTMLElement} button @param {string} path */
function icon(button, path) {
  const name = el('span', '', ...button.childNodes)
  button.classList.add('icon')
  button.append(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: path })), name)
}

/** @param {HTMLElement} place @param {ReturnType<typeof forms>} says */
export function company(place, { button, reach, turn }) {
  const create = button('New task', ({ task }) => task())
  icon(create, 'M12 5v14M5 12h14')
  const stop = el('button', 'button hold', 'Stop all work')
  stop.type = 'button'
  stop.setAttribute('aria-description', 'Hold for one second')
  icon(stop, 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9h6v6H9z')
  const short = el('span', 'short')
  short.role = 'status'
  hold(stop, short, async () => {
    const there = await reach(({ open }) => open({ title: 'Stop all work', note: 'At once, for everybody.', make: () => ({ says: 'stop' }) }))
    if (!there) short.textContent = 'The form did not load. Load the page again.'
  })
  // The one that starts everything stands with its words.
  const goOn = turn('Let all work go on', 'At once, for everybody.', { says: 'go_on' })
  const stopped = el('span', 'quiet')
  goOn.hidden = stopped.hidden = true
  place.append(create, el('span', 'holds', stop, short), stopped, goOn)
  /** What the last answer said, so a new one with the same leaves the button that has the keyboard. @type {string | null | undefined} */
  let drawn

  return {
    /** Draws whether all work stands still. @param {Parts} parts */
    update({ switches }) {
      const since = switches?.stopped ?? null
      if (since === drawn) return
      drawn = since
      stop.hidden = short.hidden = !!since
      goOn.hidden = stopped.hidden = !since
      stopped.textContent = since ? `All work stands still since ${moment(since)}` : ''
    },
  }
}
