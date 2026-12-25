// The words over the space that stand by no planet: the number at the sun, the sign of a playback's task on its way, and
// the sentence where there is no task.

import { el } from '../dom.js'
import { all } from '../waiting.js'
import { dots } from './marks.js'

/** @import { Parts } from '../answers.js' */

/** @param {(event: Event) => void} press he presses the number at the sun */
export function above(press) {
  // Its text changes and is never put in anew: Safari sends no click where that happens before he lets go.
  const number = new Text()
  const sunTitle = el('a', 'space-title space-sun space-unseen', el('b', '', number))
  sunTitle.href = '#waits'
  sunTitle.draggable = false
  sunTitle.addEventListener('click', press)
  const coming = { task: /** @type {string | undefined} */ (undefined), sign: dots() }
  const none = el('p', 'none quiet')
  return {
    sunTitle,
    coming,
    layer: el('div', 'space-titles', sunTitle, coming.sign),
    none,
    /** @param {Parts} parts */
    says({ tasks, waits, sun: middle }) {
      const asksAll = middle ? middle.asks : all(waits)
      number.data = asksAll ? `${asksAll}` : ''
      sunTitle.ariaLabel = middle ? middle.says : !waits ? 'What waits for you' : asksAll ? `${asksAll} ${asksAll === 1 ? 'waits' : 'wait'} for you` : 'Nothing waits for you'
      sunTitle.classList.toggle('space-asks', asksAll > 0)
      none.hidden = !!tasks?.tasks.length
      none.textContent = tasks ? 'No open task.' : tasks === null ? 'The tasks can’t be read right now.' : 'Reading the tasks…'
    },
  }
}
