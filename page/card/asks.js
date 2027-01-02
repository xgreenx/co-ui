// What waits on the owner in full, on a page of the card and in its talk.

import { el, fill, linked, swap } from '../dom.js'
import { single } from '../links.js'
import { ends } from '../request.js'
import { holds } from '../still.js'
import { row, yes } from '../say/ways.js'
import { answer, opens, whole } from '../waiting.js'
import { fold } from './tile.js'

/** @import { Parts } from '../answers.js' */
/** @import { buttons } from '../press.js' */
/** @import { ways } from '../say/ways.js' */
/** @import { Wait } from '../waiting.js' */

/** What stands at one that a button ends. The button says what it does and no more: what follows are the words of who asks. @param {ReturnType<typeof buttons>} acts @param {Wait} wait @param {boolean} open whether the owner has it before him */
export function pressed(acts, wait, open) {
  if (wait.n === undefined) return undefined
  const answer = yes(wait)
  const drawn = acts.of(wait.n, open, 'card', (words) => row(words, '', !!answer && answer.say === wait.recommend))
  const button = drawn?.map((part) => part.querySelector('.press')).find((one) => one)
  if (answer?.then) button?.after(el('p', 'then', el('b', '', 'If yes:'), ` ${answer.then}`))
  return drawn
}

/** One thing that waits on the owner. @param {ReturnType<typeof buttons>} acts @param {ReturnType<typeof ways>} says @param {HTMLElement} title gets the focus of a button that is gone */
function ask(acts, says, title) {
  const what = el('h4', 'what')
  const of = el('small', 'of')
  const again = el('div', 'again')
  const why = el('p', '')
  const act = el('div', '')
  const all = fold()
  const place = el('section', 'ask', what, of, again, why, act, all.place)
  // By his own hand it takes its own height again.
  place.addEventListener('toggle', () => holds(place, false), true)
  let read = false
  return {
    place,
    /** @param {Wait} wait @param {Parts} parts @param {boolean} names whether it names its piece */
    fill(wait, parts, names) {
      const { n, details, recommend } = wait
      what.textContent = wait.what
      of.textContent = (names && wait.row) || ''
      of.hidden = !of.textContent
      why.hidden = !details
      const button = pressed(acts, wait, read)
      read = true
      const advice = recommend === null || button ? [] : [el('p', '', `We advise: ${recommend}`)]
      place.classList.toggle('landed', says.answered(wait))
      place.classList.remove('over')
      const reason = el('p', '', ...linked(details?.why ?? ''))
      const does = el('div', '', ...answer(wait), ...(button ?? [...advice, ...ends(wait)]), ...says.wait(wait, 'card', !!button))
      const lines = [...(n === undefined ? [] : acts.facts(n)), ...whole(wait, parts, [])]
      single(el('div', '', reason, does, ...lines))
      holds(place)
      swap(why, reason)
      // Under the hand that answered nothing takes a press: what can still be done stands under the title.
      const still = opens(acts, says)(wait) && !does.querySelector('.sent')
      const after = still ? [] : [...does.querySelectorAll('.buttons')]
      holds(act, !still)
      for (const one of after) one.remove()
      swap(again, el('div', '', ...after.filter((one) => !one.matches('.says'))), title)
      swap(act, does, title)
      all.fill('All about it', lines)
    },
    /** He left the page. */
    left() {
      holds(place, false)
      holds(act, false)
    },
    /** It is off the list, and stays until he leaves the page. */
    over() {
      if (place.classList.contains('over')) return
      holds(place)
      holds(act)
      again.replaceChildren()
      for (const one of act.querySelectorAll('.buttons, .advise')) one.remove()
      if (!place.classList.contains('landed')) act.prepend(el('p', 'given', 'It no longer waits for you.'))
      place.classList.add('landed', 'over')
    },
  }
}

/** The questions under each other, each in full. @param {ReturnType<typeof buttons>} acts @param {ReturnType<typeof ways>} says @param {HTMLElement} title gets the focus of a button that is gone */
export function questions(acts, says, title) {
  const place = el('div', 'asks')
  const each = asks(acts, says, title)
  return {
    place,
    /** @param {Wait[]} own @param {Parts} parts */
    show(own, parts) {
      fill(place, each.show(own, parts).map((one) => one.place))
    },
    /** He left the page. */
    left() {
      each.left()
      fill(place, each.places())
    },
    /** Leads to one of them. @param {string | undefined} key */
    to: (key) => key !== undefined && each.place(key)?.scrollIntoView({ block: 'start' }),
    clear() {
      each.clear()
      place.replaceChildren()
    },
  }
}

/** What waits on the owner, each with a place of its own that stays while it is drawn anew. @param {ReturnType<typeof buttons>} acts @param {ReturnType<typeof ways>} says @param {HTMLElement} title gets the focus of a button that is gone */
export function asks(acts, says, title) {
  /** Each that waits, by its key. @type {Map<string, ReturnType<typeof ask> & { since: string }>} */
  const all = new Map()
  /** Those that are off the list. @type {Set<string>} */
  const gone = new Set()
  const open = opens(acts, says)
  return {
    /** @param {Wait[]} own @param {Parts} parts @param {boolean} [names] whether each names its piece */
    show(own, parts, names = false) {
      const now = new Map(own.map((wait) => [wait.key, wait]))
      const stood = new Map(all)
      // Where he sees none of them they are as they were read. Else each keeps its place, one that is off the list too,
      // and a new one comes last.
      if (![...stood.values()].some(({ place }) => place.offsetHeight)) this.clear()
      for (const wait of own) if (!all.has(wait.key)) all.set(wait.key, stood.get(wait.key) ?? { ...ask(acts, says, title), since: wait.since })
      return [...all].map(([key, one]) => {
        const wait = now.get(key)
        if (wait) one.fill(wait, parts, names)
        else {
          one.over()
          gone.add(key)
        }
        if (wait) gone.delete(key)
        return { key, place: one.place, since: one.since, open: !!wait && open(wait) }
      })
    },
    /** He left the page: those that are off the list go, and each takes its own height. */
    left() {
      for (const key of gone) all.delete(key)
      gone.clear()
      for (const one of all.values()) one.left()
    },
    places: () => [...all.values()].map(({ place }) => place),
    /** Where one of them stands. @param {string} key */
    place: (key) => all.get(key)?.place,
    clear() {
      all.clear()
      gone.clear()
    },
  }
}
