// A picture of a talk, large: as wide as the window lets it be, and one scrolls through what is longer.

import { el, style } from './dom.js'
import { inSight } from './say/words.js'
import { bytes } from './source.js'

/** @import { Attached } from './answers.js' */

// The style comes with the script: a picture is never shown without it.
await style('viewer.css')

/** Opens the picture over the page. @param {Attached} file */
export function view({ sum, name }) {
  const place = el('dialog', 'viewer')
  place.ariaLabel = name
  const save = el('a', 'button', 'Save')
  save.href = `/files/${sum}`
  save.download = name
  const shut = el('button', 'button', 'Close')
  shut.type = 'button'
  shut.addEventListener('click', () => place.close())
  const picture = el('div', 'picture', el('p', 'quiet', 'One moment\u2026'))
  // The arrow keys scroll what has the focus.
  picture.tabIndex = 0
  place.append(el('div', 'line', el('strong', 'name', ...inSight(name)), save, shut), picture)
  place.addEventListener('click', ({ target }) => {
    if (target === place) place.close()
  })
  place.addEventListener('close', () => place.remove())
  document.body.append(place)
  place.showModal()
  picture.focus()
  const none = () => picture.replaceChildren(el('p', 'quiet', 'It can\u2019t be shown now.'))
  void bytes(sum).then((found) => {
    const shown = el('img', '')
    shown.alt = name
    const free = () => URL.revokeObjectURL(shown.src)
    shown.addEventListener('load', free)
    shown.addEventListener('error', () => (free(), none()))
    shown.src = URL.createObjectURL(found)
    picture.replaceChildren(shown)
  }, none)
}
