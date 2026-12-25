// The card of what waits without a task.

import { dress } from '../behind.js'
import { el } from '../dom.js'
import { loose } from '../needs.js'
import { listed, missing } from '../waiting.js'
import { questions } from './asks.js'
import { button, icon } from './tile.js'

/** @import { Parts } from '../answers.js' */
/** @import { buttons } from '../press.js' */
/** @import { ways } from '../say/ways.js' */

/**
 * The card of what waits without a task: its questions under each other.
 * @param {HTMLElement} place
 * @param {ReturnType<typeof buttons>} acts
 * @param {ReturnType<typeof ways>} says
 * @param {() => void} close
 */
export function rest(place, acts, says, close) {
  const title = el('h2', '', 'Without a task')
  title.id = 'card-title'
  title.tabIndex = -1
  const all = questions(acts, says, title)
  const note = el('p', 'quiet')
  const head = el('div', 'head', title, button('round glass', 'Close', close, icon('close')))
  const deck = el('article', 'deck', el('section', 'page glass needs', head, el('div', 'inside', all.place, note)))
  dress(deck)
  place.replaceChildren(deck)
  return {
    /** @param {Parts} parts */
    show(parts) {
      all.show(listed(parts.waits).filter(loose(parts)), parts)
      note.textContent = missing(parts.waits).join(' ')
    },
    clear: () => place.replaceChildren(),
  }
}
