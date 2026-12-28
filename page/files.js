// The files of what was said: a picture in its place, any other by its name and size.

import { el } from './dom.js'
import { inSight } from './say/words.js'
import { bytes } from './send.js'

/** @import { Attached } from './answers.js' */

/** The kinds that every browser shows as a picture. */
export const PICTURES = ['png', 'jpeg', 'webp', 'gif']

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

/** A picture from its bytes; `none` runs where they are none. @param {Blob} found @param {string} name @param {() => void} none */
export function picture(found, name, none) {
  const shown = el('img', '')
  shown.alt = name
  const free = () => URL.revokeObjectURL(shown.src)
  shown.addEventListener('load', free)
  shown.addEventListener('error', () => (free(), none()))
  shown.src = URL.createObjectURL(found)
  return shown
}

/** Whether the viewer is on its way for a picture that was pressed. */
let opening = false

/** @param {Attached} file */
function one(file) {
  const { sum, name, kind, size: length } = file
  const link = el('a', '')
  link.href = `/files/${sum}`
  link.rel = 'noreferrer'
  const named = [el('span', 'name', ...inSight(name)), el('small', 'quiet', size(length))]
  if (!PICTURES.includes(kind)) {
    link.append(...named)
    // The browser shows a text and a PDF, each in a tab of its own; Chrome on Android only saves a PDF.
    if (kind === 'text' || (kind === 'pdf' && navigator.pdfViewerEnabled)) {
      link.target = '_blank'
      return el('li', '', link, save(sum, name))
    }
    link.download = name
    const told = el('small', 'quiet')
    told.setAttribute('role', 'status')
    link.addEventListener('click', () => (told.textContent = 'Goes to your downloads'))
    return el('li', '', link, told)
  }
  /** Its bytes, read once for the line and the viewer; again where they did not come. @type {Promise<Blob> | undefined} */
  let read
  const load = () => (read ??= bytes(sum).catch((error) => {
    read = undefined
    throw error
  }))
  link.target = '_blank'
  link.className = 'picture'
  link.ariaLabel = name
  link.addEventListener('click', (event) => {
    // With one of these keys the browser opens a tab, a window or saves it.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    // Safari gives a link that was pressed no focus, and the viewer gives it back where it was.
    link.focus({ preventScroll: true })
    // The click acts, so the second of two quick ones must not open it once more.
    if (opening) return
    opening = true
    void import('./viewer.js')
      .then(({ view }) => view(file, load), () => open(link.href, '_blank', 'noreferrer'))
      .finally(() => (opening = false))
  })
  seen(link, async () => {
    const none = () => {
      link.className = ''
      link.replaceChildren(...named)
    }
    const found = await load().catch(() => null)
    if (found) link.append(picture(found, name, none))
    else none()
  })
  return el('li', '', link)
}

/** The pictures first, then the others. @param {Attached[]} files */
export function attached(files) {
  const { pictures = [], others = [] } = Object.groupBy(files, ({ kind }) => (PICTURES.includes(kind) ? 'pictures' : 'others'))
  return [pictures, others].filter((some) => some.length).map((some) => el('ul', 'files', ...some.map(one)))
}
