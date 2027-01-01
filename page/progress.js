// How far an epic is, in words: what of it is done, and the longest chain of its open pieces. The table and the card say
// both alike.

import { some } from './parts.js'

/** @import { LongestChain, Task } from './answers.js' */

/** Minutes as co writes them: `0 min`, `1 h`, `10 h 5 min`. @param {number} minutes */
export const lasting = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`)

/** The points of so many pieces, `without` of which say none, so that there are more; nothing where no piece says any. @param {number} pieces @param {number} [points] @param {number} [without] */
export const worth = (pieces, points = 0, without = pieces) => (pieces <= without ? '' : without ? `, ${points}+ points` : `, ${some(points, 'point')}`)

/** The pieces that are done, with their points. @param {Partial<Pick<Task, 'filled' | 'points'>>} epic */
export function finished({ filled, points }) {
  const done = filled?.done ?? 0
  return `${done} done${worth(done, points?.done, points?.done_without)}`
}

/** The time of a chain: at least so much where a piece has none; nothing where no piece has one. @param {LongestChain} chain */
export const chainTime = ({ minutes, without }) => (minutes ? `${without ? 'at least ' : ''}${lasting(minutes)}` : '')

/**
 * The longest chain of an epic's open pieces in a sentence, and how many never begin; nothing from an older co, or where
 * no piece is open.
 * @param {LongestChain | null | undefined} chain
 */
export function chained(chain) {
  if (!chain) return ''
  const { pieces, elsewhere, stuck } = chain
  const time = chainTime(chain) || 'no time known without points'
  return [
    ...(pieces ? [`Longest chain: ${some(pieces, 'piece')}${elsewhere ? `, ${elsewhere} of other epics` : ''}, ${time}`] : []),
    ...(stuck ? [`${some(stuck, 'piece')} can never begin: the plan has to change`] : []),
  ].join('. ')
}
