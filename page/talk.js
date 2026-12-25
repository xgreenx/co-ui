// A talk: all that was said, the newest last. It stands in any place and reads any talk.

import { clock, day, el, linked, moment, term } from './dom.js'
import { attached } from './files.js'
import { nameOf } from './named.js'
import { field } from './say/field.js'
import { LOST, SENDING, tooLong } from './say/words.js'
import { reading as reads } from './source.js'
import { still } from './still.js'
import { svg } from './svg.js'

/** @import { Said, Settled, Stands, Talk, Word, WordReader } from './answers.js' */
/** @import { sending, Went } from './say/sending.js' */

/** Reads a talk, below `before` where that is given. @typedef {(before: string | undefined, signal: AbortSignal) => Promise<Talk>} Read */

/** A member reads a word within seconds, or at the end of the step it is in. */
const LATE_MS = 2 * 60_000

/** How long the log stands still once a scroll is over. WebKit may tell of one only a quarter of a second after the key. */
const RESTS_MS = 300

/** A `question` is none of them: it stands here with its buttons, as one that waits on him. */
const KINDS = ['word', 'said', 'answer', 'note', 'merged']
/** An entry that this page draws. @typedef {Exclude<Said, { kind: 'question' }>} Drawn */
/**
 * Whether it is one: a later `co` may tell of kinds that it does not know.
 * @param {Said} entry
 * @returns {entry is Drawn}
 */
const known = (entry) => KINDS.includes(entry.kind)

/** How long until a word that nobody has read is late, in ms; none for any other. @param {Said} entry */
const patience = (entry) => (entry.kind === 'word' && (entry.stands?.is === 'sent' || entry.stands?.is === 'unsent') ? Date.parse(entry.stands.since) + LATE_MS - Date.now() : undefined)

/** The decisions that stand on a sentence. @param {Settled[]} settled */
const outcome = (settled) =>
  settled.map(({ id, text, replaced_by }) =>
    el('p', `settled${replaced_by ? ' over' : ''}`, el('small', '', replaced_by ? `Decision, replaced by ${replaced_by}` : 'Decision'), text ?? `${id}, not shown here`),
  )

/** Whether those who were asked have read a sentence. @param {WordReader[]} readers */
function reading(readers) {
  const asked = readers.filter((reader) => reader.asked)
  const names = (/** @type {WordReader[]} */ some) => some.map(({ member }) => (member ? nameOf(member) : 'a member')).join(', ')
  const read = asked.filter((reader) => reader.read)
  const until = asked.find((reader) => reader.until)?.until
  if (read.length) return `Read by ${names(read)}${until ? `, waits ${term(until)}` : ''}`
  return asked.length ? `Not read yet by ${names(asked)}` : 'On its way'
}

/** Who has a word that is not answered yet, and what they wait for. @param {Extract<Stands, { by: string | null }>} stands @param {WordReader[]} readers */
function having({ is, by, since }, readers) {
  const until = readers.find((reader) => reader.member === by && reader.until)?.until
  const has = [by ? nameOf(by) : 'A member', is === 'writing' ? 'is on it' : 'has it', ...(since ? [`since ${moment(since)}`] : [])].join(' ') + (until ? `, waits ${term(until)}` : '')
  const said = el('strong', is, has)
  // Three dots that move, as where somebody writes.
  if (is === 'writing') said.prepend(el('span', 'dots', el('i', ''), el('i', ''), el('i', '')))
  return said
}

/** @param {Extract<Stands, { is: 'unsent' | 'sent' }>} stands @param {boolean} late */
const sent = (stands, late) => {
  if (stands.is === 'unsent') return late ? 'Not sent to anybody yet' : 'On its way'
  const to = stands.to && nameOf(stands.to)
  if (late) return `Nobody has read it yet${to ? `, it waits for ${to}` : ''}`
  return to ? `Sent to ${to}` : 'Sent'
}

/** @param {Drawn} entry @param {HTMLElement[]} files as `attached` made them */
function line(entry, files) {
  const time = entry.at ? clock(new Date(entry.at)) : ''
  /** @param {...string} words */
  const foot = (...words) => el('small', 'quiet', [...words, time].filter(Boolean).join(' · '))
  if (entry.kind === 'merged') return el('li', 'theirs', el('p', '', ...linked(entry.prs.join(' '))), foot('Merged'))
  if (entry.kind === 'answer' || entry.kind === 'note') {
    return el('li', 'theirs', el('p', '', ...(entry.text === null ? [`${entry.kind === 'note' ? 'A note' : 'An answer'} that is not shown here`] : linked(entry.text))), ...files, foot(entry.by ? nameOf(entry.by) : 'A member'))
  }
  const words = entry.kind === 'word' && !entry.stands ? foot(reading(entry.readers)) : foot()
  if (entry.kind === 'word' && entry.stands) {
    const { stands, readers } = entry
    words.prepend(stands.is === 'sent' || stands.is === 'unsent' ? el('strong', 'sent', sent(stands, Number(patience(entry)) <= 0)) : having(stands, readers), ...(time ? [' · '] : []))
  }
  return el('li', 'yours', el('p', '', ...linked(entry.text)), ...files, words, ...outcome(entry.settled))
}

/** One that waits on the owner, with the buttons that answer it. @typedef {{ key: string, place: HTMLElement, since: string, open: boolean }} Asked */

/** Whether a sentence was said after `since`; one without a time stands at the start of its day. @param {Said} entry @param {string} since */
const after = (entry, since) => (entry.at ? Date.parse(entry.at) > Date.parse(since) : entry.day > since.slice(0, 10))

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
 * @param {(name: string, place: string) => Promise<unknown>} seen hears how far he has seen a talk
 */
export function talk(send, seen) {
  const log = el('div', 'log')
  log.tabIndex = 0
  log.role = 'region'
  log.ariaLabel = 'What was said'
  const settle = still([log])
  const foot = el('div', 'write')
  /** Leads to what came below while he read. */
  const sign = el('button', 'button advise')
  sign.type = 'button'
  sign.hidden = true
  sign.addEventListener('click', below)
  const place = el('section', 'talk', log, el('div', 'fresh', sign), foot)
  /** How far he has seen each talk, as last told. @type {Map<string, string>} */
  const told = new Map()
  /** The talks where nobody heard of it: told once more when they are read again. @type {Set<string>} */
  const unheard = new Set()
  /** What was typed or picked in each talk and not sent, until the page is loaded again. @type {Map<string, HTMLElement[]>} */
  const drafts = new Map()

  /** The field below the talk named `name`. @param {string} name @param {(text: string) => Word} word */
  function writes(name, word) {
    const own = field('Write here')
    own.rows(1)
    const go = el('button', 'button advise', svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M12 19V5m-6 6 6-6 6 6' })))
    go.type = 'button'
    go.ariaLabel = go.title = 'Send'
    const inputs = el('fieldset', '', own.tools, own.place, go)
    inputs.ariaLabel = 'Write in this talk'
    const told = el('p', 'going')
    told.role = 'status'
    const check = () => {
      const long = tooLong(own.text())
      go.disabled = !own.ready() || !!long
      told.replaceChildren(long)
    }

    /** @param {string} why */
    function edit(why) {
      inputs.disabled = false
      check()
      if (why) told.replaceChildren(why)
      // The browser drops the focus of what was disabled to what holds it, and Safari only some time later.
      const at = document.activeElement
      if (at?.contains(inputs) || inputs.contains(at)) own.focus()
    }

    /** @param {Went} answer */
    function went(answer) {
      if ('refused' in answer) return edit(answer.refused)
      if ('said' in answer) {
        own.clear()
        edit('')
        // Another talk may stand here by now.
        if (name !== id) return
        if (!held?.entries.some((one) => one.kind === 'word' && one.id === answer.said.id)) sentence = answer.said.id
        log.scrollTop = log.scrollHeight
        look()
        return newest.again()
      }
      /** @param {string} words @param {() => void} press */
      const button = (words, press) => {
        const made = el('button', 'button', words)
        made.type = 'button'
        made.addEventListener('click', press)
        return made
      }
      const again = button('Send it again', () => {
        told.replaceChildren(SENDING)
        void answer.again().then(went)
      })
      told.replaceChildren(LOST, again, button('Leave it', () => edit('')))
    }

    async function press() {
      if (inputs.disabled || go.disabled) return
      inputs.disabled = true
      told.replaceChildren(SENDING)
      went(await send(word(own.text()), own.files()))
    }
    go.addEventListener('click', () => void press())
    inputs.addEventListener('input', check)
    inputs.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey || !(event.target instanceof HTMLTextAreaElement)) return
      // On a phone the key makes a new line, and in a word that is still being composed it ends the word.
      if (event.isComposing || !matchMedia('(pointer: fine)').matches) return
      event.preventDefault()
      if (!event.repeat) void press()
    })
    check()
    return [told, inputs]
  }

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
  const less = el('p', 'none quiet', 'Some of what was said is not shown here.')
  const none = el('p', 'none quiet', 'Nothing said here yet.')
  /** Where each line stood when the log was measured: from its top to the line's, and to its end. @type {[string | HTMLElement, number, number][]} */
  let tops = []
  /** How high all of it was then. */
  let tall = 0
  /** What he pressed last, and where it stood. @type {[HTMLElement, number] | undefined} */
  let hand
  /** The innermost part that is cut at the upper edge, or else begins first below it, and where it stood. @type {[HTMLElement, number] | undefined} */
  let edge
  /** How far down the log stood when he last saw it. */
  let stood = 0
  /** His own sentence that was just sent: it alone brings the log to its end. @type {string | undefined} */
  let sentence
  /**
   * Where he left each talk: lines by how far below the upper edge they stood, the newest one, and what he had not seen.
   * No text is in it. @type {Map<string, { lines: [string | HTMLElement, number][], last: string | undefined, unseen: (string | HTMLElement)[] }>}
   */
  const left = new Map()
  /** Until the next word that nobody has read is late. @type {ReturnType<typeof setTimeout> | undefined} */
  let ages
  /** What came below while he read, and he has not seen. @type {Set<string | HTMLElement>} */
  const unseen = new Set()
  /** What waits on the owner in it, the oldest first. @type {Asked[]} */
  let asks = []
  /** The one of them to go to, by its key. @type {string | undefined} */
  let sought
  /** How far down the page itself is taking the log, until it is there or he scrolls. @type {number | undefined} */
  let jump
  /** Until the log has rested for a moment after a scroll, or after what may begin one. @type {number | undefined} */
  let runs
  /** What waits for that. @type {(() => void)[]} */
  let late = []
  /** Whether it was just opened, so that its first answer still says where it stands. */
  let opens = false
  /** Whether it was opened: until then nothing of it is read. */
  let begun = false
  const earlier = el('button', 'button')
  earlier.dataset.opens = ''
  earlier.addEventListener('click', () => void older())
  /** Reads the newest entries. What was read stays when a later answer does not come. */
  const newest = reads((signal) => /** @type {Read} */ (read)(undefined, signal), (answer) => rested(() => put(held ? joined(answer, held) : answer)), () => rested(() => put(held ?? null)))
  /** The read of older entries that is on its way. @type {AbortController | undefined} */
  let digs
  /** Whether the last read of older entries got no answer. */
  let failed = false

  /** How far `one` stands from the top of all that the log holds. The page may still grow into its place, and is measured smaller than it is. @param {Element} one */
  function top(one) {
    const box = log.getBoundingClientRect()
    // Not `offsetHeight`: it is rounded, which is many pixels for a line that stands far away.
    const height = Number.parseFloat(getComputedStyle(log).height)
    return log.scrollTop + ((one.getBoundingClientRect().top - box.top) * height) / (box.height || 1)
  }

  /** Notes how far he is, and what he has seen. */
  function look() {
    if (!log.clientHeight) return
    const [from, to] = [log.scrollTop, log.scrollTop + log.clientHeight]
    if (from !== stood) hand = undefined
    stood = from
    if (id && held && !opens && log.scrollHeight - to < 24) tell(id, held.entries[0]?.place)
    // What a jump went past is not below any more.
    for (const [key, begins] of tops) if (begins < to) unseen.delete(key)
    sign.hidden = !unseen.size
    sign.textContent = `${unseen.size} new below`
    const first = tops.findIndex(([, , ends]) => ends > from)
    edge = first < 0 ? undefined : cut(shows(tops[first][0]), from)
    // While the talk is on its way to where he left it, it stands nowhere yet.
    if (!id || opens || !held || first < 0) return
    const near = tops.slice(first)
    const said = near.find(([key]) => typeof key === 'string') ?? tops.findLast(([key]) => typeof key === 'string')
    left.set(id, {
      lines: [near[0], ...(said ? [said] : [])].map(([key, begins]) => [key, begins - from]),
      last: held.entries.find(known)?.place,
      unseen: [...unseen],
    })
  }

  /**
   * Tells that all of a talk down to its newest entry was seen. One that this page cannot draw counts too: else it stays new for good.
   * @param {string} name @param {string | undefined} last
   */
  function tell(name, last) {
    if (!last || document.hidden || last === told.get(name)) return
    told.set(name, last)
    seen(name, last).catch(() => unheard.add(name))
  }

  /** The innermost part of `one` that the edge at `from` cuts, or else the first one below it. @param {HTMLElement | undefined} one @param {number} from @returns {[HTMLElement, number] | undefined} */
  function cut(one, from) {
    if (!one) return
    const at = top(one)
    if (at < from) {
      for (const part of one.children) {
        if (part instanceof HTMLElement && part.offsetHeight && top(part) + part.offsetHeight > from) return cut(part, from)
      }
    }
    return [one, at]
  }

  /** Measures where each line stands. */
  function measure() {
    tall = log.scrollHeight
    // Until the first answer the questions stand alone.
    const stands = lines.size ? [...lines].map(([key, { line }]) => /** @type {const} */ ([key, line])) : asks.map(({ place }) => /** @type {const} */ ([place, place]))
    tops = stands.map(([key, line]) => {
      const at = top(line)
      return [key, at, at + line.offsetHeight]
    })
  }

  /** What stands in the log for `key`, if anything does. @param {string | HTMLElement} key */
  const shows = (key) => lines.get(key)?.line ?? (key instanceof HTMLElement && log.contains(key) ? key : undefined)

  /** Puts back what he sees where something above it grew, shrank, came or went. */
  function keep() {
    if (!log.clientHeight) return
    const { scrollTop, scrollHeight, clientHeight } = log
    // A log that shrank under him was already cut to its new end. Where he scrolled further down since, he was near the old one.
    const shrank = scrollHeight < tall && scrollHeight - clientHeight - scrollTop < 1
    const from = !shrank ? scrollTop : scrollTop <= stood ? stood : tall - clientHeight
    const seen = tops.filter(([, begins, ends]) => begins < from + clientHeight && ends > from)
    // What he pressed, then what is cut at the upper edge: he reads on from there, whatever grows below it.
    for (const [key, was] of [...(hand ? [hand] : []), ...(edge && from === stood ? [edge] : []), ...seen]) {
      const one = shows(key)
      if (!one) continue
      const moved = top(one) - was
      // Less is what rounding leaves, and a write would end a scroll that goes on.
      if (Math.abs(moved) >= 2) log.scrollTop = from + moved
      break
    }
    measure()
    look()
    settle()
  }

  /** Goes to the first line that he has not seen. */
  function below() {
    const first = [...lines].find(([key]) => unseen.has(key))?.[1].line
    log.focus({ preventScroll: true })
    if (!first) return
    jump = Math.min(top(first) - 12, log.scrollHeight - log.clientHeight)
    log.scrollTo({ top: jump, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    settle.anew()
  }

  /** Does it at once, or when no scroll goes on: some browsers end one where the page puts back what he sees. @param {() => void} does */
  function rested(does) {
    if (runs === undefined) does()
    else late.push(does)
  }

  /** A scroll goes on, or his hand may begin one. */
  function run() {
    if (runs !== undefined) cancelAnimationFrame(runs)
    let [at, since] = [log.scrollTop, performance.now()]
    // Looks at each picture: under load a timer ends, and an event comes, out of step with what he sees.
    const rests = () => {
      if (log.scrollTop !== at) [at, since] = [log.scrollTop, performance.now()]
      if (performance.now() - since < RESTS_MS) return void (runs = requestAnimationFrame(rests))
      runs = undefined
      for (const does of late.splice(0)) does()
    }
    runs = requestAnimationFrame(rests)
  }

  log.addEventListener('scroll', () => {
    // Where the page itself put the log, `look` has noted it already.
    if (log.scrollTop !== stood) run()
    if (log.scrollHeight === tall) look()
    else keep()
    if (jump === undefined) return
    settle.anew()
    if (Math.abs(log.scrollTop - jump) < 2) jump = undefined
  }, { passive: true })
  // Once he scrolls himself, neither the first answer nor his own sentence moves anything.
  for (const moves of ['wheel', 'touchmove', 'keydown', 'pointerdown']) {
    log.addEventListener(moves, () => {
      opens = false
      sentence = jump = undefined
      if (moves !== 'pointerdown') run()
    }, { passive: true })
  }
  document.addEventListener('visibilitychange', look)
  // What he presses stays under his hand, also where it unfolds.
  log.addEventListener('click', ({ target }) => {
    look()
    if (target instanceof HTMLElement) hand = [target, top(target)]
  }, { capture: true })
  // What the page changes is made good before it is drawn; a picture that comes, or a window that turns, right after.
  new MutationObserver(keep).observe(log, { subtree: true, childList: true, characterData: true })
  const grows = new ResizeObserver(keep)
  grows.observe(log)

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
        el('p', 'none quiet', held === null ? 'The talk has no answer now.' : 'Reading the talk…'),
        ...(held === null ? [again] : []),
        // On the way back to where he left the talk no question comes in between.
        ...(asks.length && (held === null || !id || !left.has(id)) ? [el('ul', '', ...asks.map(waits))] : []),
      )
      refocus()
      return stand()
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
        if (one !== stood) grows.observe(one.line, { box: 'border-box' })
        drawn.set(entry.place, one)
        return one.line
      })
      const [head, body] = days.get(date) ?? [el('h3', '', date), el('ul', '')]
      fill(body, list)
      dated.set(date, [head, body])
    }
    clearTimeout(ages)
    const soon = entries.map(patience).filter((ms) => ms !== undefined && ms > 0)
    if (soon.length) ages = setTimeout(() => rested(draw), Math.min(...soon.map(Number)) + 50)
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
    for (const key of unseen) if (!lines.has(key)) unseen.delete(key)
    for (const key of news) unseen.add(key)
    keep()
    if (opens) return stand()
    if (!sentence || !entries.some((one) => one.kind === 'word' && one.id === sentence)) return
    sentence = undefined
    log.scrollTop = log.scrollHeight
    look()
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

  /** Goes to the question that is sought; else where he left this talk in this visit; the first time to the oldest question that is open, else to the newest sentence. */
  function stand() {
    const was = id === undefined ? undefined : left.get(id)
    const [key, below] = was?.lines.find(([one]) => lines.has(one)) ?? []
    // He read further up than the newest entries reach.
    const named = asks.find((one) => one.key === sought)?.place
    if (!named && was && held?.next && key === undefined && !failed) return void older()
    if (was && key !== undefined && below !== undefined) {
      const order = [...lines.keys()]
      const last = was.last === undefined ? -1 : order.indexOf(was.last)
      for (const one of [...was.unseen, ...(last < 0 ? [] : order.slice(last + 1))]) if (lines.has(one)) unseen.add(one)
      log.scrollTop = named ? top(named) : top(/** @type {{ line: HTMLElement }} */ (lines.get(key)).line) - below
    } else {
      const first = named ?? asks.find(({ open }) => open)?.place
      log.scrollTop = first ? top(first) : log.scrollHeight
    }
    // What comes with the first answer moves it once more.
    if (held) opens = false
    measure()
    look()
    settle.anew()
  }

  /** Nothing that was drawn stands any more. */
  function forget() {
    lines = new Map()
    days = new Map()
    tops = []
    edge = undefined
    clearTimeout(ages)
    unseen.clear()
    sign.hidden = true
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
    rested(() => {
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
        return same ? undefined : rested(draw)
      }
      this.clear()
      asks = sorted
      id = name
      read = reader
      const draft = drafts.get(name) ?? writes(name, word)
      drafts.set(name, draft)
      foot.replaceChildren(...draft)
      draw()
    },
    /** Reads it, and stands at the question of the card, else where `stand` says. @param {string} [key] */
    opened(key) {
      opens = true
      sought = key
      stand()
      if (begun) return
      begun = true
      newest.again()
    },
    /** Reads what was said since. */
    again() {
      if (!begun || !id) return
      if (unheard.delete(id)) {
        told.delete(id)
        look()
      }
      newest.again()
    },
    /** A member began or ended a turn, which only changes what stands at a word without an answer. */
    turned: () => void (id && held?.entries.some((one) => one.kind === 'word' && one.stands) && newest.again()),
    /** No text of a talk that may no longer be shown stays in the page. */
    clear() {
      newest.stop()
      digs?.abort()
      digs = id = read = held = sentence = sought = undefined
      failed = false
      asks = []
      opens = begun = false
      if (runs !== undefined) cancelAnimationFrame(runs)
      runs = undefined
      late = []
      forget()
      log.replaceChildren()
      foot.replaceChildren()
    },
  }
}
