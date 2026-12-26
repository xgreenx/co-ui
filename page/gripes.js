// What cost the members time or was bad in their work, and what becomes of each.

import { called, el, linked, swap } from './dom.js'
import { nameOf } from './named.js'
import { absent, some } from './parts.js'

/** @import { Gripe, Parts, Task } from './answers.js' */

/** Whether it is over. @param {Gripe} gripe */
const over = ({ stands }) => stands.is !== 'open' && stands.is !== 'mending'

/** Minutes in words. @param {number} minutes */
const time = (minutes) =>
  [[Math.floor(minutes / 60), 'h'], [minutes % 60, 'min']].filter(([count]) => count).map((part) => part.join(' ')).join(' ')

/** Names as a sentence lists them. @param {string[]} names */
const listed = (names) => new Intl.ListFormat('en').format(names.map(nameOf))

/** What becomes of it. @param {Gripe['stands']} stands @param {Task[]} tasks @returns {(Node | string)[]} */
function becomes(stands, tasks) {
  switch (stands.is) {
    case 'open':
      return ['Nobody mends it yet.']
    case 'mending':
    case 'mended': {
      const { task: id, row } = stands
      const task = el('a', '', called(tasks.find((one) => one.id === id) ?? { id, title: null }))
      task.href = `#task/${id}`
      return [stands.is === 'mended' ? 'Mended by ' : 'Being mended by ', `${row}, in `, task]
    }
    case 'decided':
      return [`Settled by the decision ${stands.decision}.`]
    case 'no':
      return ['Nothing is done about it: ', ...linked(stands.reason)]
  }
}

/** @param {Gripe} gripe @param {Task[]} tasks */
function line({ text, times, by, lost, stands }, tasks) {
  const facts = [
    ...(lost ? [`${time(lost)} lost`] : []),
    `named ${times === 1 ? 'once' : `${times} times`}${by.length ? ` by ${listed(by)}` : ''}`,
  ]
  return el(
    'li',
    '',
    el('p', '', ...linked(text)),
    el('p', 'quiet', facts.join(' \u00b7 ')),
    el('p', 'quiet', ...becomes(stands, tasks)),
  )
}

/** @param {HTMLElement} place */
export function gripes(place) {
  const said = el('h2', '')
  const none = el('p', 'none quiet', 'Nothing holds them up.')
  const open = el('ul', '')
  const count = el('summary', '')
  const ended = el('ul', '')
  const past = el('details', '', count, ended)
  place.append(said, none, open, past)
  return {
    /** @param {Parts} parts */
    update({ gripes, tasks }) {
      const all = gripes?.gripes ?? []
      const [those, stay] = [all.filter(over), all.filter((gripe) => !over(gripe))]
      const lost = stay.reduce((sum, gripe) => sum + gripe.lost, 0)
      said.textContent = gripes
        ? `${some(stay.length, 'thing')} that cost the members time${lost ? `: ${time(lost)}` : ''}`
        : absent(gripes, 'what cost time')
      none.hidden = !gripes || !!stay.length
      past.hidden = !those.length
      count.textContent = `${some(those.length, 'thing')} that ${those.length === 1 ? 'is' : 'are'} over`
      const drawn = (/** @type {Gripe[]} */ some) => el('ul', '', ...some.map((gripe) => line(gripe, tasks?.tasks ?? [])))
      swap(open, drawn(stay))
      swap(ended, drawn(those))
    },
  }
}
