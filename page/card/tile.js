// What every tile of the card is made of: its sign, its button, its page's title, and the pieces that stand on it.

import { el, swap } from '../dom.js'
import { svg } from '../svg.js'

/** So many lines a tile holds at most; a small one shows fewer. */
export const SHOWN = 6

const ICONS = {
  drop: 'M12 3.5s6.2 6.6 6.2 10.8a6.2 6.2 0 0 1-12.4 0C5.8 10.1 12 3.5 12 3.5zM12 17.2a3 3 0 0 0 3-3',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  status: 'M12 3.5c3.500 2.300 5 5.500 5 9.500l-2.500 3h-5L7 13c0-4 1.500-7.200 5-9.500zM12 9v.01M9.500 19l-1 2M14.500 19l1 2',
  needs: 'M12 5v8M12 18v.01',
  landed: 'M5 12.500l4.500 4.500L19 7.500',
  decisions: 'M4 6.500A2.500 2.500 0 016.500 4h11A2.500 2.500 0 0120 6.500v7a2.500 2.500 0 01-2.500 2.500H11l-5 4v-4.100M8.500 10l2.500 2.500 4.500-4.500',
  spec: 'M4 6.500l1.500 1.500L8 5.500M4 12.500l1.500 1.500L8 11.500M11.500 7H20M11.500 13H20M11.500 19H20M5.500 19v.01',
  parts: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  team: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.500a3.500 3.500 0 010 6M18 14.500c2 .8 3.200 2.700 3.500 5.500',
  chat: 'M4 6.500A2.500 2.500 0 016.500 4h11A2.500 2.500 0 0120 6.500v7a2.500 2.500 0 01-2.500 2.500H11l-5 4v-4.100A2.500 2.500 0 014 13.500z',
}
/** @typedef {'status' | 'needs' | 'decisions' | 'spec' | 'parts' | 'team' | 'chat'} Name */
/** @type {Record<Name, string>} */
export const TITLES = { status: 'Status', needs: 'Waits for you', decisions: 'Your decisions', spec: 'Features', parts: 'Pieces', team: 'Team', chat: 'Chat' }

/** @param {keyof typeof ICONS} name */
export const icon = (name) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }))

/** @param {string} className @param {string} label @param {() => void} press @param {...Node} children */
export function button(className, label, press, ...children) {
  const made = el('button', className, ...children)
  made.type = 'button'
  made.ariaLabel = label
  made.addEventListener('click', press)
  return made
}

/** The light that runs around the edge of a tile where something is at work. */
export const edge = () => {
  const run = () => el('span', 'edge', el('i', ''))
  const all = el('span', 'runs', el('span', 'soft', run()), run())
  all.ariaHidden = 'true'
  return all
}

/** How much of the task is done, as a ring. */
export function ring() {
  const share = svg('circle', { cx: 24, cy: 24, r: 20, pathLength: 100, class: 'share' })
  const words = el('span', '')
  const place = el('div', 'ring', svg('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' }, svg('circle', { cx: 24, cy: 24, r: 20 }), share), words)
  return {
    place,
    /** @param {number} part from 0 to 1 */
    fill(part) {
      share.setAttribute('stroke-dasharray', `${part * 100} 100`)
      words.textContent = `${Math.floor(part * 100)}%`
    },
  }
}

/** A tile: its title, what stands on it, and a press on it that opens its page. @param {Name} name @param {(name: Name) => void} open */
export function tile(name, open) {
  const opener = button('open', `Open ${TITLES[name]}`, () => open(name))
  const label = el('span', '', TITLES[name])
  const more = el('em', '')
  const body = el('div', 'body')
  const aside = el('span', 'aside')
  const head = el('div', 'what', icon(name), label, more, aside)
  const place = el('section', `tile glass ${name}`, opener, head, body)
  return {
    place,
    opener,
    /** Its sign and its title. @param {keyof typeof ICONS} sign @param {string} title */
    call(sign, title) {
      if (label.textContent === title) return
      label.textContent = title
      head.firstChild?.replaceWith(icon(sign))
    },
    more,
    /** What can be pressed beside its title. */
    aside,
    body,
    /** @param {...(Node | string)} lines */
    fill(...lines) {
      swap(body, el('div', '', ...lines))
    },
  }
}

/** A part under its title, which is gone while nothing stands in it. @param {string} title @param {string} name */
export function part(title, name) {
  const body = el('div', '')
  const place = el('section', name, el('h3', '', title), body)
  return {
    place,
    /** @param {HTMLElement[]} lines */
    fill(lines) {
      place.hidden = !lines.length
      swap(body, el('div', '', ...lines))
    },
  }
}

/** Lines behind a click, which stay open when they change. */
export function fold() {
  const title = el('summary', '')
  const body = el('div', '')
  const place = el('details', '', title, body)
  return {
    place,
    /** @param {string} words @param {HTMLElement[]} lines */
    fill(words, lines) {
      place.hidden = !lines.length
      title.textContent = words
      swap(body, el('div', '', ...lines), title)
    },
  }
}
