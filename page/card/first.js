// The tile that waits on the owner: one question at a time, answered where it stands.

import { SETTLES, el, ending, swap } from '../dom.js'
import { still } from '../still.js'
import { opens } from '../waiting.js'
import { pressed } from './asks.js'
import { TITLES } from './tile.js'

/** @import { buttons } from '../press.js' */
/** @import { ways } from '../say/ways.js' */
/** @import { Wait } from '../waiting.js' */
/** @import { tile } from './tile.js' */

/** How long an answered question shows what became of it before the next one comes, ms. */
export const STAYS = 1_600

/** The tile that waits on the owner: one question at a time, answered where it stands. @param {ReturnType<typeof tile>} one @param {HTMLElement} home @param {ReturnType<typeof buttons>} acts @param {ReturnType<typeof ways>} says @param {() => void} turned @param {() => boolean} talks whether the chat stands over it: until it closes, the question stays the one that the chat stands at */
export function urgent(one, home, acts, says, turned, talks) {
  const what = el('p', 'say')
  const why = el('p', 'why')
  const act = el('div', 'acts')
  const read = el('button', 'button read', 'Read it all')
  read.type = 'button'
  read.addEventListener('click', () => one.opener.click())
  one.body.replaceChildren(what, why, act, read)
  /** @type {Wait[]} */
  let own = []
  const settle = still([act, one.aside])
  /** The key of the one that stands here. @type {string | undefined} */
  let at
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let next
  /** @param {Wait | undefined} wait */
  const open = (wait) => !!wait && opens(acts, says)(wait)

  /** The next open one takes the place, or the one named, and no press for a moment. @param {string} [key] */
  function turn(key) {
    clearTimeout(next)
    next = undefined
    const wait = own.find((one) => (key === undefined ? open(one) : one.key === key))
    if (!wait || wait.key === at) return
    const before = at
    at = wait.key
    if (before) {
      if (act.contains(document.activeElement)) one.opener.focus({ preventScroll: true })
      act.inert = one.aside.inert = true
      setTimeout(() => { act.inert = one.aside.inert = false }, SETTLES)
      one.body.classList.remove('comes')
      void one.body.offsetWidth
      one.body.classList.add('comes')
    }
    draw()
  }

  /** Turns to one while the card stands. @param {string} [key] */
  function ask(key) {
    turn(key)
    turned()
  }

  function draw() {
    const wait = own.find(({ key }) => key === at)
    if (!wait) return
    const { link, recommend } = wait
    const drawn = pressed(acts, wait, true)
    what.textContent = wait.what
    why.textContent = wait.details?.why ?? ''
    const ways = says.wait(wait, 'tile', !!drawn)
    // The button of what is advised says so itself.
    const marked = ways.some((way) => way.querySelector('.advise'))
    const advice = recommend === null || marked || says.answered(wait) ? [] : [el('p', 'advice', `We advise: ${recommend}`)]
    // One whose press is on its way or over takes no answer.
    const still = open(wait) && !drawn?.some((part) => part.querySelector('.sent'))
    const answers = still || says.answered(wait)
    swap(act, el('div', '', ...(drawn ?? [...advice, ...(link ? ending(link) : [])]), ...(answers ? ways : [])), one.opener)
    swap(one.aside, el('span', '', ...(still ? says.later(wait, 'tile') : [])), one.opener)
    const more = own.filter((other) => other !== wait && open(other)).length
    one.more.textContent = more ? `${more} more` : ''
    one.place.classList.toggle('landed', !open(wait))
    if (open(wait)) one.call('needs', TITLES.needs)
    else one.call('landed', says.answered(wait) ? 'Answered' : 'You pressed')
    fit()
  }

  /**
   * Until the whole question and its answers have room, the steps give way, then the decisions, then why it is asked;
   * then the status and the decisions stand in one row. Then a question of more than a few lines stands without its
   * answers, cut only where it has no room: they are where one reads it whole. Beside a shorter one they scroll.
   */
  const fit = () => {
    for (const tight of ['', 'steps', 'decisions', 'words', 'beside', 'answers']) {
      home.dataset.tight = tight
      if (one.body.scrollHeight <= one.body.clientHeight) break
    }
    if (home.dataset.tight === 'answers') {
      what.style.removeProperty('--lines')
      const line = parseFloat(getComputedStyle(what).lineHeight)
      const over = one.body.scrollHeight - one.body.clientHeight
      if (what.scrollHeight < 3.5 * line) home.dataset.tight = 'beside'
      else if (over > 0) what.style.setProperty('--lines', `${Math.max(3, Math.floor((what.clientHeight - over) / line + 0.05))}`)
    }
    settle()
  }
  const sizes = new ResizeObserver(fit)
  // It shrinks or moves too when what stands beside it grows; and what grows inside it changes no size of its own.
  for (const part of [home, one.body, what, act, ...home.children]) sizes.observe(part)

  return {
    /** How many are still open. */
    left: () => own.filter(open).length,
    /** The key of the one that stands. */
    asks: () => at,
    ask,
    fit,
    /** @param {Wait[]} waits */
    show(waits) {
      own = waits
      one.place.hidden = !own.length
      const here = own.find(({ key }) => key === at)
      if (talks()) {
        clearTimeout(next)
        next = undefined
      } else if (!here) {
        clearTimeout(next)
        turn()
        // All of them were pressed before the card opened.
        if (!own.some(({ key }) => key === at)) at = own[0]?.key
      } else if (open(here)) {
        // It may be open again: he changes his answer.
        clearTimeout(next)
        next = undefined
      } else if (own.some(open)) next ??= setTimeout(() => {
        next = undefined
        if (!talks()) ask()
      }, STAYS)
      draw()
    },
    /** The chat closed: goes on from the question that stood meanwhile. */
    again() {
      if (!own.length) return
      this.show(own)
      turned()
    },
    clear() {
      clearTimeout(next)
      next = at = undefined
      own = []
      act.inert = one.aside.inert = false
      one.body.classList.remove('comes')
    },
  }
}
