// What the window of the view holds for the space: the way back to the whole of it, the way to the table, the colours of the sky and the sun, one
// press for a surprise, a change by itself, and the decisions as stars.

import { el } from '../../dom.js'
import { chosen, keep, SKIES, SUNS } from './colours.js'
import { passes } from './tint.js'

/** @import { Chooser } from '../look.js' */
/** @import { Colour, Colours } from './colours.js' */

/** Seconds between two changes by itself, and how long one of those and one by hand takes. */
const EVERY = 120
const SLOW = 6
const QUICK = 1.5

/** A colour in linear light as the screen's. @param {Colour} colour */
const css = (colour) => `rgb(${colour.map((part) => Math.round(255 * Math.min(part, 1) ** (1 / 2.2))).join(' ')})`

/** The sun's light as its rim shows it. @param {Colour} light @returns {Colour} */
const deep = ([red, mid, blue]) => [red ** 3, mid ** 3, blue ** 3]

/** @template {string} K @param {Record<K, unknown>} all @param {K} but @returns {K} */
function other(all, but) {
  const rest = /** @type {K[]} */ (Object.keys(all)).filter((id) => id !== but)
  return rest[Math.floor(Math.random() * rest.length)]
}

/** @param {HTMLElement} place @param {() => void} whole @param {() => void} changed called for a press that changes the colours @returns {Chooser} */
export function chooser(place, whole, changed) {
  let now = chosen()
  let seconds = 0
  /** @type {{ to: ReturnType<typeof passes>, start: number, takes: number } | undefined} */
  let pass
  let next = EVERY
  /** @type {[button: HTMLButtonElement, on: () => boolean][]} */
  const marks = []
  const mark = () => marks.forEach(([button, on]) => (button.ariaPressed = `${on()}`))

  /** @param {Partial<Colours>} what @param {number} takes */
  function choose(what, takes) {
    now = { ...now, ...what }
    keep(now)
    mark()
    next = seconds + EVERY
    if (!what.sky && !what.sun) return
    pass = { to: passes(now), start: seconds, takes }
    // One by itself is no touch of the owner's: it goes with the pictures there are, and the space comes to rest.
    if (takes === QUICK) changed()
  }
  const surprise = (takes = QUICK) => choose({ sky: other(SKIES, now.sky), sun: other(SUNS, now.sun) }, takes)

  /** @param {string} words @param {() => void} press @param {() => boolean} [on] */
  function button(words, press, on) {
    const one = el('button', 'button', words)
    one.type = 'button'
    one.addEventListener('click', press)
    if (on) marks.push([one, on])
    return one
  }
  /** @template {string} K @param {string} title @param {Record<K, { name: string }>} all @param {(id: K) => string} paint @param {'sky' | 'sun'} part */
  function row(title, all, paint, part) {
    const buttons = /** @type {K[]} */ (Object.keys(all)).map((id) => {
      const one = button('', () => choose({ [part]: id }, QUICK), () => now[part] === id)
      const dot = el('i', '')
      dot.style.background = paint(id)
      one.append(dot, el('span', '', all[id].name))
      return one
    })
    const group = el('div', 'colours', el('h2', '', title), ...buttons)
    group.role = 'group'
    group.ariaLabel = title
    return group
  }

  const table = el('a', 'button', 'Table')
  table.href = '/table.html'
  /** All of it, in its order. */
  const entries = [
    button('Whole space', whole),
    button('Surprise me', () => surprise()),
    row('Sky', SKIES, (id) => `linear-gradient(135deg, ${[3, 2, 5].map((i) => css(SKIES[id].tones[i])).join(', ')})`, 'sky'),
    row('Sun', SUNS, (id) => `radial-gradient(#fff 10%, ${css(deep(SUNS[id].light))} 80%)`, 'sun'),
    button('Change by itself', () => choose({ self: !now.self }, QUICK), () => now.self),
    button('Decisions as stars', () => { choose({ decisions: !now.decisions }, QUICK); changed() }, () => now.decisions),
    button('Notes as crystals', () => { choose({ crystals: !now.crystals }, QUICK); changed() }, () => now.crystals),
    // Last, in the place that the two columns leave free beside the notes.
    table,
  ]
  mark()
  place.append(...entries)

  return {
    decisions: () => now.decisions,
    crystals: () => now.crystals,
    step(dt, still) {
      seconds += dt
      // Where the browser asks for less motion, colours change by a press alone.
      if (now.self && !still && seconds >= next) surprise(SLOW)
      if (!pass) return false
      const share = still ? 1 : Math.min(1, (seconds - pass.start) / pass.takes)
      pass.to(share)
      const byHand = pass.takes === QUICK
      if (share === 1) pass = undefined
      return !!pass && byHand
    },
    close() {
      // The colours outlive the space: they arrive where they were going.
      pass?.to(1)
      entries.forEach((one) => one.remove())
    },
  }
}
