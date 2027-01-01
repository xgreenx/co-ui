// A talk: all that was said, the newest last. It stands in any place and reads any talk.

import { day, el, fill } from './dom.js'
import { attached } from './files.js'
import { lifted } from './finger.js'
import { svg } from './svg.js'
import { handing } from './talk/lead.js'
import { after, aging, line, patience, turns } from './talk/line.js'
import { parts } from './talk/parts.js'
import { called, stays } from './talk/place.js'
import { readBy } from './talk/reads.js'
import { writing } from './talk/write.js'

/** @import { Reads, Word } from './answers.js' */
/** @import { Drawn } from './talk/line.js' */
/** @import { sending } from './say/sending.js' */
/** @import { Read } from './talk/parts.js' */

/** Where entries between two parts of a talk are not read: it stands at the day of the one above it. @typedef {{ gap: true, day: string, at: string | null }} Gap */
/** What the line of a gap is called among the lines of the log. No place in a talk begins so. */
const GAP = '…'

/** One that waits on the owner, with the buttons that answer it. @typedef {{ key: string, place: HTMLElement, since: string, open: boolean }} Asked */

/** Marks the line that a link leads to, which can take the keyboard. @param {HTMLElement} line @param {boolean} on */
function marks(line, on) {
  if (on === (line.ariaCurrent === 'true')) return
  line.ariaCurrent = on ? 'true' : null
  if (on) line.tabIndex = -1
  else line.removeAttribute('tabindex')
}

/** The line of one that waits on him. @param {Asked} one */
const waits = ({ place }) => place.parentElement ?? el('li', 'asked', place)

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
  /** Who will read what he writes. */
  const reader = el('p', 'readby')
  /** How far he has seen each talk, as last told. @type {Map<string, string>} */
  const told = new Map()
  /** The talks where nobody heard of it: told once more when they are read again. @type {Set<string>} */
  const unheard = new Set()

  /** His sentence of the talk named `name` was written down. @param {string} name @param {string} said */
  function wrote(name, said) {
    // Another talk may stand here by now.
    if (name !== id) return
    where.sent(said, its.entries().some((one) => one.kind === 'word' && one.id === said))
    its.newest.again()
  }
  const write = writing(send, goes, wrote)

  const where = stays(log, () => id && tell(id, its.last()))
  const place = el('section', 'talk', log, el('div', 'fresh', ...where.signs), foot)

  /** Which talk stands here. @type {string | undefined} */
  let id
  /** What is read of it. */
  const its = parts(draw)
  const lead = handing(send, () => void (id && its.newest.again()))
  /** Whether each entry says which piece it is about. */
  let names = false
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
  earlier.addEventListener('click', () => void its.older())
  const between = el('button', 'button')
  between.dataset.opens = ''
  between.addEventListener('click', () => void its.fills())
  const gap = el('li', 'gap', between)
  const missing = el('p', 'none quiet', 'The message of this link isn’t in this chat, or can’t be shown right now.')
  const seek = el('button', 'button', 'Read again')
  seek.dataset.opens = ''
  seek.addEventListener('click', () => void opened({ said: its.link() }))

  /**
   * Tells that all of a talk down to its newest entry was seen. One that this page cannot draw counts too: else it stays new for good.
   * @param {string} name @param {string | undefined} last
   */
  function tell(name, last) {
    if (!last || document.hidden || last === told.get(name)) return
    told.set(name, last)
    seen(name, last).catch(() => unheard.add(name))
  }

  /** What stands in the log now. */
  function now() {
    const { read, next, failed } = its.now()
    const entries = its.entries()
    return { name: id, lines, entries, asks, read: !!read, more: next && failed !== 'start', linked: entries.find(its.meant)?.place }
  }
  /** It was drawn. @param {string[]} news what came at the end */
  function stands(news) {
    if (!where.drew(now(), news)) void its.older()
  }

  function draw() {
    const { activeElement } = document
    const inside = log !== activeElement && log.contains(activeElement)
    const refocus = () => {
      if (inside && activeElement instanceof HTMLElement && document.activeElement !== activeElement) (activeElement.isConnected ? activeElement : log).focus({ preventScroll: true })
    }
    const { read, gap: top, next, hidden, lacks, digs, failed } = its.now()
    const by = readBy(its.goes())
    if (reader.textContent !== by) reader.textContent = by
    if (!read) {
      const lost = read === null
      const again = el('button', 'button', 'Read again')
      again.dataset.opens = ''
      again.addEventListener('click', its.newest.again)
      forget()
      log.replaceChildren(
        el('p', 'none quiet', lost ? 'The talk can’t be read right now.' : 'Reading the talk…'),
        ...(lost ? [again] : []),
        ...(asks.length && lost ? [el('ul', '', ...asks.map(waits))] : []),
      )
      refocus()
      return stands([])
    }
    const entries = its.entries()
    /** @type {typeof lines} */
    const drawn = new Map()
    /** @type {typeof days} */
    const dated = new Map()
    // The day beside a time is the reader's own, as the time is.
    /** All that stands here in the order of its time: each question before the first sentence that is newer. @type {(Drawn | Gap | Asked)[]} */
    const all = entries.toReversed()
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
        if ('place' in entry && !('since' in entry)) marks(one.line, its.meant(entry))
        return one.line
      })
      const [head, body] = days.get(date) ?? [el('h3', '', date), el('ul', '')]
      fill(body, list)
      dated.set(date, [head, body])
    }
    clearTimeout(ages)
    ages = undefined
    const soon = aging(entries)
    if (soon !== undefined) ages = setTimeout(late, soon)
    const order = [...drawn.keys()]
    const last = Math.max(...[...lines.keys()].map((key) => order.indexOf(key)))
    /** What came at the end. */
    const news = lines.size ? order.slice(last + 1) : []
    lines = drawn
    days = dated
    for (const [one, into, words] of /** @type {const} */ ([[earlier, 'start', 'Earlier'], [between, 'gap', 'Show what was said in between']])) {
      one.textContent = digs === into ? 'Reading…' : failed === into ? 'No answer. Read again' : words
      one.ariaDisabled = String(!!digs)
    }
    fill(log, [...(next ? [earlier] : []), ...(hidden ? [less] : []), ...(days.size ? [...days.values()].flat() : [none]), ...(lacks ? [missing] : []), ...(lacks === 'lost' ? [seek] : [])])
    refocus()
    stands(news)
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
    const acts = entry.kind === 'word' ? lead.at(entry.id, !!entry.to_lead) : []
    return { from, line: line(entry, files, { names, acts }), sums, files }
  }

  /** Lets go of the talk that stands here. */
  function leave() {
    its.clear(id)
    id = undefined
    asks = []
    begun = false
    where.clear()
    forget()
    log.replaceChildren()
    foot.replaceChildren()
  }

  /** Nothing that was drawn stands any more. */
  function forget() {
    lines = new Map()
    days = new Map()
    clearTimeout(ages)
    ages = undefined
  }

  /** Reads it. @param {{ key?: string, anew?: boolean, said?: string }} [how] as `opened` of its place; `said` is the id of the message that a link leads to */
  function opened({ key, anew, said } = {}) {
    const link = its.opened(id, said, anew)
    if (!where.opened(now(), { key, anew, link })) void its.older()
    if (begun) return
    begun = true
    its.newest.again()
  }

  return {
    place,
    /**
     * Shows the talk named `name`, which `read` reads; what is typed below it goes out as `word`.
     * What waits on the owner in it stands among the sentences, by its time.
     * @param {string} name @param {Read} read @param {(text: string, goes: Reads | null | undefined) => Word} word gets whom a comment asks as it goes out @param {Asked[]} asked
     * @param {boolean} several whether it is of several pieces: each entry then names its own
     */
    show(name, read, word, asked, several) {
      const sorted = asked.toSorted((a, b) => Date.parse(a.since) - Date.parse(b.since))
      const same = sorted.length === asks.length && sorted.every(({ place }, i) => place === asks[i]?.place)
      if (name === id) {
        asks = sorted
        // One that stays may have grown or been answered.
        return same ? stands([]) : draw()
      }
      leave()
      asks = sorted
      id = name
      names = several
      its.begin(read)
      foot.replaceChildren(reader, ...write(name, (text) => word(text, its.goes())))
      draw()
    },
    opened,
    /** Reads what was said since. */
    again() {
      if (!begun || !id) return
      if (unheard.delete(id)) {
        told.delete(id)
        where.look()
      }
      its.newest.again()
    },
    /** A member began or ended a turn, which only changes what stands at a word without an answer, and who works on a piece. */
    turned: () => void (id && turns(its.goes(), its.entries()) && its.newest.again()),
    /** No text of a talk that may no longer be shown stays in the page. */
    clear() {
      leave()
      lead.clear()
    },
  }
}
