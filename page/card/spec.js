// The features of a task as they are to be in the end: how many are there on the tile, each under its area on its page.

import { el, swap } from '../dom.js'

/** @import { Feature, Rows } from '../answers.js' */
/** @import { tile } from './tile.js' */

/** Each state in words, in the order in which they are counted. @type {Record<Feature['state'], string>} */
const STATES = { done: 'done', building: 'being built', missing: 'missing' }
const HIDDEN = 'Hidden on this page'
const UNREAD = 'The features can’t be read right now.'

/** @param {Feature[]} features */
const counted = (features) => Object.entries(STATES)
  .map(([state, words]) => ({ words, many: features.filter((one) => one.state === state).length }))
  .filter(({ many }) => many)
  .map(({ words, many }) => `${many} ${words}`)
  .join(', ')

/** @param {Feature} feature */
const line = ({ feature, state }) =>
  el('li', state, el('span', feature === null ? 'quiet' : '', feature ?? HIDDEN), el('small', '', STATES[state] ?? state))

/** @param {ReturnType<typeof tile>} features */
export function specified(features) {
  const all = el('div', 'features')
  return {
    page: [all],
    /** What the plan's answer says of them; an older co says nothing. @param {Rows['spec']} [spec] */
    read(spec = null) {
      features.place.hidden = !spec?.length
      if (spec === 'unread') {
        features.more.textContent = 'can’t be read right now'
        return swap(all, el('div', '', el('p', 'quiet', UNREAD)))
      }
      const listed = spec ?? []
      features.more.textContent = counted(listed)
      const areas = [...Map.groupBy(listed, ({ area }) => area ?? HIDDEN)]
      swap(all, el('div', '', ...areas.map(([area, own]) => el('section', '', el('h3', '', area), el('ul', '', ...own.map(line))))))
    },
  }
}
