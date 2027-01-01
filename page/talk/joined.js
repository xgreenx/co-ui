// Parts of a list that is read from its newest entry on, put together.

/** @import { Past, Talk } from '../answers.js' */

/** The newest answer over what is held: what is older than its last entry stays. @param {Talk} fresh @param {Talk} held @returns {Talk} */
export function joined(fresh, held) {
  const last = fresh.entries.at(-1)?.place
  const at = held.entries.findIndex(({ place }) => place === last)
  const news = new Set(fresh.entries.map(({ place }) => place))
  // The last one may be new here itself. Where both hold none, some between them may be missing.
  const older = at >= 0 ? held.entries.slice(at + 1) : last !== undefined && held.entries.some(({ place }) => news.has(place)) ? held.entries.filter(({ place }) => place < last) : []
  if (!older.length) return fresh
  // The two may count the same one, and the window says only whether there are any.
  return { ...fresh, entries: [...fresh.entries, ...older], next: held.next, hidden: Math.max(fresh.hidden, held.hidden) }
}

/** Whether nothing is missing between the newest entries that are held and an older part. @param {Talk} held @param {Talk} part */
export function meets(held, part) {
  const [first, last] = [part.entries[0]?.place, held.entries.at(-1)?.place]
  return held.next === null || (first !== undefined && last !== undefined && first >= last)
}

/** Whether a part goes on after the newest entry that is held, which is behind then. @param {Talk} held @param {Talk} part */
export const ahead = (held, part) => (part.entries[0]?.place ?? '') > (held.entries[0]?.place ?? '')

/**
 * What is held with an earlier part behind it, unless its end has moved since `before`, below which that part was read.
 * @template {Past | Talk} T
 * @param {T} held @param {string} before @param {T} part @returns {T}
 */
export function deeper(held, before, part) {
  if (held.next !== before) return held
  return { ...held, entries: [...held.entries, ...part.entries], next: part.next, hidden: held.hidden + part.hidden }
}
