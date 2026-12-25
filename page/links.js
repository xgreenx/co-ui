// Each address leads out of a place once.

/** Leaves of the links to one address the button, or else the one with words of its own, or else the first, and the words of the others. @param {HTMLElement} place */
export function single(place) {
  /** @type {Map<string, HTMLAnchorElement[]>} */
  const all = new Map()
  for (const link of /** @type {NodeListOf<HTMLAnchorElement>} */ (place.querySelectorAll('a[href]'))) all.set(link.href, [...(all.get(link.href) ?? []), link])
  for (const links of all.values()) {
    const kept = links.find((link) => link.matches('.button')) ?? links.find((link) => !link.href.endsWith(link.textContent ?? '')) ?? links[0]
    for (const link of links) if (link !== kept) link.replaceWith(...link.childNodes)
  }
  return place
}
