// Numbers that look thrown but are the same each time.

/**
 * A number of an id's own, the same on every device, so that what it places keeps its place.
 * @param {string} id @param {number} start @param {number} most the number stays under it
 */
export const seed = (id, start, most) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % most, start)

/** @param {number} seed @returns {() => number} from 0 to 1 */
export function numbers(seed) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}
