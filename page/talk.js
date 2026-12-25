// A talk: all that was said, the newest last. It stands in any place and reads any talk.

import { day, el } from './dom.js'
import { attached } from './files.js'
import { reading as reads } from './source.js'
import { svg } from './svg.js'
import { after, known, line, patience } from './talk/line.js'
import { stays } from './talk/place.js'
import { writing } from './talk/write.js'

/** @import { Talk, Word } from './answers.js' */
/** @import { Drawn } from './talk/line.js' */
/** @import { sending } from './say/sending.js' */

/** Reads a talk, below `before` where that is given. @typedef {(before: string | undefined, signal: AbortSignal) => Promise<Talk>} Read */

/** One that waits on the owner, with the buttons that answer it. @typedef {{ key: string, place: HTMLElement, since: string, open: boolean }} Asked */

/** The newest answer over what is held: what is older than its last entry stays. @param {Talk} fresh @param {Talk} held @returns {Talk} */
export function joined(fresh, held) {
  const last = fresh.entries.at(-1)?.place
  const at = held.entries.findIndex(({ place }) => place === last)
  const news = new Set(fresh.entries.map(({ place }) => place))
  // The last one may be new here itself. Where both hold none, some between them may be missing.
  const older = at >= 0 ? held.entries.slice(at + 1) : last !== undefined && held.entries.some(({ place }) => news.has(place)) ? held.entries.filter(({ place }) => place < last) : []
  if (!older.length) return fresh
  // The two may count the same one, and the window says only whether there are any.
  return { entries: [...fresh.entries, ...older], next: held.next, hidden: Math.max(fresh.hidden, held.hidden) }
}

/** Makes `children` what `parent` holds. What stays is not taken out: Safari ends a scroll that goes on, and the keyboard loses its place. @param {HTMLElement} parent @param {HTMLElement[]} children */
function fill(parent, children) {
  const stays = new Set(children)
  for (const old of [...parent.children]) if (!(old instanceof HTMLElement && stays.has(old))) old.remove()
  children.forEach((one, i) => {
    if (parent.children[i] !== one) parent.insertBefore(one, parent.children[i] ?? null)
  })
}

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
  /** Leads to what came below while he read. */
  const sign = el('button', 'button advise')
  sign.type = 'button'
  sign.hidden = true
  const place = el('section', 'talk', log, el('div', 'fresh', sign), foot)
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

  const where = stays(log, sign, () => id && tell(id, held?.entries[0]?.place))

  /** Which talk stands here. @type {string | undefined} */
  let id
  /** @type {Read | undefined} */
  let read
  /** Its talk; none while the first answer is on its way, null when that did not come. @type {Talk | null | undefined} */
  let held
  /** The lines that stand in the log, in their order, each by its place in the talk or by its question, with what it was drawn from and its files. @type {Map<string | HTMLElement, { from: string, line: HTMLElement, sums: string, files: HTMLElement[] }>} */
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
  /** Reads the newest entries. What was read stays when a later answer does not come. */
  const newest = reads((signal) => /** @type {Read} */ (read)(undefined, signal), (answer) => where.rested(() => put(held ? joined(answer, held) : answer)), () => where.rested(() => put(held ?? null)))
  /** The read of older entries that is on its way. @type {AbortController | undefined} */
  let digs
  /** Whether the last read of older entries got no answer. */
  let failed = false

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
  const now = () => ({ name: id, lines, entries: held?.entries.filter(known) ?? [], asks, read: !!held, more: !!held?.next && !failed })
  /** It was drawn. @param {(string | HTMLElement)[]} news what came at the end */
  function stands(news) {
    if (!where.drew(now(), news)) void older()
  }

  function draw() {
    const { activeElement } = document
    const inside = log !== activeElement && log.contains(activeElement)
    const refocus = () => {
      if (inside && activeElement instanceof HTMLElement && document.activeElement !== activeElement) (activeElement.isConnected ? activeElement : log).focus({ preventScroll: true })
    }
    if (!held) {
      const again = el('button', 'button', 'Read again')
      again.dataset.opens = ''
      again.addEventListener('click', newest.again)
      forget()
      log.replaceChildren(
        el('p', 'none quiet', held === null ? 'The talk can’t be read right now.' : 'Reading the talk…'),
        ...(held === null ? [again] : []),
        // On the way back to where he left the talk no question comes in between.
        ...(asks.length && (held === null || !id || !where.knows(id)) ? [el('ul', '', ...asks.map(waits))] : []),
      )
      refocus()
      return stands([])
    }
    const { next, hidden } = held
    const entries = held.entries.filter(known)
    /** @type {typeof lines} */
    const drawn = new Map()
    /** @type {typeof days} */
    const dated = new Map()
    // The day beside a time is the reader's own, as the time is.
    /** All that stands here in the order of its time: each question before the first sentence that is newer. @type {(Drawn | Asked)[]} */
    const all = entries.toReversed()
    for (const one of asks) {
      const at = all.findIndex((other) => !('since' in other) && after(other, one.since))
      all.splice(at < 0 ? all.length : at, 0, one)
    }
    for (const [date, own] of Map.groupBy(all, (one) => day('since' in one ? one.since : (one.at ?? one.day)))) {
      const list = own.map((entry) => {
        const from = 'since' in entry ? '' : JSON.stringify([entry, Number(patience(entry)) <= 0])
        const stood = lines.get(entry.place)
        const one = stood?.from === from ? stood : drew(entry, from, stood)
        // A question grows, and a picture that does not come leaves its name alone.
        if (one !== stood) where.watch(one.line)
        drawn.set(entry.place, one)
        return one.line
      })
      const [head, body] = days.get(date) ?? [el('h3', '', date), el('ul', '')]
      fill(body, list)
      dated.set(date, [head, body])
    }
    clearTimeout(ages)
    const soon = entries.map(patience).filter((ms) => ms !== undefined && ms > 0)
    if (soon.length) ages = setTimeout(() => where.rested(draw), Math.min(...soon.map(Number)) + 50)
    const order = [...drawn.keys()]
    const last = Math.max(...[...lines.keys()].map((key) => order.indexOf(key)))
    /** What came at the end. */
    const news = lines.size ? order.slice(last + 1) : []
    lines = drawn
    days = dated
    earlier.textContent = digs ? 'Reading…' : failed ? 'No answer. Read again' : 'Earlier'
    earlier.ariaDisabled = String(!!digs)
    fill(log, [...(next ? [earlier] : []), ...(hidden ? [less] : []), ...(days.size ? [...days.values()].flat() : [none])])
    refocus()
    stands(news)
  }

  /** Draws one anew. Its files stay the ones that stand there: a picture made again is blank until it has loaded. @param {Drawn | Asked} entry @param {string} from @param {{ sums: string, files: HTMLElement[] } | undefined} stood */
  function drew(entry, from, stood) {
    if ('since' in entry) return { from, line: waits(entry), sums: '', files: [] }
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
  }

  /** @param {Talk | null} now */
  function put(now) {
    if (held !== undefined && JSON.stringify(now) === JSON.stringify(held)) return
    held = now
    draw()
  }

  async function older() {
    const before = held?.next
    if (!read || !before || digs) return
    const mine = (digs = new AbortController())
    draw()
    const answer = await read(before, mine.signal).catch(() => null)
    if (mine.signal.aborted) return
    where.rested(() => {
      digs = undefined
      failed = !answer
      // Many new ones may have moved the end meanwhile: then the older ones are asked for again.
      if (answer && held?.next === before) {
        held = { entries: [...held.entries, ...answer.entries], next: answer.next, hidden: held.hidden + answer.hidden }
      }
      draw()
    })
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
        return same ? undefined : where.rested(draw)
      }
      this.clear()
      asks = sorted
      id = name
      read = reader
      foot.replaceChildren(...write(name, word))
      draw()
    },
    /** Reads it, and stands at the question of the card, else where `stand` says. @param {string} [key] */
    opened(key) {
      if (!where.opened(now(), key)) void older()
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
      newest.stop()
      digs?.abort()
      digs = id = read = held = undefined
      failed = false
      asks = []
      begun = false
      where.clear()
      forget()
      log.replaceChildren()
      foot.replaceChildren()
    },
  }
}
