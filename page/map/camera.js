// Limits and turns, as numbers.

/** @typedef {{ x: number, y: number }} Point */

/**
 * @param {number} value
 * @param {number} least
 * @param {number} most
 */
export const within = (value, least, most) => Math.min(most, Math.max(least, value))

/** The shorter way round from one angle to another. @param {number} from @param {number} to */
export function turnTo(from, to) {
  const round = 2 * Math.PI
  return ((((to - from + Math.PI) % round) + round) % round) - Math.PI
}
