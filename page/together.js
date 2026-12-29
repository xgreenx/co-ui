// Several buttons pressed at once: which ones, and what each does.

import { button, el, moment } from './dom.js'
import { pressed } from './pressed.js'
import { next, parts, refusal } from './stands.js'

/** @import { Item, ListSent, Press, PressedList, Ready, Refused, Sent, Stand, Waits } from './answers.js' */

/** The most that one list takes. */
const MOST = 32

/**
 * @param {HTMLElement} place
 * @param {{ press: (sent: ListSent, passkey: boolean) => Promise<PressedList | Refused>, expect: (sent: Sent, there: () => boolean) => void }} sends
 * presses, and gets ready for a press that takes the passkey over the internet
 * @param {() => Promise<void>} look reads the items anew
 * @param {() => void} redraw draws the items and this again
 * @param {Set<number>} sending the items with a press on its way
 * @param {(n: number) => Stand | null | undefined} standOf where an item stands, a press of it alone included
 */
export function together(place, sends, look, redraw, sending, standOf) {
  /** @type {Item[]} */
  let items = []
  /** The chosen ones, each with the mark it had then. @type {Map<number, string>} */
  const chosen = new Map()
  /** Those that stood here to be chosen since he came, by their number: each keeps its line until he leaves. @type {Map<number, string>} */
  const rows = new Map()
  let busy = false
  let note = ''

  const markOf = (/** @type {number} */ n) => next(standOf(n))?.mark
  const what = (/** @type {number} */ n) => items.find((item) => item.n === n)?.what ?? `Number ${n}`

  /** Chooses no longer what has changed; what a press on its way does to its items is told by its answer. */
  function drop() {
    const gone = [...chosen].filter(([n, mark]) => markOf(n) !== mark && !sending.has(n)).map(([n]) => n)
    for (const n of gone) chosen.delete(n)
    return gone
  }

  /** Sends one press and shows its answer until the items have one of their own. @param {ListSent} sent @param {boolean} [passkey] */
  async function go(sent, passkey = false) {
    const held = sent.send === 'press_list' ? sent.items.map(({ item }) => item) : sent.send === 'go_on' ? [sent.press.item] : []
    if (busy || held.some((n) => sending.has(n))) return
    busy = true
    note = ''
    for (const n of held) sending.add(n)
    const answers = lists.awaits()
    redraw()
    const told = await sends.press(sent, passkey).catch(() => null)
    const refused = told && 'refused' in told ? told.refused : ''
    const answer = told && 'list' in told ? told : null
    if (answer) {
      answers(answer)
      redraw()
    }
    // What has started, without an answer too, the items say: until then none of them is pressed again.
    await look()
    for (const n of held) sending.delete(n)
    busy = false
    if (answer && sent.send === 'press_list') chosen.clear()
    drop()
    note = refused ? refusal(refused, what) : answer ? '' : 'No answer came. What started stands here.'
    redraw()
  }

  /** The press on the chosen ones, each at the mark of what stands here in full. @returns {{ send: 'press_list', items: Press[] }} */
  function all() {
    const each = items.flatMap(({ n }) => {
      const mark = chosen.get(n)
      return mark ? [{ item: n, mark }] : []
    })
    return { send: 'press_list', items: each }
  }

  const takesPasskey = () => [...chosen.keys()].some((n) => next(standOf(n))?.shown.passkey)

  /** @param {string} id @param {string} words @param {() => void} press @param {boolean} [advise] */
  function act(id, words, press, advise = false) {
    const made = button(words, press, advise)
    made.id = id
    made.disabled = busy
    return made
  }

  const lists = pressed(act, go, sends.expect, () => busy, what)

  function choice() {
    const open = items.filter(({ n }) => next(standOf(n)))
    if (open.length < 2 && !rows.size) return []
    for (const { n, what } of open) rows.set(n, what)
    // One that he pressed with others stands in their list.
    for (const { item } of lists.standing().flatMap(({ items }) => items)) if (!open.some(({ n }) => n === item)) rows.delete(item)
    // Where he cannot see them, those that ended go.
    if (!place.offsetHeight) for (const n of rows.keys()) if (!open.some((one) => one.n === n)) rows.delete(n)
    if (!rows.size) return []
    /** @param {string} id @param {string} words @param {boolean} on @param {(on: boolean) => void} set */
    const box = (id, words, on, set) => {
      const input = el('input', '')
      input.type = 'checkbox'
      input.id = id
      input.toggleAttribute('checked', on)
      input.disabled = busy
      input.addEventListener('change', () => {
        set(input.checked)
        note = ''
        draw()
      })
      return el('label', '', input, ` ${words}`)
    }
    /** @param {Item} item @param {boolean} on */
    const choose = ({ n }, on) => (on ? chosen.set(n, /** @type {string} */ (markOf(n))) : chosen.delete(n))
    const many = chosen.size
    const press = act('press-chosen', many ? (many === 1 ? 'Do it' : `Do all ${many}`) : 'Choose some first', () => void go(all(), takesPasskey()), true)
    if (many && takesPasskey() && !busy) {
      const sent = all()
      sends.expect(sent, () => !!document.getElementById('press-chosen') && JSON.stringify(sent) === JSON.stringify(all()))
    }
    press.dataset.mark = [...chosen.values()].join(' ')
    press.disabled ||= !many || many > MOST || [...chosen.keys()].some((n) => sending.has(n))
    return [
      el('h2', '', 'Do several at once'),
      box('choose-all', 'All of them', open.length > 0 && open.every(({ n }) => chosen.has(n)), (on) => open.forEach((item) => choose(item, on))),
      ...[...rows].map(([n, words]) => {
        const item = open.find((one) => one.n === n)
        if (!item) {
          const gone = box(`choose-${n}`, items.some((one) => one.n === n) ? words : `${words}: it no longer waits for you.`, false, () => {})
          gone.className = 'quiet'
          gone.querySelector('input')?.toggleAttribute('disabled', true)
          return gone
        }
        const { shown } = /** @type {Ready} */ (next(standOf(item.n)))
        const one = box(`choose-${item.n}`, `${item.what} (${shown.words})`, chosen.has(item.n), (on) => choose(item, on))
        return chosen.has(item.n) ? el('div', 'chosen', one, ...(shown.failed ? [el('p', 'changed', `The last try failed, ${moment(shown.failed)}.`)] : []), ...parts(shown)) : one
      }),
      ...(many > 1 ? [el('p', 'quiet', 'They run one after the other, in this order; the first that fails stops the rest.')] : []),
      ...(many > MOST ? [el('p', 'quiet', `At most ${MOST} run in one list.`)] : []),
      el('div', 'buttons', press),
    ]
  }

  function draw() {
    const fresh = el('div', place.className, ...lists.draw(), ...choice(), ...(note ? [el('p', 'changed', note)] : []))
    // The height that the view holds is not the list's.
    fresh.style.minHeight = place.style.minHeight
    if (!fresh.getAttribute('style')) fresh.removeAttribute('style')
    if (!place.getAttribute('style')) place.removeAttribute('style')
    if (fresh.isEqualNode(place)) return
    const focused = place.contains(document.activeElement) ? document.activeElement?.id : undefined
    place.replaceChildren(...fresh.childNodes)
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true })
  }

  return {
    /** @param {Waits | null | undefined} waits */
    update(waits) {
      items = waits?.items ?? []
      if (!waits) rows.clear()
      lists.update(waits)
      // Without an answer nothing tells what has changed: the marks say it once there is one.
      const gone = waits ? drop() : []
      if (gone.length) note = `${gone.map(what).join(', ')}: changed, and no longer chosen.`
      draw()
    },
    /** He left the view: those that can't be chosen any more go. */
    left() {
      rows.clear()
      draw()
    },
  }
}
