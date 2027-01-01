// The head of the card: whose it is, and how much of it is done.

import { called, el } from '../dom.js'
import { some } from '../parts.js'
import { chainTime } from '../progress.js'
import { ring } from './tile.js'

/** @import { Task } from '../answers.js' */
/** @import { Piece } from './piece.js' */

/** @param {HTMLElement} close its button */
export function heading(close) {
  const title = el('h2', '')
  title.id = 'card-title'
  title.tabIndex = -1
  const share = ring()
  const sub = el('p', 'quiet')
  return {
    title,
    place: el('div', 'top', share.place, el('div', '', title, sub), close),
    /** @param {Task} task */
    task(task) {
      const { filled, chain } = task
      const time = chain && chainTime(chain)
      title.textContent = called(task)
      share.place.hidden = !filled
      sub.textContent = filled ? `${filled.done} of ${filled.all} pieces done${time ? `, longest chain ${time}` : ''}` : ''
      if (filled) share.fill(filled.done / filled.all)
    },
    /** A piece; while the plan has none, its id alone. @param {Task} task @param {string} id @param {Piece | undefined} piece */
    piece(task, id, piece) {
      title.textContent = piece?.name ?? id
      share.place.hidden = true
      const of = `piece of ${called(task)}`
      // On a narrow card the end of a long name is cut, and not the points.
      sub.textContent = piece && piece.points !== null ? `${some(piece.points, 'point')}, a ${of}` : `A ${of}`
    },
  }
}
