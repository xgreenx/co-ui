// Once the server has other files the page loads itself anew where nothing is lost by it; else a line offers it.

import { button, el } from './dom.js'
import { lifted } from './finger.js'

/** Each says whether it holds something of his that a load would take: words, or a press on its way. @type {(() => boolean)[]} */
const keepers = []
/** @param {() => boolean} keeper */
export const keeps = (keeper) => void keepers.push(keeper)

/** Each says whether he has another sight before him than a load would give. @type {(() => boolean)[]} */
const sights = []
/** @param {() => boolean} sight */
export const looks = (sight) => void sights.push(sight)

/** Whether a load would take his words. */
const loses = () => !!document.activeElement?.matches('input, textarea, select') || keepers.some((keeps) => keeps())

/** Whether he is at something: a press lasts, his keys stand on something, or something is open, marked or scrolled. */
const busy = () =>
  !!lifted() || !!document.querySelector('dialog[open], :popover-open, main details[open], main :focus-visible') || getSelection()?.isCollapsed === false
  || scrollY > 0 || [...document.querySelectorAll('main, main *')].some((one) => one.scrollTop > 0) || sights.some((looks) => looks())

/** @returns {() => void} hears that the server has other files */
export function fresh() {
  let old = false
  const free = () => !loses() && !busy()
  const line = el('p', 'newer')
  line.role = 'status'
  const load = button('Load it', () => {
    if (!loses() || 'told' in line.dataset) return location.reload()
    line.dataset.told = ''
    line.replaceChildren('What you typed or pressed is not sent yet, and a load would lose it. ', load)
  })
  return () => {
    if (old) return
    old = true
    if (free()) return location.reload()
    line.replaceChildren('A newer page is here. ', load)
    document.body.append(line)
    // Nobody sees it come then.
    document.addEventListener('visibilitychange', () => document.hidden && free() && location.reload())
  }
}
