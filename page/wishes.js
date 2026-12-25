// What the owner wished for, and how far each wish is.

import { called, el, prLink, swap } from './dom.js'

/** @import { Parts, Task, Wish } from './answers.js' */

/** What the owner can act on. */
const HIS = 'with you'
/** The states in the heading's order: his own, then the way of a wish. The list may say others. */
const STATES = [HIS, 'wished', 'planned', 'in work', 'built', 'live', 'done', 'dropped']

/** The state's own word: the detail stands behind it. @param {Wish} wish */
const word = ({ state }) => state.split(':')[0]

/** How the page names a state whose word is the list's own. @type {Record<string, string>} */
const SAYS = { [HIS]: 'waits for you', wished: 'asked for' }
/** @param {string} state one of the list's, with what may stand behind it */
const says = (state) => state.replace(/^[^:]*/, (one) => SAYS[one] ?? one)

/** Words as a sentence, which another can follow. @param {string} words */
const sentence = (words) => (/[.!?…]$/.test(words) ? words : `${words}.`)

/** Where the list and the pieces of the plans say different things. @param {Wish} wish */
function differs({ state, written }) {
  if (written === null) return []
  return written === state ? ['It is built, but not confirmed live.'] : [`Our list still says: ${says(written)}.`]
}

/**
 * @param {Wish} wish
 * @param {Task[]} tasks
 */
function line(wish, tasks) {
  const { number, what, said, state, rows, lost, prs } = wish
  const kept = rows.filter((row) => row.state !== 'dropped')
  const done = kept.filter((row) => row.state === 'done').length
  const task = (/** @type {string} */ id) => called(tasks.find((one) => one.id === id) ?? { id, title: null })
  const words = [
    ...(what ? [sentence(what)] : []),
    ...(kept.length ? [`${done} of ${kept.length} ${kept.length === 1 ? 'piece' : 'pieces'} done.`] : []),
    ...differs(wish),
    ...lost.map((one) => `Its part ${one.row} is missing from the plan of ${task(one.task)}.`),
  ]
  const chip = el('span', `state ${word(wish).replaceAll(' ', '-')}`, says(state))
  return el(
    'li',
    '',
    chip,
    el('strong', '', `${number === null ? '' : `${number}. `}${wish.wish}`),
    ...(said ? [el('span', 'quiet', ` ${said}`)] : []),
    ...(words.length ? [el('p', 'quiet', words.join(' '))] : []),
    ...(prs.length ? [el('p', '', ...prs.flatMap((pr, i) => (i ? [', ', prLink(pr)] : [prLink(pr)])))] : []),
  )
}

/** @param {HTMLElement} place */
export function wishes(place) {
  const top = el('div', '')
  const body = el('div', '')
  place.append(top, body)
  /** The one state that is shown; all of them without it. @type {string | undefined} */
  let only
  /** @type {Parts} */
  let last = {}

  /** How many wishes there are, and a button for those of each state. @param {Wish[]} all */
  function heading(all) {
    const counts = STATES.map((state) => ({ state, count: all.filter((wish) => word(wish) === state).length }))
    const buttons = counts.filter(({ count }) => count).map(({ state, count }) => {
      const button = el('button', 'button', `${count} ${says(state)}`)
      button.type = 'button'
      button.ariaPressed = `${state === only}`
      button.addEventListener('click', () => {
        only = state === only ? undefined : state
        update(last)
      })
      return button
    })
    return [el('h2', '', `${all.length} ${all.length === 1 ? 'thing' : 'things'} you asked for`), ...(buttons.length ? [el('p', 'kinds', ...buttons)] : [])]
  }

  /** What stands under the heading. @param {Parts} parts */
  function drawn({ wishes, tasks }) {
    if (!wishes) return [el('p', 'none quiet', wishes === null ? 'What you asked for can’t be read right now.' : 'Reading what you asked for…')]
    const { wishes: all, unread } = wishes
    const late = unread
      ? [el('p', 'late', `${unread} ${unread === 1 ? 'plan' : 'plans'} can’t be read: what stands in ${unread === 1 ? 'it' : 'them'} is shown as last written.`)]
      : []
    if (!all.length) return [...late, el('p', 'none quiet', 'Nothing is on the list.')]
    const shown = all.filter((wish) => !only || word(wish) === only)
    /** @param {string | null} title @param {Wish[]} those */
    const section = (title, those) =>
      those.length ? [...(title === null ? [] : [el('h3', '', title)]), el('ul', '', ...those.map((wish) => line(wish, tasks?.tasks ?? [])))] : []
    const rest = shown.filter((wish) => word(wish) !== HIS)
    return [
      ...late,
      ...section('Waits for you', shown.filter((wish) => word(wish) === HIS)),
      ...[...new Set(rest.map((wish) => wish.section))].flatMap((title) => section(title, rest.filter((wish) => wish.section === title))),
    ]
  }

  /** @param {Parts} parts */
  function update(parts) {
    last = parts
    const all = parts.wishes?.wishes ?? []
    if (!all.some((wish) => word(wish) === only)) only = undefined
    // A name that comes with the tasks draws the lines anew, and leaves the buttons.
    swap(top, el('div', '', ...(all.length ? heading(all) : [])))
    swap(body, el('div', '', ...drawn(parts)))
  }

  return { update }
}
