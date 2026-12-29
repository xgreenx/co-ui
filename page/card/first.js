// The tile that waits on the owner: one question at a time, answered where it stands.

import { SETTLES, el, plainButton, swap } from '../dom.js'
import { ends } from '../request.js'
import { holds, still } from '../still.js'
import { opens } from '../waiting.js'
import { pressed } from './asks.js'
import { TITLES } from './tile.js'

/** @import { buttons } from '../press.js' */
/** @import { ways } from '../say/ways.js' */
/** @import { Wait } from '../waiting.js' */
/** @import { tile } from './tile.js' */

/** The tile that waits on the owner: one question at a time, answered where it stands. @param {ReturnType<typeof tile>} one @param {HTMLElement} home @param {ReturnType<typeof buttons>} acts @param {ReturnType<typeof ways>} says @param {() => void} turned @param {() => (() => void) | undefined} on the way to a question on another card, where one waits */
export function urgent(one, home, acts, says, turned, on) {
  const what = el('p', 'say')
  const why = el('p', 'why')
  const act = el('div', 'acts')
  const read = plainButton('button read', () => one.opener.click(), 'Read it all')
  one.body.replaceChildren(what, why, act, read)
  /** @type {Wait[]} */
  let own = []
  const settle = still([act, one.aside])
  /** The key of the one that stands here. @type {string | undefined} */
  let at
  /** That one as it was read last: it stays when it is over. @type {Wait | undefined} */
  let stood
  /** @param {Wait | undefined} wait */
  const open = (wait) => !!wait && opens(acts, says)(wait)

  /** The next open one takes the place, or the one named, and no press for a moment. @param {string} [key] */
  function turn(key) {
    const wait = own.find((one) => (key === undefined ? open(one) : one.key === key))
    if (!wait || wait === stood) return
    const before = at
    at = wait.key
    stood = wait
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

  const more = () => own.filter((other) => other !== stood && open(other)).length

  /** By his own press alone: a question that came by itself would lie under the hand that answered the one before. */
  function next() {
    const it = plainButton('button', () => (more() ? ask() : on()?.()), 'Next question')
    it.dataset.opens = ''
    return it
  }

  function draw() {
    const wait = stood
    if (!wait) return
    const { recommend } = wait
    const over = !own.includes(wait)
    const drawn = over ? undefined : pressed(acts, wait, true)
    what.textContent = wait.what
    why.textContent = wait.details?.why ?? ''
    const said = says.answered(wait)
    const ways = over && !said ? [el('p', 'given', 'It no longer waits for you.')] : says.wait(wait, 'tile', !!drawn)
    // The button of what is advised says so itself.
    const marked = ways.some((way) => way.querySelector('.advise'))
    const advice = recommend === null || marked || said || over ? [] : [el('p', 'advice', `We advise: ${recommend}`)]
    // One whose press is on its way or over takes no answer.
    const still = !over && open(wait) && !drawn?.some((part) => part.querySelector('.sent'))
    const all = el('div', '', ...(drawn ?? [...advice, ...(over ? [] : ends(wait))]), ...(still || said || over ? ways : []))
    // Under the hand that answered nothing takes a press: what can still be done stands beside the title.
    const after = still ? [] : [...all.querySelectorAll('.buttons')]
    for (const one of after) one.remove()
    holds(act, !still)
    act.classList.toggle('over', !still)
    swap(act, all, one.opener)
    const lands = over || !open(wait)
    const beside = still ? says.later(wait, 'tile') : [...(over ? [] : after), ...(lands && (more() || on()) ? [next()] : [])]
    swap(one.aside, el('span', '', ...beside), one.opener)
    one.more.textContent = !lands && more() ? `${more()} more` : ''
    one.place.classList.toggle('landed', lands)
    if (!lands) one.call('needs', TITLES.needs)
    else one.call('landed', said ? 'Answered' : over ? 'Over' : 'You pressed')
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
    /** @param {Wait[]} waits @param {boolean} read whether they could be read */
    show(waits, read) {
      const lands = stood && (!own.includes(stood) || !open(stood))
      own = waits
      const here = own.find(({ key }) => key === at)
      // Asked anew after his answer, it is another question.
      const anew = lands && here && open(here) && (here.what !== stood?.what || here.mark !== stood?.mark)
      if (here && !anew) stood = here
      else if (!stood) {
        stood = own.find(open) ?? own[0]
        at = stood?.key
      }
      one.place.hidden = !stood
      // The tiles have their places before `fit` measures them.
      home.classList.toggle('calm', !stood && read)
      draw()
    },
    clear() {
      at = stood = undefined
      own = []
      holds(act, false)
      act.inert = one.aside.inert = false
      one.body.classList.remove('comes')
    },
  }
}
