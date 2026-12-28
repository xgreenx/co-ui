// Draws a list anew without touching what stays in it.

/**
 * Makes `nodes` the children of `place`, in their order. Those that leave go first, so a node that is there already and
 * keeps its order is not touched: a marked text, the keyboard and a press on it outlive the read.
 * @param {HTMLElement} place @param {Element[]} nodes
 */
export function settle(place, nodes) {
  const kept = new Set(nodes)
  for (const child of [...place.children]) if (!kept.has(child)) child.remove()
  nodes.forEach((node, i) => {
    const here = place.children[i]
    if (here !== node) place.insertBefore(node, here ?? null)
  })
}
