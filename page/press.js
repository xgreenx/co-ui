// The buttons of what waits on the owner: all that one does, and what became of a press.

import { el, onGitHub, once, short, stands, takes } from './dom.js'
import { SENDING } from './say/words.js'
import { became, facts, next, notes, parts, refusal, said, same } from './stands.js'

/** @import { Item, Press, Ready, Refused, Shown, Stand } from './answers.js' */

/** One press at a time where its answer says only why nothing came of it, with that sentence until the next. @param {() => void} draw */
export function single(draw) {
  const it = {
    busy: false,
    note: '',
    /** @param {() => Promise<object | Refused>} press @param {string} [nothing] what a refusal left as it was @param {string} [lost] what no answer means */
    async send(press, nothing = 'Nothing changed', lost = 'No answer came. Whether it was heard shows here soon.') {
      it.busy = true
      it.note = ''
      draw()
      const answer = await press().catch(() => null)
      if (!answer) it.note = lost
      else if ('refused' in answer) it.note = `${nothing}: ${answer.refused}`
      it.busy = false
      draw()
    },
  }
  return it
}

/**
 * @param {{ press: (sent: Press, passkey: boolean) => Promise<Stand | Refused>, takeBack: (n: number) => Promise<Stand | Refused>, expect: (sent: Press) => void }} sends
 * presses, takes one back, and gets ready for a press that takes the passkey over the internet
 * @param {() => Promise<void>} look reads the items anew
 * @param {() => void} draw draws the items again
 * @param {Set<number>} sending the items with a press or its end on the way: none takes another, whatever the list says meanwhile
 */
export function buttons(sends, look, draw, sending) {
  /** @type {Map<number, Item>} */
  let items = new Map()
  /** What stood before the owner when he opened it, by the place he reads it at. @type {Map<string, Read>} */
  const read = new Map()
  /**
   * The answer to what was sent last for each, null when none told a stand, why it was refused, the stand that the list
   * had by then, and whether it was to take a press back.
   * @type {Map<number, { at: Stand | null | undefined, answer: Stand | null, refused: string, back: boolean }>}
   */
  const pressed = new Map()
  /** The mark that each button has. @type {import('./dom.js').Shows} */
  const marks = new Map()

  /** The answer to a press stands until the list has one of its own. @param {number} n */
  function standOf(n) {
    const now = items.get(n)?.stand
    const press = pressed.get(n)
    return press?.answer && same(now, press.at) ? press.answer : now
  }

  /** Gets ready for a press of the button that the owner has before him. @param {number} n */
  function opened(n) {
    const now = next(standOf(n))
    if (now?.shown.passkey) sends.expect({ item: n, mark: now.mark })
  }

  /** Sends a press, or takes one `back`. @param {number} n @param {() => Promise<Stand | Refused>} what @param {boolean} [back] */
  async function go(n, what, back = false) {
    if (sending.has(n)) return
    sending.add(n)
    const before = items.get(n)?.stand
    draw()
    const told = await what().catch(() => null)
    const refused = told && 'refused' in told ? told.refused : ''
    const answer = told && 'is' in told ? told : null
    // It may have started all the same, which the list says.
    if (!answer) await look()
    sending.delete(n)
    const at = items.get(n)?.stand
    // A list that knows of the press says more than its answer. Why nothing was taken back, no list says.
    if (same(at, before) || (back ? !answer : at?.is === 'ready')) pressed.set(n, { at, answer, refused, back })
    else pressed.delete(n)
    draw()
  }

  /** @param {Item} item @param {Ready} ready @param {'list' | 'card' | 'line'} where @param {HTMLElement[]} beside what stands beside the button @param {Label} label */
  function ready(item, { shown, mark }, where, beside, label) {
    const { n, unread, recommend } = item
    const before = read.get(`${where} ${n}`)
    const changed = before && changes(before, { shown, mark, unread })
    stands(marks, n, mark)
    const button = el('button', 'button press', ...label(shown.words))
    // Beside another answer that we advise, it doesn't look advised.
    button.classList.toggle('advise', !recommend || recommend.toLowerCase() === 'yes')
    button.type = 'button'
    button.dataset.item = `${n}`
    button.dataset.mark = mark
    // The second of two quick presses would fall on whatever stands here by then.
    button.addEventListener('click', ({ detail }) => detail < 2 && takes(marks, n) && void go(n, () => sends.press({ item: n, mark }, shown.passkey)))
    button.addEventListener('keydown', once)
    return [
      ...(where === 'list' ? [el('h4', '', 'What the button does'), ...parts(shown, changed)] : notes(shown)),
      ...(changed ? [el('p', 'changed', `This changed while it was open${changed.size ? `: ${[...changed].join(', ')}` : ''}.`)] : []),
      ...missed(n),
      sending.has(n) ? sent() : el('div', 'buttons', ...beside, button),
    ]
  }

  /** What another item asks, by its number. @param {number} n */
  const what = (n) => items.get(n)?.what ?? 'this'

  const sent = () => el('p', 'quiet sent', SENDING)

  /** Why the last press started nothing, until the list says more. @param {number} n */
  function missed(n) {
    const last = pressed.get(n)
    if (!last || last.answer || last.back || sending.has(n) || !same(items.get(n)?.stand, last.at)) return []
    return [el('p', 'changed', last.refused ? refusal(last.refused, what) : 'No answer came. It may still start: wait a moment before you press again.')]
  }

  /** The button that ends a press that waits, and why the last one ended nothing. @param {number} n @param {Stand} stand */
  function back(n, stand) {
    const last = pressed.get(n)
    const failed =
      last?.back && !last.answer && !sending.has(n) && same(items.get(n)?.stand, last.at)
        ? [el('p', 'changed', last.refused ? refusal(last.refused, what, 'Nothing was taken back') : 'No answer came. It may not be taken back yet.')]
        : []
    if (stand.is !== 'pressed' || !stand.waits) return failed
    if (sending.has(n)) return [sent()]
    stands(marks, n, 'take back')
    const button = el('button', 'button', 'Take it back')
    button.type = 'button'
    button.dataset.item = `${n}`
    button.addEventListener('click', ({ detail }) => detail < 2 && takes(marks, n) && void go(n, () => sends.takeBack(n), true))
    button.addEventListener('keydown', once)
    return [...failed, el('div', 'buttons', button)]
  }

  return {
    stand: standOf,
    /** He unfolds it: what stands there now is what its line stands for from here on. @param {number} n */
    opened(n) {
      opened(n)
      const now = next(standOf(n))
      if (!now) return
      const before = read.get(`line ${n}`)
      read.set(`line ${n}`, now)
      if (before && changes(before, now)) draw()
    },
    /** All that a press does now; nothing where there is none. @param {number} n */
    facts(n) {
      const now = next(standOf(n))
      return now ? [el('section', 'act', el('h4', '', 'What the button does'), facts(now.shown))] : []
    },
    /**
     * What the line of an item shows of its act: undefined where none ends it. `press` is the button alone, null where
     * something is to be read before a press: also what changed since the line first had its button, and each act that
     * takes the passkey. `goes`: one is on its way. `told`: what became of the last one.
     * @param {number} n @returns {Quick | undefined}
     */
    quick(n) {
      const item = items.get(n)
      const stand = standOf(n)
      if (!item || !stand) return undefined
      if (sending.has(n)) return { press: null, goes: true, told: [sent()] }
      const words = became(stand)
      const told = [...(words ? [el('p', stand.is === 'failed' ? 'changed' : 'quiet', words.join('. '))] : []), ...missed(n)]
      const goes = stand.is === 'pressed' || stand.is === 'listed'
      const now = next(stand)
      if (!now || item.unread || now.shown.passkey || now.shown.notes.length) return { press: null, goes, told }
      const before = read.get(`line ${n}`)
      if (!before) read.set(`line ${n}`, now)
      else if (changes(before, now)) return { press: null, goes, told }
      return { press: ready(item, now, 'line', [], (words) => [words]).at(-1)?.querySelector('button') ?? null, goes, told }
    },
    /** @param {Item[]} all */
    update(all) {
      items = new Map(all.map((item) => [item.n, item]))
      for (const kept of [pressed, marks]) for (const n of kept.keys()) if (!items.has(n)) kept.delete(n)
      for (const place of read.keys()) if (!items.has(Number(place.split(' ')[1]))) read.delete(place)
    },
    /**
     * What stands at an item instead of the way to GitHub; none for one without an act.
     * @param {number} n
     * @param {boolean} open whether the owner has it before him
     * @param {'list' | 'card'} [where] on the card its facts stand apart from the button
     * @param {Label} [label]
     */
    of(n, open, where = 'list', label = (words) => [words]) {
      const item = items.get(n)
      const stand = standOf(n)
      if (!item || !stand) return undefined
      const now = next(stand)
      const place = `${where} ${n}`
      if (now) {
        const before = open ? read.get(place) : undefined
        const drawn = { ...now, unread: item.unread }
        // What GitHub tells first is the whole of what he began to read.
        if (!before || (before.unread && !item.unread && !changes(before, drawn))) read.set(place, drawn)
      }
      const card = where === 'card'
      // On the card the button stands before him from the first draw.
      if (open || card) opened(n)
      const way = item.link ? onGitHub(item.link, card ? short(item.link) : undefined) : []
      const beside = card && now && !sending.has(n) ? way : []
      const drawn = [...(stand.is === 'ready' ? [] : said(stand)), ...back(n, stand), ...(now ? ready(item, now, where, beside, label) : [])]
      return [el('section', 'act', ...drawn), ...(beside.length ? [] : way)]
    },
  }
}

/** @typedef {{ press: HTMLElement | null, goes: boolean, told: HTMLElement[] }} Quick */

/** What stands on a button that has these words. @typedef {(words: string) => (Node | string)[]} Label */

/** What the owner read of a button, and whether GitHub had yet to tell of it. @typedef {Ready & { unread?: boolean }} Read */

/**
 * The names of the parts that changed, an empty set where only a press failed since; nothing where all is as it was.
 * @param {Read} before
 * @param {Read} now
 */
function changes(before, now) {
  const differ = differences(before.shown, now.shown)
  // Without GitHub's word a button lacks parts and has a note that says so: only a part that both have can change.
  if (before.unread || now.unread) {
    const both = [before, now].map(({ shown }) => new Set(['the button', ...shown.facts.map(({ name }) => name)]))
    for (const name of differ) if (!both.every((names) => names.has(name))) differ.delete(name)
  }
  // A finding or a red check changes what he reads, and no mark.
  return differ.size || before.mark !== now.mark ? differ : undefined
}

/**
 * The names of the parts that differ, what is to be read before a press among them.
 * @param {Shown} before
 * @param {Shown} now
 */
function differences(before, now) {
  /** @param {Shown} shown */
  const texts = ({ words, facts, notes }) => [
    ['the button', words],
    ...facts.map(({ name, text }) => [name, text]),
    ...notes.map((note) => ['a note', note]),
  ]
  /** @param {string[][]} some @param {string[][]} others */
  const missing = (some, others) =>
    some.filter(([name, text]) => !others.some((other) => other[0] === name && other[1] === text))
  const [was, is] = [texts(before), texts(now)]
  return new Set([...missing(is, was), ...missing(was, is)].map(([name]) => name))
}
