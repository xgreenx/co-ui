// The words over the space: HTML, so they stay sharp and keep their size at every depth. The first put wins its place;
// one that finds none is not seen, but the keyboard still reaches it.

/**
 * @typedef {{ x: number, y: number, right: number, bottom: number }} Box
 * @typedef {{ x: number, y: number, up: number, side: number }} Spot up: how much of the words stands above it;
 *   side: -1 left of it, 0 round it, 1 right of it
 * @typedef {{ element: HTMLElement, spots: Spot[], always?: boolean, whole?: boolean, gives?: boolean }} Title always: with
 *   no free place it stands at the first; whole: the words stand in full, where they are cut else; gives: its second line
 *   goes where it finds no free place with it
 */

export function titles() {
  /** @type {WeakMap<HTMLElement, { said: string, sizes: Record<string, { w: number, h: number }>, seen?: boolean, side?: number, x?: number, y?: number }>} */
  const known = new WeakMap()

  /** What is known of it, its sizes for as long as it says the same. @param {HTMLElement} element */
  function entry(element) {
    const said = element.textContent
    let one = known.get(element)
    if (one?.said !== said) {
      one = { ...one, said, sizes: {} }
      known.set(element, one)
    }
    return one
  }

  /** @param {HTMLElement} element @param {boolean} whole @param {boolean} [brief] without its second line */
  function measured(element, whole, brief = false) {
    const one = entry(element)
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
    // What stands nowhere has no size to ask for: each asked for may lay the page out anew.
    const sizes = all.map(({ element, spots, whole = false }) => (spots.length ? measured(element, whole) : { one: entry(element), size: { w: 0, h: 0 } }))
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
      const first = always ? 0 : -1
      const side = fits(boxes[before]) ? before : boxes.findIndex(fits)
      const found = boxes[side < 0 ? first : side]
      one.side = found && Math.max(side, 0)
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

/** @param {Box} box @param {Box[]} others */
export const free = (box, others) =>
  others.every((other) => box.right < other.x || box.x > other.right || box.bottom < other.y || box.y > other.bottom)
