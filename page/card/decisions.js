// What the owner decided on a task: the newest on the tile, all of them on its page.

import { day, el, swap } from '../dom.js'
import { numbered } from '../waiting.js'
import { SHOWN } from './tile.js'

/** @import { Task } from '../answers.js' */
/** @import { tile } from './tile.js' */

/** @param {ReturnType<typeof tile>} decisions */
export function decided(decisions) {
  const all = el('ul', 'decided')
  return {
    page: [all],
    /** @param {Task} task */
    show(task) {
      const taken = () => task.decisions.map((d) => el('li', '', el('span', '', ...(d.text === null ? numbered('Hidden on this page', d.id) : [d.text])), el('time', '', day(d.day))))
      decisions.more.textContent = task.decisions.length ? `${task.decisions.length}` : ''
      decisions.fill(task.decisions.length ? el('ul', 'some', ...taken().slice(0, SHOWN)) : el('p', 'quiet', 'None yet'))
      swap(all, el('ul', '', ...(task.decisions.length ? taken() : [el('li', 'quiet', 'None yet')])))
    },
  }
}
