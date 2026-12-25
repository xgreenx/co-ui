// The forms at what waits, at a role and at a task, each beside what it is about.

import { called, el } from '../dom.js'
import { nameOf, orbitOf, titleOf } from '../named.js'
import { ORBITS } from '../orbits.js'
import { over } from '../waiting.js'

/** @import { Parts, RoleSetup, Task, Word } from '../answers.js' */
/** @import { underWay } from '../orbits.js' */
/** @import { forms } from './say.js' */
/** @import { Wait } from '../waiting.js' */
/** @import { Quick } from '../press.js' */

/** Where the browser keeps, for this tab, which answers he is about to change. */
const CHANGING = 'changing'

/**
 * What stands on the button of an answer: its words, whether we advise it, and what follows it.
 * @param {string} say @param {string} then @param {boolean} [advised]
 */
export const row = (say, then, advised) => [el('b', '', say), ...(advised ? [' ', el('small', '', 'advised')] : []), ...(then ? [' ', el('span', '', then)] : [])]

/** The answer that a button of its own gives: a plain "yes". One that says more is given in words. @param {Wait} wait */
export const yes = ({ details }) => details?.choices.find(({ say }) => say.toLowerCase() === 'yes')

/**
 * Whether words are one of the answers that it offers, as `co` reads them: a phone's capital and a full stop make no other one.
 * @param {Wait} wait @param {string} text
 */
const offers = ({ details, recommend }, text) => {
  const plain = (/** @type {string} */ words) => words.trim().toLowerCase().replace(/\.+$/, '')
  return [recommend, ...(details?.choices ?? []).map(({ say }) => say)].some((say) => say !== null && (say === text.trim() || say.toLowerCase() === plain(text)))
}

/**
 * @param {ReturnType<typeof forms>} forms
 * @param {() => void} draw draws what waits again
 * @param {ReturnType<typeof underWay>} under the tasks on their way to another orbit
 * @param {(task: string) => boolean} goes whether the task's chat can still be opened
 */
export function ways({ send, button, turn }, draw, under, goes) {
  /**
   * What he said to it: the answer he gave, and what he wrote since that is none; null for words that are not shown.
   * @typedef {{ answered?: string | null, wrote?: string | null }} Said
   */
  /** What he said here, by the question as it was read, with what the list had before it. @type {Map<string, Said & { before: string }>} */
  const given = new Map()
  /** @param {Wait} wait */
  const read = ({ key, what, mark }) => `${key} ${mark ?? what}`
  /** Those whose answer he is about to change, which are open again until then, after a reload too. @type {Set<string>} */
  const changing = new Set(JSON.parse(sessionStorage.getItem(CHANGING) ?? '[]'))
  /** @param {Wait} wait @param {boolean} on */
  const change = (wait, on) => {
    if (on) changing.add(read(wait))
    else changing.delete(read(wait))
    sessionStorage.setItem(CHANGING, JSON.stringify([...changing]))
  }
  /** When the list has him answer and write last. @param {Wait} wait */
  const times = ({ answered, wrote }) => `${answered?.at} ${wrote?.at}`
  /** What he said: here, until the list has it itself. @param {Wait} wait @returns {Said} */
  const told = (wait) => {
    const here = given.get(read(wait))
    if (here?.before === times(wait)) return here
    // From here on the list says it, so one that is asked anew is open again.
    given.delete(read(wait))
    return { answered: wait.answered?.words, wrote: wait.wrote?.words }
  }

  /**
   * Keeps what he says to one. Only one of its answers ends it: anything else, a question back too, stands under it.
   * @param {Wait} wait
   */
  const keeper = (wait) => (/** @type {string} */ text, /** @type {boolean} */ back = false) => {
    const said = !back && offers(wait, text) ? { answered: text } : { answered: back ? told(wait).answered : undefined, wrote: text }
    given.set(read(wait), { ...said, before: times(wait) })
    change(wait, false)
    draw()
  }

  /** One that sends nothing by itself, so it takes a tap in its first moment too. @param {HTMLButtonElement} it */
  const opens = (it) => {
    it.dataset.opens = ''
    return it
  }

  /** One that changes only what stands here. @param {string} words @param {() => void} press */
  function plain(words, press) {
    const it = el('button', 'button', words)
    it.type = 'button'
    it.addEventListener('click', press)
    return it
  }

  return {
    /** Sends a word that has no form. */
    send,
    goes,
    /** Whether it was answered, here or before. @param {Wait} wait */
    answered: (wait) => told(wait).answered !== undefined && !changing.has(read(wait)),
    /** What he said to it, as the beginning of its line; nothing before he did. @param {Wait} wait */
    said(wait) {
      const { answered: answer } = told(wait)
      if (answer === undefined || changing.has(read(wait))) return ''
      return answer ? `You said ${answer.replace(/[.:]+$/, '')}: ` : 'You answered: '
    },
    /**
     * The forms at one that waits; none for one that is off the list.
     * @param {Wait} wait @param {'list' | 'card' | 'tile'} where a card and its tile say themselves that an answer was written down, so no window stays over them
     * @param {boolean} [acts] whether a button of its own ends it, which gives the answer `yes`, also while something holds that button
     */
    wait(wait, where = 'list', acts = false) {
      const { n, mark, details, recommend, stand, task, what } = wait
      if (n === undefined ? !task : !mark) return []
      /** What blocks a task has no number, so an answer to it is a word about the task. @param {string} text @returns {Word} */
      const words = (text) => (n === undefined || !mark ? { says: 'about', task: `${task}`, text: `“${what}”: ${text}` } : { says: 'answer', item: n, mark, text })
      const [brief, written] = [where === 'tile', where !== 'list']
      /** The buttons have the same words at each question, so they carry which one they answer. @param {HTMLElement} buttons */
      const at = (buttons) => {
        buttons.dataset.mark = mark ?? what
        buttons.dataset.key = [wait.key, ...(wait.answered ? [wait.answered.at] : [])].join(' ')
        return buttons
      }
      const { answered: answer, wrote } = told(wait)
      const keep = keeper(wait)
      const line = el('p', 'given', answer ? `You answered: ${answer}` : 'You answered.')
      // On its page the list says it itself, with its time.
      const said = brief || !wait.answered ? [line] : []
      const asked = wrote === undefined ? [] : [el('p', 'given', wrote ? `You wrote: ${wrote}` : 'You wrote to it.')]
      if (answer !== undefined && wait.question) return [...said, ...asked]
      if (answer !== undefined && !changing.has(read(wait))) {
        return [...said, ...asked, at(el('div', 'buttons', opens(plain('Change it', () => { change(wait, true); draw() }))))]
      }
      const open = (details?.choices ?? []).filter((one) => !acts || one !== yes(wait))
      const choices = open.map(({ say, then }) => {
        const one = button(`Answer: ${say}`, ({ answer }) => answer(words, wait, keep, written, say))
        if (written) one.replaceChildren(...row(say, then, say === recommend))
        one.classList.toggle('advise', say === recommend)
        return one
      })
      // Where a button of its own ends it, that one is the advice.
      if (!choices.length && recommend && !stand) {
        const one = button('', ({ answer }) => answer(words, wait, keep, written, recommend))
        one.replaceChildren(...row('As advised', recommend))
        one.classList.add('advise')
        choices.push(one)
      }
      const own = opens(button(choices.length ? 'Another answer' : 'Answer', ({ answer }) => answer(words, wait, keep, written)))
      own.classList.add('own')
      const last = answer !== undefined
        ? [opens(plain('Keep my answer', () => { change(wait, false); draw() }))]
        : brief ? [] : this.later(wait, where)
      const all = at(el('div', 'buttons says', ...choices, own, ...last))
      // The list says it beside what follows each answer.
      const ends = brief ? (details?.choices ?? []).flatMap(({ say, ends }) => (ends ? over(ends, `“${say}” ends`).map((said) => el('p', 'ends', ...said)) : [])) : []
      return [...(answer === undefined ? [] : said), ...asked, ...ends, all]
    },
    /**
     * Yes and no on the line of one that waits, or the way to change what he answered. An answer that ends a decision is
     * given where that is told, and one that waits for its button where the button stands.
     * @param {Wait} wait
     * @param {Quick | undefined} act the button that says yes, where one does; while its press is on its way nothing else is said
     * @param {() => void} unfold shows the whole of it, where its other answers stand
     * @returns {HTMLElement[]}
     */
    quick(wait, act, unfold) {
      if (act?.goes) return []
      const { answered: answer } = told(wait)
      if (answer !== undefined && !changing.has(read(wait))) {
        if (wait.question) return []
        // It comes under the finger that gave the answer, so the second tap of a quick two is not for it.
        return [plain('Change it', () => {
          change(wait, true)
          draw()
          if (!this.quick(wait, act, unfold).length) unfold()
        })]
      }
      const { n, mark, details, recommend } = wait
      if (n === undefined || !mark) return []
      /** @param {string} text @returns {Word} */
      const words = (text) => ({ says: 'answer', item: n, mark, text })
      const either = (details?.choices ?? []).filter(({ say, ends }) => !ends && /^(yes|no)$/i.test(say))
      return either.flatMap(({ say }) => {
        if (say.toLowerCase() === 'yes' && act) return act.press ? [act.press] : []
        const one = button(say, ({ answer }) => answer(words, wait, keeper(wait), true, say))
        one.classList.toggle('advise', say === recommend)
        one.dataset.mark = mark
        return [one]
      })
    },
    /** The form that puts it off; none for one that has no number. @param {Wait} wait @param {'list' | 'card' | 'tile'} where */
    later: (wait, where) => (wait.n === undefined ? [] : [opens(button('Later', ({ later }) => later(/** @type {number} */ (wait.n), wait, where !== 'list')))]),
    /** The forms at a role. @param {RoleSetup} role */
    role(role) {
      const { id, members } = role
      /** @param {boolean} more @returns {Parameters<typeof button>[1]} */
      const staff = (more) => ({ open }) => open({ title: titleOf(role), note: `The ${nameOf('manager')} does it.`, make: () => ({ says: 'staff', role: id, more }) })
      return el('div', 'buttons says', button(`Add one ${titleOf(role).toLowerCase()}`, staff(true)), ...(members.length ? [button(`Remove one ${titleOf(role).toLowerCase()}`, staff(false))] : []))
    },
    /** The forms at a task. @param {Task} task @param {Parts} parts */
    task(task, { members }) {
      const names = members?.members.map(({ name }) => name) ?? []
      const on = new Set(task.rows.flatMap(({ owners }) => owners))
      const near = [...names.filter((name) => on.has(name)), ...names.filter((name) => !on.has(name))]
      const free = names.filter((name) => !on.has(name))
      const moves = ORBITS.filter((orbit) => orbit !== task.orbit).map((to) =>
        button(`Move to ${orbitOf(to)}`, ({ move }) => {
          const way = under.start(task.id, to)
          move(task, to, { said: () => under.written(way), left: () => under.drop(way) })
        }),
      )
      const people = [
        ...(near.length ? [button('Write to a member', ({ line }) => line(near))] : []),
        ...(free.length ? [button('Put somebody on it', ({ assign }) => assign(task, free))] : []),
      ]
      const pause = task.paused
        ? turn('Continue this task', 'Members may start new work in it again.', { says: 'pause', task: task.id, on: false })
        : turn('Pause it', 'Nobody starts anything new in it. What runs goes on to its end, its merges too.', { says: 'pause', task: task.id, on: true })
      const own = task.merges_without_owner
        ? turn('Ask me before every merge', 'Nothing of it merges without your yes.', { says: 'free', task: task.id, on: false })
        : turn('Ask me only about critical pull requests', 'The others merge once their checks and reviews are done.', { says: 'free', task: task.id, on: true })
      const all = el('div', 'buttons says', ...moves, ...people, pause, own)
      // Their forms name the task and the members, which the buttons don't show.
      all.dataset.about = [task.id, called(task), ...near, '', ...free].join(', ')
      return all
    },
  }
}
