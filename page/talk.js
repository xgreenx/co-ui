// A talk: all that was said, the newest last. It stands in any place and reads any talk.

import { day, el, fill } from './dom.js'
import { attached } from './files.js'
import { lifted } from './finger.js'
import { reading as reads } from './source.js'
import { svg } from './svg.js'
import { deeper, joined, meets } from './talk/joined.js'
import { after, known, line, patience } from './talk/line.js'
import { called, stays } from './talk/place.js'
import { writing } from './talk/write.js'

/** @import { Said, Talk, Word } from './answers.js' */
/** @import { Drawn } from './talk/line.js' */
/** @import { sending } from './say/sending.js' */
/** @import { Part } from './source.js' */

/** Reads a part of a talk. @typedef {(part: Part, signal: AbortSignal) => Promise<Talk>} Read */

/** Where entries between two parts of a talk are not read: it stands at the day of the one above it. @typedef {{ gap: true, day: string, at: string | null }} Gap */
/** What the line of a gap is called among the lines of the log. No place in a talk begins so. */
const GAP = '…'

/** One that waits on the owner, with the buttons that answer it. @typedef {{ key: string, place: HTMLElement, since: string, open: boolean }} Asked */

/**
 * @param {ReturnType<typeof sending>} send
 * @param {(name: string) => boolean} goes whether the talk of this name can still be opened
 * @param {(name: string, place: string) => Promise<unknown>} seen hears how far he has seen a talk
 */
export function talk(send, goes, seen) {
  const log = el('div', 'log')
  log.tabIndex = 0
  log.role = 'region'
  log.ariaLabel = 'What was said'
  const foot = el('div', 'write')
  /** How far he has seen each talk, as last told. @type {Map<string, string>} */
  const told = new Map()
  /** The talks where nobody heard of it: told once more when they are read again. @type {Set<string>} */
  const unheard = new Set()

  /** His sentence of the talk named `name` was written down. @param {string} name @param {string} said */
  function wrote(name, said) {
    // Another talk may stand here by now.
    if (name !== id) return
    where.sent(said, !!held?.entries.some((one) => one.kind === 'word' && one.id === said))
    newest.again()
  }
  const write = writing(send, goes, wrote)

  const where = stays(log, () => id && tell(id, held?.entries[0]?.place))
  const place = el('section', 'talk', log, el('div', 'fresh', ...where.signs), foot)

  /** Which talk stands here. @type {string | undefined} */
  let id
  /** @type {Read | undefined} */
  let read
  /** Its talk; none while the first answer is on its way, null when that did not come. @type {Talk | null | undefined} */
  let held
  /** An older part with the message that a link leads to, until the entries between it and those held are read too. @type {Talk | undefined} */
  let apart
  /** The id of the message that a link leads to. @type {string | undefined} */
  let link
  /** The read of the part that holds it. @type {AbortController | undefined} */
  let seeks
  /** The link of a talk that was cleared, whether its part stood apart, and whether he was still on his way to it. @type {{ name: string, link: string, apart: boolean, comes: boolean } | undefined} */
  let was
  /** The lines that stand in the log, in their order, each by its place in the talk or by what its question is `called`, with what it was drawn from and its files. @type {Map<string, { from: string, line: HTMLElement, sums: string, files: HTMLElement[] }>} */
  let lines = new Map()
  /** Each day's head and list. @type {Map<string, [HTMLElement, HTMLElement]>} */
  let days = new Map()
  const less = el('p', 'none quiet', 'Some of what was said is hidden on this page.')
  const none = el('p', 'none quiet', 'Nothing said here yet.')
  /** Until the next word that nobody has read is late. @type {ReturnType<typeof setTimeout> | undefined} */
  let ages
  /** What waits on the owner in it, the oldest first. @type {Asked[]} */
  let asks = []
  /** Whether it was opened: until then nothing of it is read. */
  let begun = false
  const earlier = el('button', 'button')
  earlier.dataset.opens = ''
  earlier.addEventListener('click', () => void older())
  const between = el('button', 'button')
  between.dataset.opens = ''
  between.addEventListener('click', () => void fills())
  const gap = el('li', 'gap', between)
  const missing = el('p', 'none quiet', 'The message of this link isn’t in this chat, or can’t be shown right now.')
  /** Reads the newest entries. What was read stays when a later answer does not come. */
  const newest = reads((signal) => /** @type {Read} */ (read)({}, signal), (answer) => put(held ? joined(answer, held) : answer), () => put(held ?? null))
  /** The read of older entries that is on its way, before all that are held or into the gap. @type {{ into: 'start' | 'gap', control: AbortController } | undefined} */
  let digs
  /** Which of them got no answer last. @type {'start' | 'gap' | undefined} */
  let failed

  /**
   * Tells that all of a talk down to its newest entry was seen. One that this page cannot draw counts too: else it stays new for good.
   * @param {string} name @param {string | undefined} last
   */
  function tell(name, last) {
    if (!last || document.hidden || last === told.get(name)) return
    told.set(name, last)
    seen(name, last).catch(() => unheard.add(name))
  }

  /** Whether a link leads to it. @param {Said} entry */
  const meant = (entry) => link !== undefined && ((entry.kind === 'word' && entry.id === link) || (entry.kind === 'said' && entry.message === link))
  /** All that is held, the newest first. */
  const entries = () => [...(held?.entries ?? []), ...(apart?.entries ?? [])].filter(known)
  /** What stands in the log now. */
  const now = () => ({ name: id, lines, entries: entries(), asks, read: !!held && !seeks, more: !!(apart ?? held)?.next && failed !== 'start', linked: entries().find(meant)?.place })
  /** It was drawn. @param {string[]} news what came at the end */
  function stands(news) {
    if (!where.drew(now(), news)) void older()
  }

  function draw() {
    const { activeElement } = document
    const inside = log !== activeElement && log.contains(activeElement)
    const refocus = () => {
      if (inside && activeElement instanceof HTMLElement && document.activeElement !== activeElement) (activeElement.isConnected ? activeElement : log).focus({ preventScroll: true })
    }
    if (!held || seeks) {
      const again = el('button', 'button', 'Read again')
      again.dataset.opens = ''
      again.addEventListener('click', newest.again)
      forget()
      log.replaceChildren(
        el('p', 'none quiet', held === null && !seeks ? 'The talk can’t be read right now.' : 'Reading the talk…'),
        ...(held === null && !seeks ? [again] : []),
        ...(asks.length && held === null && !seeks ? [el('ul', '', ...asks.map(waits))] : []),
      )
      refocus()
      return stands([])
    }
    const { next } = apart ?? held
    const hidden = held.hidden + (apart?.hidden ?? 0)
    const both = entries()
    /** @type {typeof lines} */
    const drawn = new Map()
    /** @type {typeof days} */
    const dated = new Map()
    // The day beside a time is the reader's own, as the time is.
    /** All that stands here in the order of its time: each question before the first sentence that is newer. @type {(Drawn | Gap | Asked)[]} */
    const all = both.toReversed()
    const [top] = apart?.entries.filter(known) ?? []
    if (top) all.splice(all.indexOf(top) + 1, 0, { gap: true, day: top.day, at: top.at })
    for (const one of asks) {
      const at = all.findIndex((other) => !('since' in other || 'gap' in other) && after(other, one.since))
      all.splice(at < 0 ? all.length : at, 0, one)
    }
    for (const [date, own] of Map.groupBy(all, (one) => day('since' in one ? one.since : (one.at ?? one.day)))) {
      const list = own.map((entry) => {
        const key = 'since' in entry ? called(entry) : 'gap' in entry ? GAP : entry.place
        const from = 'since' in entry || 'gap' in entry ? '' : JSON.stringify([entry, Number(patience(entry)) <= 0])
        const stood = lines.get(key)
        // A question may have been drawn anew, in another element.
        const fits = 'since' in entry ? stood?.line === entry.place.parentElement : stood?.from === from
        const one = stood && fits ? stood : drew(entry, from, stood)
        // A question grows.
        if (one !== stood) where.watch(one.line)
        drawn.set(key, one)
        if ('place' in entry && !('since' in entry)) marks(one.line, meant(entry))
        return one.line
      })
      const [head, body] = days.get(date) ?? [el('h3', '', date), el('ul', '')]
      fill(body, list)
      dated.set(date, [head, body])
    }
    clearTimeout(ages)
    ages = undefined
    const soon = both.map(patience).filter((ms) => ms !== undefined && ms > 0)
    if (soon.length) ages = setTimeout(late, Math.min(...soon.map(Number)) + 50)
    const order = [...drawn.keys()]
    const last = Math.max(...[...lines.keys()].map((key) => order.indexOf(key)))
    /** What came at the end. */
    const news = lines.size ? order.slice(last + 1) : []
    lines = drawn
    days = dated
    for (const [one, into, words] of /** @type {const} */ ([[earlier, 'start', 'Earlier'], [between, 'gap', 'Show what was said in between']])) {
      one.textContent = digs?.into === into ? 'Reading…' : failed === into ? 'No answer. Read again' : words
      one.ariaDisabled = String(!!digs)
    }
    fill(log, [...(next ? [earlier] : []), ...(hidden ? [less] : []), ...(days.size ? [...days.values()].flat() : [none]), ...(link !== undefined && !both.some(meant) ? [missing] : [])])
    refocus()
    stands(news)
  }

  /** Marks the line that a link leads to, which can take the keyboard. @param {HTMLElement} line @param {boolean} on */
  function marks(line, on) {
    if (on === (line.ariaCurrent === 'true')) return
    line.ariaCurrent = on ? 'true' : null
    if (on) line.tabIndex = -1
    else line.removeAttribute('tabindex')
  }

  /** A word is late by now, and says so once he presses nothing: its line is made anew, and its files go over into it. */
  async function late() {
    const mine = ages
    await lifted()
    if (mine === ages) draw()
  }

  /** Draws one anew. Its files stay the ones that stand there: a picture made again is blank until it has loaded. @param {Drawn | Gap | Asked} entry @param {string} from @param {{ sums: string, files: HTMLElement[] } | undefined} stood */
  function drew(entry, from, stood) {
    if ('since' in entry) return { from, line: waits(entry), sums: '', files: [] }
    if ('gap' in entry) return { from, line: gap, sums: '', files: [] }
    const own = ('files' in entry && entry.files) || []
    const sums = JSON.stringify(own)
    const files = stood?.sums === sums ? stood.files : attached(own)
    return { from, line: line(entry, files), sums, files }
  }

  /** @param {Asked} one */
  const waits = ({ place }) => place.parentElement ?? el('li', 'asked', place)

  /** Nothing that was drawn stands any more. */
  function forget() {
    lines = new Map()
    days = new Map()
    clearTimeout(ages)
    ages = undefined
  }

  /** @param {Talk | null} now */
  function put(now) {
    if (held !== undefined && JSON.stringify(now) === JSON.stringify(held)) return
    holds(now)
    draw()
  }

  /** Holds the newest entries, in one with the part that stood apart once nothing is missing between them. @param {Talk | null | undefined} now */
  function holds(now) {
    held = now
    if (!held || !apart || !meets(held, apart)) return
    held = joined(held, apart)
    apart = undefined
  }

  async function older() {
    const before = (apart ?? held)?.next
    if (!read || !before || digs) return
    const control = new AbortController()
    const { signal } = control
    digs = { into: 'start', control }
    draw()
    const answer = await read({ before }, signal).catch(() => null)
    if (signal.aborted) return
    digs = undefined
    failed = answer ? undefined : 'start'
    // Many new ones may have moved the end meanwhile: then the older ones are asked for again.
    if (answer && apart) apart = deeper(apart, before, answer)
    else if (answer && held) held = deeper(held, before, answer)
    draw()
  }

  /** Reads all between the newest entries and the part that stands apart. */
  async function fills() {
    if (!read || digs) return
    const control = new AbortController()
    const { signal } = control
    digs = { into: 'gap', control }
    failed = undefined
    while (apart && held?.next) {
      draw()
      const before = held.next
      const answer = await read({ before }, signal).catch(() => null)
      if (signal.aborted) return
      if (!answer) {
        failed = 'gap'
        break
      }
      holds(deeper(held, before, answer))
    }
    digs = undefined
    draw()
  }

  /** Reads the part that holds the message of a link, unless it is held. @param {string} said */
  async function seek(said) {
    seeks?.abort()
    seeks = undefined
    link = said
    if (!read || entries().some(meant)) return
    const { signal } = seeks = new AbortController()
    const answer = await read({ said }, signal).catch(() => null)
    if (signal.aborted) return
    seeks = undefined
    // A part without it is no way to it.
    if (answer?.entries.some((entry) => known(entry) && meant(entry))) apart = answer
    holds(held)
    draw()
  }

  return {
    place,
    /**
     * Shows the talk named `name`, which `reader` reads; what is typed below it goes out as `word`.
     * What waits on the owner in it stands among the sentences, by its time.
     * @param {string} name @param {Read} reader @param {(text: string) => Word} word @param {Asked[]} asked
     */
    show(name, reader, word, asked) {
      const sorted = asked.toSorted((a, b) => Date.parse(a.since) - Date.parse(b.since))
      const same = sorted.length === asks.length && sorted.every(({ place }, i) => place === asks[i]?.place)
      if (name === id) {
        asks = sorted
        // One that stays may have grown or been answered.
        return same ? stands([]) : draw()
      }
      this.clear()
      asks = sorted
      id = name
      read = reader
      foot.replaceChildren(...write(name, word))
      draw()
    },
    /** Reads it. @param {{ key?: string, anew?: boolean, said?: string }} [how] as `opened` of its place; `said` is the id of the message that a link leads to */
    opened({ key, anew, said } = {}) {
      const back = anew && was?.name === id ? was : undefined
      const to = said ?? back?.link
      /** Whether he is on his way to the message; else he stands where he stood. */
      const comes = said !== undefined || !!back?.comes
      const changes = link !== undefined || to !== undefined
      if (to !== undefined && (comes || back?.apart)) void seek(to)
      else {
        seeks?.abort()
        seeks = undefined
        link = to
      }
      if (changes) draw()
      if (!where.opened(now(), { key, anew, link: comes })) void older()
      if (begun) return
      begun = true
      newest.again()
    },
    /** Reads what was said since. */
    again() {
      if (!begun || !id) return
      if (unheard.delete(id)) {
        told.delete(id)
        where.look()
      }
      newest.again()
    },
    /** A member began or ended a turn, which only changes what stands at a word without an answer. */
    turned: () => void (id && held?.entries.some((one) => one.kind === 'word' && one.stands) && newest.again()),
    /** No text of a talk that may no longer be shown stays in the page. */
    clear() {
      if (id !== undefined) was = link === undefined ? undefined : { name: id, link, apart: !!apart, comes: !!seeks || held === undefined }
      newest.stop()
      digs?.control.abort()
      seeks?.abort()
      digs = id = read = held = apart = link = seeks = failed = undefined
      asks = []
      begun = false
      where.clear()
      forget()
      log.replaceChildren()
      foot.replaceChildren()
    },
  }
}
