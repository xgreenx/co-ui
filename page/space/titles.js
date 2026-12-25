// The words over the space: HTML, so they stay sharp and keep their size at every depth. The first put wins its place;
// one that finds none is not seen, but the keyboard still reaches it.

/**
 * @typedef {{ x: number, y: number, right: number, bottom: number }} Box
 * @typedef {{ x: number, y: number, up: number, side: number }} Spot up: how much of the words stands above it;
 *   side: -1 left of it, 0 round it, 1 right of it
 * @typedef {{ element: HTMLElement, spots: Spot[], always?: boolean, whole?: boolean, gives?: boolean }} Title always: with
 *   no free place it stands where it lies over the fewest others, at the first of those; whole: the words stand in full,
 *   where they are cut else; gives: its second line goes where it finds no free place with it
 */

export function titles() {
  /** @type {WeakMap<HTMLElement, { said: string, sizes: Record<string, { w: number, h: number }>, seen?: boolean, side?: number, x?: number, y?: number }>} */
  const known = new WeakMap()

  /** @param {HTMLElement} element @param {boolean} whole @param {boolean} [brief] without its second line */
  function measured(element, whole, brief = false) {
    const said = element.textContent
    let one = known.get(element)
    if (one?.said !== said) {
      one = { ...one, said, sizes: {} }
      known.set(element, one)
    }
    const kind = `${whole} ${brief}`
    if (!one.sizes[kind]?.w) {
      element.classList.toggle('space-brief', brief)
      // Whole pixels up: the room of a card must hold its last part of one.
      const { width, height } = element.getBoundingClientRect()
      one.sizes[kind] = { w: Math.ceil(width), h: Math.ceil(height) }
    }
    return { one, size: one.sizes[kind] }
  }

  /**
   * @param {Title[]} all
   * @param {Box[]} covered what lies over the space
   * @returns {Box[]} where words stand
   */
  return function place(all, covered) {
    /** @type {Box[]} */
    const taken = []
    const sizes = all.map(({ element, whole = false }) => measured(element, whole))
    all.forEach(({ element, spots, always = false, whole = false, gives = false }, i) => {
      const { one, size } = sizes[i]
      /** @param {{ w: number, h: number }} size */
      const placed = ({ w, h }) => spots.map(({ x, y, up, side }) => {
        const left = x + ((side - 1) * w) / 2
        const top = y - h * up
        return { x: left, y: top, right: left + w, bottom: top + h }
      })
      let boxes = placed(size)
      /** @param {Box | undefined} box */
      const fits = (box) => !!box && free(box, taken) && free(box, covered)
      const brief = gives && !boxes.some(fits)
      if (brief) boxes = placed(measured(element, whole, true).size)
      element.classList.toggle('space-brief', brief)
      // It keeps its side while that stays free, so words do not jump about.
      const before = one.side ?? 0
      const open = fits(boxes[before]) ? before : boxes.findIndex(fits)
      const side = open < 0 && always ? least(boxes, covered, taken) : open
      const found = boxes[side]
      one.side = found && side
      if (one.seen !== !!found) {
        one.seen = !!found
        element.classList.toggle('space-unseen', !found)
      }
      if (!found) return
      taken.push(found)
      const x = Math.round(found.x * 4) / 4
      const y = Math.round(found.y * 4) / 4
      if (x === one.x && y === one.y) return
      one.x = x
      one.y = y
      element.style.transform = `translate(${x}px, ${y}px)`
    })
    return taken
  }
}

/** @param {Box} box @param {Box} other */
const apart = (box, other) => box.right < other.x || box.x > other.right || box.bottom < other.y || box.y > other.bottom

/** @param {Box} box @param {Box[]} others */
export const free = (box, others) => others.every((other) => apart(box, other))

/**
 * Which of `boxes` lies under the least of what covers the space, and among those over the fewest words and signs.
 * @param {Box[]} boxes @param {Box[]} covered @param {Box[]} taken
 */
function least(boxes, covered, taken) {
  /** @param {Box} box @param {Box[]} others */
  const met = (box, others) => others.filter((other) => !apart(box, other)).length
  const lies = boxes.map((box) => met(box, covered) * (taken.length + 1) + met(box, taken))
  return lies.indexOf(Math.min(...lies))
}
