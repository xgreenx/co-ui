// The lists of buttons that were pressed at once: how far each came, and how a stopped one goes on.

import { el, moment, stands, takes } from './dom.js'
import { next, parts, said, same } from './stands.js'

/** @import { ListSent, PressedList, Ready, Sent, Waits } from './answers.js' */

/**
 * @param {(id: string, words: string, press: () => void, advise?: boolean) => HTMLButtonElement} act makes a button
 * @param {(sent: ListSent, passkey?: boolean) => Promise<void>} go sends one press
 * @param {(sent: Sent, there: () => boolean) => void} expect gets ready for a press that takes the passkey over the internet
 * @param {() => boolean} busy whether a press is on its way
 * @param {(n: number) => string} what what the item of a number asks
 */
export function pressed(act, go, expect, busy, what) {
  /** @type {PressedList[]} */
  let lists = []
  /** The answer to a press on a list, at what the items said of it then. @type {Map<number, { at: PressedList | undefined, answer: PressedList }>} */
  const answered = new Map()
  /** What each list waits for. @type {import('./dom.js').Shows} */
  const waits = new Map()

  /** @param {PressedList} pressed */
  function drawn({ list, at, stand, items: all }) {
    const done = all.filter((item) => item.stand.is === 'done').length
    const stopped = stand.is === 'stopped' ? all.find(({ item }) => item === stand.item) : undefined
    stands(waits, list, stopped ? `${stopped.item} ${next(stopped.stand)?.mark ?? ''}` : '')
    const goes = { runs: 'is running', stopped: 'stopped', ended: 'has ended' }[stand.is]
    const rows = all.map((one) => {
      const now = next(one.stand)
      const here = one === stopped
      return el(
        'li',
        here ? 'here' : '',
        el('strong', '', what(one.item)),
        el('span', 'quiet', ` ${one.words}`),
        ...(one.stand.is === 'ready' ? [el('h4', '', 'It has changed since you read it')] : said(one.stand)),
        ...(here && now ? [el('h4', '', 'What trying again does'), ...parts(now.shown)] : []),
        ...(here ? [ways(list, one.item, now)] : []),
      )
    })
    return el(
      'section',
      'act list',
      el('h2', '', `Several at once, ${moment(at)}: ${done} of ${all.length} done, it ${goes}`),
      el('ol', '', ...rows),
      ...(stand.is === 'runs' ? [el('div', 'buttons', act(`end-${list}`, 'Stop after this one', () => void go({ send: 'end', list })))] : []),
    )
  }

  /** How a stopped list goes on. @param {number} list @param {number} item @param {Ready | null} now */
  function ways(list, item, now) {
    /** @type {Extract<Sent, { send: 'go_on' }> | null} */
    const sent = now && { send: 'go_on', list, press: { item, mark: now.mark } }
    // The id says what a button presses: the focus never passes to one for something else.
    const id = now ? `go-on-${list}-${item}-${now.mark}` : ''
    if (sent && now?.shown.passkey && !busy()) expect(sent, () => !!document.getElementById(id))
    const on = () =>
      sent &&
      now &&
      act(
        id,
        'Try this one again',
        () => {
          if (takes(waits, list)) void go(sent, now.shown.passkey)
        },
        true,
      )
    const made = el(
      'div',
      'buttons',
      ...[on()].filter((made) => made !== null),
      act(`skip-${list}-${item}`, 'Skip this one, do the rest', () => takes(waits, list) && void go({ send: 'skip', list, item })),
      act(`end-${list}`, 'Stop here, do none of the rest', () => takes(waits, list) && void go({ send: 'end', list })),
    )
    // What the buttons send tells them apart where their words are the same.
    made.dataset.item = `${item}`
    if (now) made.dataset.mark = now.mark
    return made
  }

  /** The lists as they stand: by the items, or by a press that they don't know yet. */
  function standing() {
    const known = lists.map((one) => {
      const last = answered.get(one.list)
      return last && same(last.at, one) ? last.answer : one
    })
    const fresh = [...answered.values()].filter(({ at, answer }) => !at && !lists.some(({ list }) => list === answer.list))
    return [...known, ...fresh.map(({ answer }) => answer)]
  }

  return {
    standing,
    draw: () => standing().map(drawn),
    /** Called before a press is sent, gives what takes its answer. @returns {(answer: PressedList) => void} */
    awaits() {
      const before = lists
      return (answer) => {
        const of = (/** @type {PressedList[]} */ all) => all.find(({ list }) => list === answer.list)
        const at = of(lists)
        // Items that know of the press say more than its answer.
        if (same(at, of(before))) answered.set(answer.list, { at, answer })
        else answered.delete(answer.list)
      }
    },
    /** @param {Waits | null | undefined} waits */
    update(waits) {
      const before = lists
      lists = waits?.lists ?? []
      // An answer that the items have caught up with, or a list that is gone, has nothing more to say.
      for (const [list, { at }] of answered) {
        const now = lists.find((one) => one.list === list)
        if (now ? !same(now, at) : before.some((one) => one.list === list) || !waits) answered.delete(list)
      }
    },
  }
}
