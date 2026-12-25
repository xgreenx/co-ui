// The forms at what waits, at a role and at a task, each beside what it is about.

import { called, el } from '../dom.js'
import { nameOf, titleOf } from '../named.js'
import { over } from '../waiting.js'

/** @import { Orbit, Parts, RoleSetup, Task, Word } from '../answers.js' */
/** @import { forms } from './say.js' */
/** @import { Wait } from '../waiting.js' */

/**
 * What stands on the button of an answer: its words, whether we advise it, and what follows it.
 * @param {string} say @param {string} then @param {boolean} [advised]
 */
export const row = (say, then, advised) => [el('b', '', say), ...(advised ? [' ', el('small', '', 'advised')] : []), ...(then ? [' ', el('span', '', then)] : [])]

/** The answer that a button of its own gives: a plain "yes". One that says more is given in words. @param {Wait} wait */
export const yes = ({ details }) => details?.choices.find(({ say }) => say.toLowerCase() === 'yes')

/** @type {[Orbit, string][]} */
const ORBITS = [['now', 'Now'], ['next', 'Next'], ['later', 'Later']]

/**
 * @param {ReturnType<typeof forms>} forms
 * @param {() => void} draw draws what waits again
 */
export function ways({ send, button, turn }, draw) {
  /** What was answered here, by the question as it was read, with the time of the answer that the list had before it. @type {Map<string, { text: string, before: string | undefined }>} */
  const given = new Map()
  /** @param {Wait} wait */
  const read = ({ key, what, mark }) => `${key} ${mark ?? what}`
  /** Those whose answer he is about to change, which are open again until then. @type {Set<string>} */
  const changing = new Set()
  /** What he answered: here, until the list has it itself; null where its words are not shown. @param {Wait} wait */
  const told = (wait) => {
    const here = given.get(read(wait))
    const { answered } = wait
    if (here === undefined) return answered?.words
    if (!answered || answered.at === here.before) return here.text
    // From here on the list says it, so one that is asked anew is open again.
    given.delete(read(wait))
    return answered.words
  }

  /** One that opens no form. @param {string} words @param {() => void} press */
  function plain(words, press) {
    const it = el('button', 'button', words)
    it.type = 'button'
    it.addEventListener('click', press)
    return it
  }

  return {
    /** Sends a word that has no form. */
    send,
    /** Whether it was answered, here or before. @param {Wait} wait */
    answered: (wait) => told(wait) !== undefined && !changing.has(read(wait)),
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
      /** @param {string} text */
      const keep = (text) => {
        given.set(read(wait), { text, before: wait.answered?.at })
        changing.delete(read(wait))
        draw()
      }
      const answer = told(wait)
      const line = el('p', 'given', answer ? `You answered: ${answer}` : 'You answered.')
      // On its page the list says it itself, with its time.
      const said = brief || !wait.answered ? [line] : []
      if (answer !== undefined && wait.question) return said
      if (answer !== undefined && !changing.has(read(wait))) {
        return [...said, at(el('div', 'buttons', plain('Change it', () => { changing.add(read(wait)); draw() })))]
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
      const own = button(choices.length ? 'Another answer' : 'Answer', ({ answer }) => answer(words, wait, keep, written))
      own.classList.add('own')
      const last = answer !== undefined
        ? [plain('Keep it', () => { changing.delete(read(wait)); draw() })]
        : brief ? [] : this.later(wait, where)
      const all = at(el('div', 'buttons says', ...choices, own, ...last))
      // The list says it beside what follows each answer.
      const ends = brief ? (details?.choices ?? []).flatMap(({ say, ends }) => (ends ? over(ends).map((text, at) => el('p', 'ends', at ? text : `“${say}” ends ${text}`)) : [])) : []
      return [...(answer === undefined ? [] : said), ...ends, all]
    },
    /**
     * Yes and no on the line of one that waits, or what he answered. An answer that ends a decision is given where that
     * is told, and one that waits for its button where the button stands.
     * @param {Wait} wait
     * @param {HTMLElement | null} [press] the button that says yes; null while it takes no press here
     */
    quick(wait, press) {
      const answer = told(wait)
      if (answer !== undefined) return [el('span', 'given', answer ? `You answered: ${answer}` : 'You answered.')]
      const { n, mark, details, recommend } = wait
      if (n === undefined || !mark) return []
      /** @param {string} text @returns {Word} */
      const words = (text) => ({ says: 'answer', item: n, mark, text })
      const plain = (details?.choices ?? []).filter(({ say, ends }) => !ends && /^(yes|no)$/i.test(say))
      return plain.flatMap(({ say }) => {
        if (say.toLowerCase() === 'yes' && press !== undefined) return press ? [press] : []
        const one = button(say, ({ answer }) => answer(words, wait, (text) => {
          given.set(read(wait), { text, before: wait.answered?.at })
          draw()
        }, true, say))
        one.classList.toggle('advise', say === recommend)
        one.dataset.mark = mark
        return [one]
      })
    },
    /** The form that puts it off; none for one that has no number. @param {Wait} wait @param {'list' | 'card' | 'tile'} where */
    later: (wait, where) => (wait.n === undefined ? [] : [button('Later', ({ later }) => later(/** @type {number} */ (wait.n), wait, where !== 'list'))]),
    /** The forms at a role. @param {RoleSetup} role */
    role(role) {
      const { id, members } = role
      /** @param {boolean} more @returns {Parameters<typeof button>[1]} */
      const staff = (more) => ({ open }) => open({ title: titleOf(role), note: `The ${nameOf('manager')} does it.`, make: () => ({ says: 'staff', role: id, more }) })
      return el('div', 'buttons says', button('One more', staff(true)), ...(members.length ? [button('One fewer', staff(false))] : []))
    },
    /** The forms at a task. @param {Task} task @param {Parts} parts */
    task(task, { members }) {
      const names = members?.members.map(({ name }) => name) ?? []
      const on = new Set(task.rows.flatMap(({ owners }) => owners))
      const near = [...names.filter((name) => on.has(name)), ...names.filter((name) => !on.has(name))]
      const free = names.filter((name) => !on.has(name))
      const moves = ORBITS.filter(([orbit]) => orbit !== task.orbit).map(([to, words]) =>
        button(`Move to ${words}`, ({ open }) => open({ title: called(task), make: () => ({ says: 'orbit', task: task.id, to }) })),
      )
      const people = [
        ...(near.length ? [button('Write to a member', ({ line }) => line(near))] : []),
        ...(free.length ? [button('Put somebody on it', ({ assign }) => assign(task, free))] : []),
      ]
      const pause = task.paused
        ? turn('Let it go on', 'Members may take its free pieces again.', { says: 'pause', task: task.id, on: false })
        : turn('Pause it', 'Nobody starts anything new in it. What runs goes on to its end, its merges too.', { says: 'pause', task: task.id, on: true })
      const own = task.merges_without_owner
        ? turn('Show me every request first', 'Nothing of it merges without your yes.', { says: 'free', task: task.id, on: false })
        : turn('Only critical requests need me', 'The others merge once their checks and reviews are done.', { says: 'free', task: task.id, on: true })
      const all = el('div', 'buttons says', ...moves, ...people, pause, own)
      // Their forms name the task and the members, which the buttons don't show.
      all.dataset.about = [task.id, called(task), ...near, '', ...free].join(', ')
      return all
    },
  }
}
