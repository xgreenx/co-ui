// Where he stands in a talk. Only his own scroll, press or sentence moves him: what comes, grows or goes above him is
// made good, and what is out of his sight has a sign that leads to it.

import { button } from '../dom.js'
import { gentle } from '../gentle.js'
import { still } from '../still.js'

/** @import { Asked } from '../talk.js' */
/** @import { Drawn } from './line.js' */

/** What the log shows: which talk, its lines from the oldest, the entries they were drawn from, the newest first, the questions among them, whether it was read, and whether older ones can be. @typedef {{ name: string | undefined, lines: Map<string, { line: HTMLElement }>, entries: Drawn[], asks: Asked[], read: boolean, more: boolean }} Stands */

/** What a question is called among the lines of the log. No place in a talk begins so. @param {{ key: string }} asked */
export const called = ({ key }) => `?${key}`

/**
 * @param {HTMLElement} log
 * @param {() => void} ended hears that he has seen the end
 */
export function stays(log, ended) {
  const settle = still([log])
  /** @type {Stands} */
  let now = { name: undefined, lines: new Map(), entries: [], asks: [], read: false, more: false }
  /** What came below him, and he has not seen. @type {Set<string>} */
  const unseen = new Set()
  /** What he sees, each with how far down the log's content it began: the innermost part at the upper edge, then its line, then the lines below. The first of them that is still there holds his place. @type {{ one: HTMLElement, key: string, at: number }[]} */
  let marks = []
  /** How far down he was then, and how high all of it. */
  let [stood, tall] = [0, 0]
  /** Where his press leads once the talk is read: to its end, to a question, or back to where he stood in it. @type {'end' | 'back' | { key: string } | undefined} */
  let goal
  /** Where he stood when the log was emptied. @type {{ name: string, key: string, below: number } | undefined} */
  let left
  /** His own sentence that is on its way into the log. @type {string | undefined} */
  let sentence
  /** Where a press of his is rolling the log to. @type {number | undefined} */
  let rolls
  /** The height of his pointer while it rests over the log. @type {number | undefined} */
  let points
  /** The line that is kept from sliding up under it. @type {HTMLElement | undefined} */
  let held

  // A press on a sign sends nothing.
  const fresh = button('', () => goes([...now.lines].find(([key]) => unseen.has(key))?.[1].line))
  const asks = button('', () => goes(out()[0]?.place))
  for (const sign of [fresh, asks]) sign.dataset.opens = ''

  /** How far down the log's content `one` begins. While the page grows into its place it is measured smaller than it is. @param {Element} one */
  function top(one) {
    const box = log.getBoundingClientRect()
    // Not `offsetHeight`: it is rounded, which is many pixels for a line that stands far away.
    const height = Number.parseFloat(getComputedStyle(log).height)
    return log.scrollTop + ((one.getBoundingClientRect().top - box.top) * height) / (box.height || 1)
  }

  /** The open questions that he does not see, the oldest first. */
  function out() {
    const [from, to] = [log.scrollTop, log.scrollTop + log.clientHeight]
    return now.asks.filter(({ open, place }) => open && log.contains(place) && (top(place) >= to || top(place) + place.offsetHeight <= from))
  }

  /** Shows a sign with these words, or none. The same words stay as they stand: Safari sends no click to a button whose text is put in anew under the finger. @param {HTMLElement} sign @param {number} many @param {string} words */
  function says(sign, many, words) {
    sign.hidden = !many
    if (many && sign.textContent !== words) sign.textContent = words
  }

  /** Notes where he stands and what he has seen. */
  function look() {
    if (!log.clientHeight || !now.read) return
    stood = log.scrollTop
    tall = log.scrollHeight
    const to = stood + log.clientHeight
    if (tall - to < 24) ended()
    for (const key of unseen) if (top(/** @type {{ line: HTMLElement }} */ (now.lines.get(key)).line) < to) unseen.delete(key)
    says(fresh, unseen.size, `${unseen.size} new below`)
    const hides = out()
    const above = !!hides[0] && top(hides[0].place) < stood
    const same = hides.filter(({ place }) => top(place) < stood === above).length
    says(asks, same, `${same === 1 ? 'A question' : `${same} questions`} ${above ? 'above' : 'below'}`)
    marks = [...now.lines].flatMap(([key, { line }]) => {
      const at = top(line)
      return at < to && at + line.offsetHeight > stood ? { one: line, key, at } : []
    })
    const [first] = marks
    if (!first) return
    let part = first.one
    for (let inner; top(part) < stood; part = inner) {
      inner = [...part.children].find((one) => one instanceof HTMLElement && one.offsetHeight && top(one) + one.offsetHeight > stood)
      if (!(inner instanceof HTMLElement)) break
    }
    if (part !== first.one) marks.unshift({ one: part, key: '', at: top(part) })
  }

  /** Nothing is kept from sliding any more. */
  function free() {
    if (held) held.style.marginTop = ''
    held = undefined
    log.style.paddingBottom = ''
  }

  /** Keeps under his eyes what he sees, however much changed above it. */
  function keep() {
    if (!log.clientHeight || !now.read) return
    const there = marks.flatMap(({ one, key, at }) => {
      const stands = log.contains(one) ? one : now.lines.get(key)?.line
      return stands ? { stands, key, at } : []
    })
    // What his pointer rests on stays under it, whatever comes, grows or goes.
    const hand = points === undefined ? undefined : stood + points - log.getBoundingClientRect().top
    const at = hand === undefined ? undefined : there.findLast(({ key, at }) => key && at <= hand)
    const first = at ?? there[0]
    if (first) {
      const { scrollTop, scrollHeight, clientHeight } = log
      // The browser has cut a log that shrank under him to its new end already.
      const from = scrollHeight < tall && scrollHeight - clientHeight - scrollTop < 1 ? Math.max(scrollTop, stood) : scrollTop
      const moved = top(first.stands) - first.at
      if (hand !== undefined) {
        const next = there.find(({ key, at }) => key && at > hand)
        const slid = next ? next.at - first.at - (top(next.stands) - top(first.stands)) : 0
        if (next && slid >= 2) {
          free()
          held = next.stands
          held.style.marginTop = `${slid}px`
        }
        const short = from + moved - (log.scrollHeight - log.clientHeight)
        if (short >= 2) log.style.paddingBottom = `${short + Number.parseFloat(getComputedStyle(log).paddingBottom)}px`
      }
      // Less is what rounding leaves, and Safari ends a scroll that goes on at any write.
      if (Math.abs(moved) >= 2) log.scrollTop = from + moved
    }
    look()
    settle()
  }

  /** Brings the log to `at` by his press. @param {number} at */
  function put(at) {
    rolls = undefined
    log.scrollTop = at
    look()
    settle.anew()
  }

  /** @param {HTMLElement | undefined} one */
  function goes(one) {
    // The sign that he pressed goes.
    log.focus({ preventScroll: true })
    if (one) {
      rolls = Math.max(0, Math.min(top(one) - 12, log.scrollHeight - log.clientHeight))
      log.scrollTo({ top: rolls, behavior: gentle.matches ? 'instant' : 'smooth' })
    }
    settle.anew()
  }

  // The browser tells of the cut of a log that shrank as of a scroll.
  log.addEventListener('scroll', () => {
    if (log.scrollHeight === tall) look()
    else keep()
    if (rolls === undefined) return
    // What rolls into sight takes no tap before it has stood for a moment.
    settle.anew()
    if (Math.abs(log.scrollTop - rolls) < 2) rolls = undefined
  }, { passive: true })
  // He may stop it on its way.
  log.addEventListener('scrollend', () => { rolls = undefined })
  document.addEventListener('visibilitychange', look)
  // A finger rests nowhere.
  log.addEventListener('pointermove', ({ pointerType, clientY }) => {
    if (pointerType === 'touch') return
    points = clientY
  }, { passive: true })
  log.addEventListener('pointerleave', () => {
    points = undefined
    if (!held && !log.style.paddingBottom) return
    free()
    keep()
  })
  const grows = new ResizeObserver(keep)
  grows.observe(log)

  return {
    look,
    signs: [asks, fresh],
    /** Hears where `line` grows. @param {HTMLElement} line */
    watch: (line) => grows.observe(line, { box: 'border-box' }),
    /** The log was drawn. @param {Stands} drawn @param {string[]} [news] what came at the end @returns {boolean} false where older ones have to be read first */
    drew(drawn, news = []) {
      now = drawn
      const { lines, asks, read, more } = now
      if (!read) return true
      for (const key of unseen) if (!lines.has(key)) unseen.delete(key)
      if (goal) {
        const back = goal === 'back' && left?.name === now.name ? left : undefined
        const stands = back && lines.get(back.key)?.line
        if (back && !stands && more) return false
        const { key } = typeof goal === 'object' ? goal : {}
        const asked = asks.find((one) => one.key === key)?.place
        goal = undefined
        put(back && stands ? top(stands) - back.below : asked ? top(asked) - 12 : log.scrollHeight)
        return true
      }
      const ends = tall - stood - log.clientHeight < 24
      for (const key of news) unseen.add(key)
      keep()
      if (!sentence || !now.entries.some((one) => one.kind === 'word' && one.id === sentence)) return true
      sentence = undefined
      if (ends) put(log.scrollHeight)
      return true
    },
    /** His press opened the talk, or led to its question of this key; or the page drew it anew, and he stands where he stood. @param {Stands} drawn @param {{ key?: string, anew?: boolean }} how @returns {boolean} as `drew` */
    opened(drawn, { key, anew }) {
      goal = key !== undefined ? { key } : anew ? 'back' : 'end'
      return this.drew(drawn)
    },
    /** His own sentence was written down, and is what he sees next. @param {string} said @param {boolean} stands whether it stands here already */
    sent(said, stands) {
      if (!stands) sentence = said
      put(log.scrollHeight)
    },
    /** Another talk comes, or none. */
    clear() {
      const seen = marks.find(({ key }) => now.lines.has(key))
      const line = seen && now.lines.get(seen.key)?.line
      if (now.name !== undefined && line && log.clientHeight) left = { name: now.name, key: seen.key, below: top(line) - log.scrollTop }
      now = { name: undefined, lines: new Map(), entries: [], asks: [], read: false, more: false }
      marks = []
      goal = sentence = rolls = undefined
      free()
      unseen.clear()
      fresh.hidden = asks.hidden = true
    },
  }
}
