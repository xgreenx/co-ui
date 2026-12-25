// The files of what was said: a picture in its place, any other by its name and size.

import { el } from './dom.js'
import { inSight } from './say/words.js'
import { bytes } from './source.js'

/** @import { Attached } from './answers.js' */

const PICTURES = ['png', 'jpeg', 'webp', 'gif']

/** @param {number} bytes */
export const size = (bytes) =>
  bytes < 1_000 ? `${bytes} bytes` : bytes < 1_000_000 ? `${Math.ceil(bytes / 1_000)} KB` : `${Math.ceil(bytes / 1_000_000)} MB`

/** Runs `then` once `place` comes into sight. @param {Element} place @param {() => void} then */
const seen = (place, then) =>
  new IntersectionObserver((all, sight) => {
    if (!all.some(({ isIntersecting }) => isIntersecting)) return
    sight.disconnect()
    then()
  }).observe(place)

/** @param {string} sum @param {string} name */
function save(sum, name) {
  const link = el('a', 'save', 'Save')
  link.href = `/files/${sum}`
  link.download = name
  link.ariaLabel = `Save ${name}`
  return link
}

/** @param {Attached} file */
function one(file) {
  const { sum, name, kind, size: length } = file
  const link = el('a', '')
  link.href = `/files/${sum}`
  link.target = '_blank'
  link.rel = 'noreferrer'
  const named = [el('span', 'name', ...inSight(name)), el('small', 'quiet', size(length))]
  if (!PICTURES.includes(kind)) {
    link.append(...named)
    if (kind === 'other') link.download = name
    // The browser shows a text and a PDF, each in a tab of its own.
    return kind === 'other' ? el('li', '', link) : el('li', '', link, save(sum, name))
  }
  link.className = 'picture'
  link.ariaLabel = name
  link.addEventListener('click', (event) => {
    // With one of these keys the browser opens a tab, a window or saves it.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    void import('./viewer.js').then(({ view }) => view(file), () => open(link.href, '_blank', 'noreferrer'))
  })
  seen(link, async () => {
    const shown = el('img', '')
    shown.alt = name
    const free = () => URL.revokeObjectURL(shown.src)
    const none = () => {
      link.className = ''
      link.replaceChildren(...named)
    }
    shown.addEventListener('load', free)
    shown.addEventListener('error', () => (free(), none()))
    const picture = await bytes(sum).catch(() => null)
    if (!picture) return none()
    shown.src = URL.createObjectURL(picture)
    link.append(shown)
  })
  return el('li', '', link)
}

/** The pictures first, then the others. @param {Attached[]} files */
export function attached(files) {
  const { pictures = [], others = [] } = Object.groupBy(files, ({ kind }) => (PICTURES.includes(kind) ? 'pictures' : 'others'))
  return [pictures, others].filter((some) => some.length).map((some) => el('ul', 'files', ...some.map(one)))
}
