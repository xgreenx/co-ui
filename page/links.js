// Each address leads out of a place once.

/** Leaves of the links to one address the button and the line of its pull request, or else the one with words of its own, or else the first, and the words of the others. @param {HTMLElement} place */
export function single(place) {
  /** @type {Map<string, HTMLAnchorElement[]>} */
  const all = new Map()
  for (const link of /** @type {NodeListOf<HTMLAnchorElement>} */ (place.querySelectorAll('a[href]'))) all.set(link.href, [...(all.get(link.href) ?? []), link])
  for (const links of all.values()) {
    const own = links.filter((link) => link.matches('.button, .request > a'))
    const kept = own.length ? own : [links.find((link) => !link.href.endsWith(link.textContent ?? '')) ?? links[0]]
    for (const link of links) if (!kept.includes(link)) link.replaceWith(...link.childNodes)
  }
  return place
}
