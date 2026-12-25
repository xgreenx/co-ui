// What waits on the owner in full, on a page of the card and in its talk.

import { el, ending, linked, swap } from '../dom.js'
import { single } from '../links.js'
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
  const why = el('p', '')
  const act = el('div', '')
  const all = fold()
  const place = el('section', 'ask', what, why, act, all.place)
  let read = false
  return {
    place,
    /** @param {Wait} wait @param {Parts} parts */
    fill(wait, parts) {
      const { n, details, link, recommend } = wait
      what.textContent = wait.what
      why.hidden = !details
      const button = pressed(acts, wait, read)
      read = true
      const advice = recommend === null || button ? [] : [el('p', '', `We advise: ${recommend}`)]
      place.classList.toggle('landed', says.answered(wait))
      const reason = el('p', '', ...linked(details?.why ?? ''))
      const does = el('div', '', ...answer(wait), ...(button ?? [...advice, ...(link ? ending(link) : [])]), ...says.wait(wait, 'card', !!button))
      const lines = [...(n === undefined ? [] : acts.facts(n)), ...whole(wait, parts, [])]
      single(el('div', '', reason, does, ...lines))
      swap(why, reason)
      swap(act, does, title)
      all.fill('All about it', lines)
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
      const now = each.show(own, parts).map((one) => one.place)
      for (const old of [...place.children]) if (!now.some((one) => one === old)) old.remove()
      now.forEach((one, i) => {
        if (place.children[i] !== one) place.insertBefore(one, place.children[i] ?? null)
      })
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
  /** Each that waits, by its key. @type {Map<string, ReturnType<typeof ask>>} */
  let all = new Map()
  const open = opens(acts, says)
  return {
    /** @param {Wait[]} own @param {Parts} parts */
    show(own, parts) {
      all = new Map(own.map((wait) => [wait.key, all.get(wait.key) ?? ask(acts, says, title)]))
      return own.map((wait) => {
        const one = /** @type {ReturnType<typeof ask>} */ (all.get(wait.key))
        one.fill(wait, parts)
        return { key: wait.key, place: one.place, since: wait.since, open: open(wait) }
      })
    },
    /** Where one of them stands. @param {string} key */
    place: (key) => all.get(key)?.place,
    clear() {
      all = new Map()
    },
  }
}
