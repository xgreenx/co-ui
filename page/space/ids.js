// How a planet names the task or the piece that it stands for, which the address of a card carries too.

/** What stands between a task's id and its piece's in the id of a planet. */
const OF = '/'

/** The id of a piece's planet, which its address carries too. @param {string} task @param {string} piece */
export const planetOf = (task, piece) => `${task}${OF}${piece}`

/** The task and the piece that a planet inside stands for. @param {string} id */
export function pieceOf(id) {
  const at = id.indexOf(OF)
  return at < 0 ? undefined : { task: id.slice(0, at), piece: id.slice(at + OF.length) }
}

/**
 * What a planet stands for, as a word names it. A row's name is one word: a piece without one, numbered in two, is told as
 * its task.
 * @param {string} id @returns {{ task: string, row?: string }}
 */
export function placeOf(id) {
  const at = pieceOf(id)
  if (!at) return { task: id }
  return at.piece.includes(' ') ? { task: at.task } : { task: at.task, row: at.piece }
}

/**
 * The same as a chat, a question and a decision name it: the second row of a word, `Menu~2`, by that word alone. What
 * changes a piece names it by `placeOf`, else it would change the first one of the word.
 * @param {string} id @returns {{ task: string, row?: string }}
 */
export function talkOf(id) {
  const { task, row } = placeOf(id)
  return row === undefined ? { task } : { task, row: row.replace(/~\d+$/, '') }
}
