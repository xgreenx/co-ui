// What waits on the owner: his list and the blockers to him, as one list.

import { called, day, el, linked, moment } from './dom.js'
import { nameOf } from './named.js'
import { ends } from './request.js'

/** @import { Asked, Details, Ended, Hold, Item, Owned, Parts, Stand, Task, Waits } from './answers.js' */
/** @import { buttons } from './press.js' */
/** @import { ways } from './say/ways.js' */

/** @typedef {{ key: string, n?: number, by: string | null, what: string, recommend: string | null, since: string, task?: string, row?: string | null, link?: string, requests?: Item['requests'], mark?: string | null, details?: Details, stand?: Stand | null, answered?: Item['answered'], wrote?: Item['wrote'], question?: boolean }} Wait */

/** Whether nothing is left to do for the owner. @param {Stand | null | undefined} stand */
const settled = (stand) => !!stand && ['listed', 'pressed', 'done'].includes(stand.is)

/**
 * Whether one still waits: neither answered nor pressed. Before the buttons and the forms are there, the list alone knows.
 * @param {ReturnType<typeof buttons>} [acts]
 * @param {ReturnType<typeof ways>} [says]
 */
export const opens = (acts, says) => (/** @type {Wait} */ wait) =>
  !(says ? says.answered(wait) : wait.answered) &&
  !(wait.n !== undefined && settled(acts ? acts.stand(wait.n) : wait.stand))

/** The list, with what `open` says that he settled here. @param {Waits} waits @param {(wait: Wait) => boolean} open @returns {Asked} */
export const known = (waits, open) => ({
  ...waits,
  settled: new Set(listed(waits).filter((wait) => !open(wait)).map(({ key }) => key)),
})

/**
 * What waits on him, without what he answered or pressed.
 * @param {Asked | null | undefined} waits
 */
export const waiting = (waits) => listed(waits).filter(({ key, answered }) => !answered && !waits?.settled?.has(key))

/** How many wait on him at one task. @param {Asked | null | undefined} waits @param {string} task */
export const asksOf = (waits, task) => waiting(waits).filter((wait) => wait.task === task).length

/** How many wait on him in all, with those whose words are not shown. @param {Asked | null | undefined} waits */
export const all = (waits) => waiting(waits).length + (waits?.hidden ?? 0)

/**
 * All of his list, answered or not.
 * @param {Waits | null | undefined} waits
 * @returns {Wait[]}
 */
export function listed(waits) {
  if (!waits) return []
  return [
    ...waits.items.map((item) => ({ ...item, key: `${item.n}`, task: item.details?.task })),
    ...waits.blockers.map(({ blocker, ...rest }) => ({ ...rest, key: `${blocker.task}-${blocker.id}`, task: blocker.task })),
  ]
}

/**
 * The question of this key, one that he put off too; none once it is gone, null while nothing says so: no list has come,
 * or a task can't be read.
 * @param {Waits | null | undefined} waits @param {string} key @returns {Pick<Wait, 'answered'> | null | undefined}
 */
export function asked(waits, key) {
  if (!waits) return null
  return listed(waits).find((wait) => wait.key === key) ?? waits.later.find(({ n }) => `${n}` === key) ?? (waits.unread ? null : undefined)
}

/** What may wait besides, in words: what is not shown, and what can't be read. @param {Waits | null | undefined} waits */
export function missing(waits) {
  const { hidden = 0, unread = 0 } = waits ?? {}
  return [
    ...(hidden ? [`${hidden} more ${hidden === 1 ? 'waits' : 'wait'}, hidden on this page.`] : []),
    ...(unread ? [`${unread} ${unread === 1 ? 'task' : 'tasks'} can’t be read, so more may wait.`] : []),
  ]
}

/**
 * @param {Hold} hold
 * @param {Task[]} tasks
 * @param {Item[]} items
 */
function held(hold, tasks, items) {
  if ('member' in hold) return nameOf(hold.member)
  if ('wait' in hold) {
    const other = items.find(({ n }) => n === hold.wait)
    return other ? `“${other.what}”` : 'another question'
  }
  const task = tasks.find((one) => one.id === hold.row.task)
  return task ? called(task) : hold.row.task
}

/**
 * @param {string} title
 * @param {...(Node | string)} children
 */
const part = (title, ...children) => el('section', '', el('h4', '', title), ...children)

/** What he answered and when, as the list has it. @param {Wait} wait */
export const answer = ({ answered }) =>
  answered ? [el('p', '', `You answered at ${moment(answered.at)}${answered.words ? `: “${answered.words}”` : '.'}`)] : []

/** @param {string} text */
const line = (text) => el('p', '', ...linked(text))

/** A sentence about a decision, with its number small behind it. @param {string} text @param {string} [id] */
export const numbered = (text, id) => [...linked(text), ...(id ? [' ', el('small', 'quiet', id)] : [])]

/** All that ends with an answer, each a sentence, the first after the words `ending`. @param {Ended} ends @param {string} ending */
export function over(ends, ending) {
  if (ends === 'earlier') return [numbered(`${ending} an earlier decision.`)]
  const { id, settles, keeps } = ends.decision
  return [
    numbered(`${ending} a decision of yours: ${settles}`, id),
    ...(keeps ? [numbered(`That decision then no longer keeps this for you: ${keeps}`)] : []),
  ]
}

/** Why it is the owner's to decide, as a sentence. @param {Owned} his */
export function owned(his) {
  if (his === 'earlier') return numbered('An earlier decision keeps this for you.')
  // A merge brings its reason as a whole sentence.
  if ('act' in his) return numbered(his.act.endsWith('.') ? his.act : `This is yours to do: ${his.act}`)
  return 'topic' in his ? numbered(`You decide on ${his.topic}.`) : numbered(`A decision of yours keeps this for you: ${his.decision.keeps}`, his.decision.id)
}

/**
 * All that is known about one, in full: nothing the owner decides on is shortened.
 * @param {Wait} wait
 * @param {Parts} parts
 * @param {HTMLElement[]} [ending] what ends it here; without it, the way to GitHub
 */
export function whole(wait, { tasks, waits }, ending = ends(wait)) {
  const { by: asker, recommend, since, details } = wait
  const advice = recommend === null ? 'We have no advice here' : `We advise: ${recommend}`
  const asked = `Asked ${asker ? `by ${nameOf(asker)} ` : ''}on ${day(since)}`
  if (!details) {
    return [part(advice), ...ending, el('p', 'quiet', `${asked}, without more details.`)]
  }
  const { step, why, act, because, choices, takes, by, undo, holds, his } = details
  return [
    el('p', 'quiet', step),
    ...(his ? [part('Why you', el('p', '', ...owned(his)))] : []),
    part('What happened', line(why)),
    part(`What to do: ${takes}`, el('ol', '', ...act.map((one) => el('li', '', ...linked(one))))),
    ...ending,
    part(advice, line(because)),
    ...choices.map(({ say, then, ends }) => part(`If you answer \u201c${say}\u201d`, line(then), ...(ends ? over(ends, 'This ends').map((said) => el('p', '', ...said)) : []))),
    ...(holds?.length ? [part('What waits for your answer', line(`${[...new Set(holds.map((hold) => held(hold, tasks?.tasks ?? [], waits?.items ?? [])))].join(', ')}.`))] : []),
    part('How to undo it', line(undo)),
    el('p', 'quiet', `${asked}${by ? `. We need it ${by}` : ''}`),
  ]
}
