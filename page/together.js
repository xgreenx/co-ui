// Several buttons pressed at once: which ones, what each does, and how far each list came.

import { button, el, moment, stands, style, takes } from './dom.js'
import { next, parts, refusal, said, same } from './stands.js'

/** @import { Item, ListSent, Press, PressedList, Ready, Refused, Sent, Stand, Waits } from './answers.js' */

// The style comes with the script.
await style('together.css')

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
  /** @type {PressedList[]} */
  let lists = []
  /** The chosen ones, each with the mark it had then. @type {Map<number, string>} */
  const chosen = new Map()
  /** The answer to a press on a list, at what the items said of it then. @type {Map<number, { at: PressedList | undefined, answer: PressedList }>} */
  const answered = new Map()
  /** What each list waits for. @type {import('./dom.js').Shows} */
  const waits = new Map()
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
    const before = lists
    redraw()
    const told = await sends.press(sent, passkey).catch(() => null)
    const refused = told && 'refused' in told ? told.refused : ''
    const answer = told && 'list' in told ? told : null
    if (answer) {
      const of = (/** @type {PressedList[]} */ all) => all.find(({ list }) => list === answer.list)
      const at = of(lists)
      // Items that know of the press say more than its answer.
      if (same(at, of(before))) answered.set(answer.list, { at, answer })
      else answered.delete(answer.list)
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

  function choice() {
    const open = items.filter(({ n }) => next(standOf(n)))
    if (open.length < 2 && !rows.size) return []
    for (const { n, what } of open) rows.set(n, what)
    // One that he pressed with others stands in their list.
    for (const { item } of standing().flatMap(({ items }) => items)) if (!open.some(({ n }) => n === item)) rows.delete(item)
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
    if (sent && now?.shown.passkey && !busy) sends.expect(sent, () => !!document.getElementById(id))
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

  function draw() {
    const fresh = el('div', place.className, ...standing().map(drawn), ...choice(), ...(note ? [el('p', 'changed', note)] : []))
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
      const before = lists
      items = waits?.items ?? []
      if (!waits) rows.clear()
      lists = waits?.lists ?? []
      // An answer that the items have caught up with, or a list that is gone, has nothing more to say.
      for (const [list, { at }] of answered) {
        const now = lists.find((one) => one.list === list)
        if (now ? !same(now, at) : before.some((one) => one.list === list) || !waits) answered.delete(list)
      }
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
