// The bar under a card, which leads from one question that waits to the next and back.

import { el } from './dom.js'
import { REST } from './needs.js'

/** @import { Stop } from './needs.js' */

/** @param {string} label @param {string} sign @param {() => void} press */
function arrow(label, sign, press) {
  const made = el('button', 'button', sign)
  made.type = 'button'
  made.ariaLabel = label
  made.addEventListener('click', press)
  return made
}

/** The bar under a card. @param {(to: Stop) => void} go */
export function walk(go) {
  /** @type {Stop[]} */
  let all = []
  /** Where the one that stands is among them. */
  let at = 0
  /** @param {number} step */
  const to = (step) => all[(at + step + all.length) % all.length]
  const words = el('p', '')
  words.role = 'status'
  const back = arrow('The one before', '‹', () => go(to(-1)))
  const next = arrow('The next one', '›', () => go(to(1)))
  const place = el('nav', 'walk', back, words, next)
  place.ariaLabel = 'What waits for you'
  place.hidden = true
  return {
    place,
    /** @param {Stop[]} left the questions that wait @param {string} here the card that stands @param {string} [key] the question on it */
    show(left, here, key) {
      const own = left.findIndex((one) => one.at === here)
      const waits = left.findIndex((one) => one.at === here && one.key === key)
      // One that was answered just now keeps its place until the next one comes.
      const before = all[at]?.at === here ? at : 0
      at = waits < 0 ? (own < 0 ? Math.min(before, left.length) : own) : waits
      all = waits < 0 ? left.toSpliced(at, 0, { at: here, key, many: 0 }) : left
      const many = (/** @type {Stop[]} */ some) => some.reduce((sum, one) => sum + one.many, 0)
      const [first, last] = [many(all.slice(0, at)) + 1, many(all.slice(0, at + 1))]
      const count = last < first ? '' : `${first < last ? `${first} to ${last}` : last} of ${many(all)}`
      words.textContent = waits < 0 ? 'Done' : here === REST ? ['Without a task', count].filter(Boolean).join(', ') : count
      back.disabled = next.disabled = all.length < 2
      place.hidden = false
    },
    /** The first question on the card after this one, or on the one before it; none past the ends. @param {1 | -1} way @returns {Stop | undefined} */
    step(way) {
      const { at: here } = all[at] ?? {}
      const other = way > 0 ? all.slice(at + 1).find((one) => one.at !== here) : all.slice(0, at).findLast((one) => one.at !== here)
      return other && all.find((one) => one.at === other.at)
    },
    /** The next one on another card, if one waits. */
    after: () => [...all.slice(at), ...all.slice(0, at)].find((one) => one.at !== all[at].at),
    hide() {
      place.hidden = true
      all = []
      at = 0
    },
  }
}
