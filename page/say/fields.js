// The fields of each form the owner speaks with, loaded when the first one is opened.

import { called, el, style } from '../dom.js'
import { nameOf } from '../named.js'
import { pieceOf } from '../space/inner.js'
import { field } from './field.js'
import { form } from './form.js'
import { stamp } from './words.js'

/** @import { Orbit, Task, Word } from '../answers.js' */
/** @import { Wait } from '../waiting.js' */

// The styles come with the script.
await Promise.all([style('ask.css'), style('say/field.css')])

/** How far an item may be put off. */
const FURTHEST_DAYS = 30
/** The hour at which one comes back unless another is picked. */
const MORNING = 9

/** @param {string} words @param {HTMLElement} field */
const labelled = (words, field) => el('label', '', el('span', 'quiet', words), field)

/** @param {string} words @param {[value: string, words: string][]} all */
function pick(words, all) {
  const field = el('select', '')
  field.append(
    ...all.map(([value, words]) => {
      const one = el('option', '', words)
      one.value = value
      return one
    }),
  )
  return { field, label: labelled(words, field) }
}

/** The value of a date and time field. @param {Date} at */
const minute = (at) => stamp(at).slice(0, 16)

/**
 * @param {Parameters<typeof form>[0]} send
 * @param {(key: string) => Pick<Wait, 'answered'> | null | undefined} find the question of this key; none once it is gone, null while nothing says so
 */
export function fields(send, find) {
  const open = form(send)
  /** What was typed or picked and not sent, until the page is loaded again. @type {Map<string, ReturnType<typeof field>>} */
  const drafts = new Map()
  /** When each question had been answered as he typed to it. @type {Map<string, string | undefined>} */
  const typed = new Map()

  /** @param {string} key @param {string} words @param {() => boolean} [counts] */
  function text(key, words, counts) {
    const draft = drafts.get(key) ?? field(words, counts)
    drafts.set(key, draft)
    return draft
  }

  /**
   * An answer: `ready` as it is, or one to type.
   * @param {(text: string) => Word} says @param {Wait} wait
   * @param {(text: string, back?: boolean) => void} given @param {boolean} brief @param {string} [ready]
   */
  function answer(says, { key, what, n, mark, answered }, given, brief, ready) {
    if (ready) {
      const left = drafts.get(`answer ${key}`)
      const [text, files] = [left?.text(), left?.files().length]
      return open({ title: what, make: () => says(ready), waits: true, brief, said: () => {
        // Nothing leads back to what he had typed: the item is answered. What he typed since the press stays.
        if (left && !left.place.isConnected && left.text() === text && left.files().length === files) left.clear()
        given(ready)
      } })
    }
    typed.set(key, answered?.at)
    // Once he answered it elsewhere, or it is gone, what he typed here is old: it holds no new page back.
    const own = text(`answer ${key}`, 'Your answer', () => {
      const now = find(key)
      return now === null || (!!now && now.answered?.at === typed.get(key))
    })
    /** @param {boolean} back */
    const said = (back) => () => {
      const { length } = own.files()
      const text = own.text() || (length === 1 ? 'a file' : `${length} files`)
      own.clear()
      given(text, back)
    }
    const make = () => (own.ready() ? says(own.text()) : null)
    /** A question back, which leaves the item where it is. @returns {Word | null} */
    const back = () => (own.ready() && n !== undefined && mark ? { says: 'ask_back', item: n, mark, text: own.text() } : null)
    const other = n === undefined || !mark ? undefined : { words: 'Ask a question first', make: back, said: said(true) }
    open({ title: what, fields: [own.place], files: own.files, tools: own.tools, make, waits: true, brief, said: said(false), other })
  }

  /** @param {number} item @param {Wait} wait @param {boolean} brief */
  function later(item, wait, brief) {
    const at = el('input', '')
    at.type = 'datetime-local'
    const back = new Date()
    back.setDate(back.getDate() + 1)
    back.setHours(MORNING, 0, 0, 0)
    const last = new Date()
    last.setDate(last.getDate() + FURTHEST_DAYS)
    at.value = minute(back)
    at.min = minute(new Date())
    at.max = minute(last)
    const make = () =>
      at.value && at.validity.valid ? /** @type {const} */ ({ says: 'later', item, until: stamp(new Date(at.value)) }) : null
    const by = wait.details?.by
    const note = `Hides this until the time you pick, ${FURTHEST_DAYS} days at most.${by ? ` An answer is needed ${by}.` : ''}`
    open({ title: 'Later', note, fields: [labelled('It comes back at', at)], make, waits: true, brief })
  }

  /** @param {string[]} names */
  function line(names) {
    const { field, label } = pick('To', names.map((name) => [name, nameOf(name)]))
    const own = text('line', 'Your line')
    const make = () => (own.ready() ? /** @type {const} */ ({ says: 'line', to: field.value, text: own.text() }) : null)
    open({ title: 'Write to a member', note: `The ${nameOf('manager')} gets a copy.`, fields: [label, own.place], files: own.files, tools: own.tools, make, said: own.clear })
  }

  /** @param {Task} task @param {string[]} names */
  function assign(task, names) {
    const { field, label } = pick('Who', names.map((name) => [name, nameOf(name)]))
    open({ title: `Somebody for ${called(task)}`, fields: [label], make: () => ({ says: 'assign', member: field.value, task: task.id }) })
  }

  /** Puts a member on a task at once. @param {Task} task @param {string} member */
  function put(task, member) {
    open({ title: `${nameOf(member)} for ${called(task)}`, make: () => ({ says: 'assign', member, task: task.id }) })
  }

  /** Puts a task, or a piece of one, on another orbit at once. @param {Task} task @param {Orbit} to @param {{ said: () => void, left: () => void }} [then] */
  function move(task, to, then) {
    const at = pieceOf(task.id)
    open({ title: called(task), make: () => (at ? { says: 'row_orbit', task: at.task, row: at.piece, to } : { says: 'orbit', task: task.id, to }), ...then })
  }

  function task() {
    const own = text('task', 'What it is about')
    open({ title: 'A new task', fields: [own.place], files: own.files, tools: own.tools, make: () => (own.ready() ? { says: 'task', text: own.text() } : null), said: own.clear })
  }

  return { open, answer, later, line, assign, put, move, task }
}
