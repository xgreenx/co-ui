// The features of a task as they are to be in the end: how many are there on the tile, each under its area on its page.

import { el, swap } from '../dom.js'

/** @import { Feature, Rows, Task } from '../answers.js' */
/** @import { tile } from './tile.js' */

/** Each state in words, in the order in which they are counted. @type {Record<Feature['state'], string>} */
const STATES = { done: 'done', building: 'being built', missing: 'missing' }
const HIDDEN = 'Hidden on this page'
const UNREAD = 'The features can’t be read right now.'

/** @param {Record<Feature['state'], number>} many */
const counted = (many) => Object.entries(STATES)
  .map(([state, words]) => ({ words, many: many[/** @type {Feature['state']} */ (state)] }))
  .filter(({ many }) => many)
  .map(({ words, many }) => `${many} ${words}`)
  .join(', ')

/** @param {Feature} feature */
const line = ({ feature, state }) =>
  el('li', state, el('span', feature === null ? 'quiet' : '', feature ?? HIDDEN), el('small', '', STATES[state] ?? state))

/** @param {ReturnType<typeof tile>} features */
export function specified(features) {
  const all = el('div', 'features')
  /** Whether the list of the task that is shown was read. */
  let read = false
  /** @param {string} words */
  const say = (words) => swap(all, el('div', '', el('p', 'quiet', words)))
  return {
    page: [all],
    /** The tile stands with the card, before the plan is read: a later one would move what he is about to press. @param {Task} task */
    show({ spec = null }) {
      features.more.textContent = spec === 'unread' ? 'can’t be read right now' : spec ? counted(spec) : ''
      features.place.hidden = !features.more.textContent
    },
    /** Another task is shown, whose plan is on its way. */
    another() {
      read = false
      say('Reading the features…')
    },
    /** What the plan's answer says of them. @param {Rows['spec']} [spec] */
    read(spec) {
      read = true
      if (!spec || spec === 'unread') return say(UNREAD)
      const areas = [...Map.groupBy(spec, ({ area }) => area ?? HIDDEN)]
      swap(all, el('div', '', ...areas.map(([area, own]) => el('section', '', el('h3', '', area), el('ul', '', ...own.map(line))))))
    },
    /** The plan didn't come. */
    lost() {
      if (!read) say(UNREAD)
    },
  }
}
