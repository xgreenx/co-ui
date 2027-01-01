// Who reads what is written in a talk: the line at its field, and the piece that a comment there is about.

import { nameOf } from '../named.js'

/** @import { Reads } from '../answers.js' */

/** Why nobody at a piece is asked, where that is not plain; a later `co` may give other reasons. @type {Partial<Record<string, string>>} */
const WHY = {
  over: 'This piece is over.',
  closed: 'This task is closed.',
  no_piece: 'This piece is not in the plan.',
  other_program: 'Whoever has this piece can’t be asked here.',
}

/** Who will read a comment; empty where nothing says so. @param {Reads | null | undefined} goes */
export function readBy(goes) {
  if (goes?.is === 'piece') {
    const by = goes.by && nameOf(goes.by)
    if (goes.works) return `${by ?? 'A member'} works on it`
    return by ? `${by} has it and is called back` : 'Waits, nobody works on it'
  }
  if (goes?.is !== 'member') return ''
  const why = WHY[goes.why]
  return `${why ? `${why} ` : ''}${goes.lead ? nameOf(goes.lead) : `The ${nameOf('manager')}`} answers here`
}

/** The row that a comment on all of `task` is about: that of its single piece, whose key names it. @param {Reads | null | undefined} goes @param {string} task */
export function rowIn(goes, task) {
  const key = (goes?.is === 'piece' && goes.key) || ''
  const at = `/work/${task}/`
  return key.includes(at) ? key.slice(key.indexOf(at) + at.length) : undefined
}
