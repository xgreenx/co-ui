// Buffers for as many things as there are to draw.

/** @import { BufferAttribute, BufferGeometry } from 'three' */

/** So many have room at first. */
const FIRST = 1024

/**
 * The buffers of `geometry`, which double until all have room.
 * @template {Record<string, BufferAttribute>} Buffers
 * @param {BufferGeometry} geometry @param {(many: number) => Buffers} made buffers with room for so many, by their names in the shader
 */
export function room(geometry, made) {
  let many = FIRST
  let buffers = made(many)
  const put = () => {
    for (const [name, one] of Object.entries(buffers)) geometry.setAttribute(name, one)
  }
  put()
  /** @param {number} all @returns {Buffers} */
  return (all) => {
    if (all <= many) return buffers
    while (many < all) many *= 2
    // The graphics card lets go of the small ones only with the geometry, which also remembers how many it can draw.
    geometry.dispose()
    buffers = made(many)
    put()
    return buffers
  }
}
