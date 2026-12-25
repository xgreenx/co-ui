// Where a button stands, in words, and all that is read before a press.

import { el, linked, moment, onGitHub } from './dom.js'
import { nameOf } from './named.js'

/** @import { Ready, Shown, Stand } from './answers.js' */

/** What a press at this stand would do. @param {Stand | null | undefined} stand @returns {Ready | null} */
export const next = (stand) => (stand?.is === 'ready' ? stand : stand?.is === 'failed' ? stand.next : null)

/** @param {unknown} one @param {unknown} other */
export const same = (one, other) => JSON.stringify(one) === JSON.stringify(other)

/** How GitHub joins the commits: he never chose it, so it is read only where it changed. */
const HOW = 'Merged'

/**
 * Every part of what a press does that he may weigh.
 * @param {Shown} shown
 * @param {Set<string>} [changed] the names of the parts to mark
 */
export const facts = ({ facts }, changed) =>
  el(
    'dl',
    '',
    ...facts.filter(({ name }) => name !== HOW || changed?.has(name)).flatMap(({ name, text }) => [el('dt', changed?.has(name) ? 'changed' : '', name), el('dd', '', text)]),
  )

/** What is good to know before a press. @param {Shown} shown */
export const notes = ({ notes }) => [
  ...(notes.length ? [el('h4', '', 'Good to know'), lines(notes)] : []),
]

/** All of a press: every part, then what is good to know. @param {Shown} shown @param {Set<string>} [changed] */
export const parts = (shown, changed) => [facts(shown, changed), ...notes(shown)]

/**
 * What became of a press, as its head and what follows it; nothing where none was made.
 * @param {Stand} stand @param {string} [link] the page of what it ends: a pull request merges
 * @returns {[head: string, then?: string] | undefined}
 */
export function became(stand, link) {
  switch (stand.is) {
    case 'listed':
      return ['Pressed with others', 'It waits for its turn.']
    case 'pressed':
      return [`Pressed, ${moment(stand.at)}`, stand.waits ? `It merges by itself after this: ${stand.waits.replace(/\.?$/, '.')}` : /\/pull\/\d+$/.test(link ?? '') ? 'It merges now.' : 'It runs.']
    case 'done':
      return [`Done, ${moment(stand.at)}`]
    case 'failed':
      return [`Not done, ${moment(stand.at)}`, stand.why]
    case 'unanswered':
      return [`Pressed, ${moment(stand.at)}`, 'We don’t know how it ended.']
  }
}

/** What became of a press, or why there is none. @param {Exclude<Stand, { is: 'ready' }>} stand @param {string} [page] of what it ends */
export function said(stand, page) {
  const [head = '', then] = became(stand, page) ?? []
  const both = [el('h4', '', head), ...(then ? [el('p', '', then)] : [])]
  switch (stand.is) {
    case 'stopped':
      return [el('h4', '', 'It can’t be pressed now'), lines(stand.why)]
    case 'held':
      return [
        grey('On hold'),
        ...stand.by.map(({ part, by, since, reason }) =>
          el(
            'div',
            '',
            el('h4', '', ...linked(`${nameOf(by)} put it on hold, ${moment(since)}${part ? `, because of ${part}, which merges together with it` : ''}`)),
            ...reason.map((text) => el('p', '', text)),
          ),
        ),
        ...(stand.why.length ? [el('h4', '', 'This stops it too'), lines(stand.why)] : []),
        ...(stand.failed ? failure('The last try failed', stand.failed) : []),
      ]
    case 'conflict':
      return [grey(`Conflict, ${nameOf(stand.by)} is fixing it`), ...(stand.why.length ? [lines(stand.why)] : []), ...(stand.failed ? failure('The last try failed', stand.failed) : [])]
    case 'listed':
      return both
    case 'pressed':
    case 'done':
    case 'failed':
      return [...both, ...link(stand.link)]
    case 'unanswered':
      return [...both, ...onGitHub(stand.link, 'Look on GitHub')]
  }
}

/**
 * When and why a press failed, and where to look.
 * @param {string} head
 * @param {{ at: string, why: string, link: string | null }} press
 */
const failure = (head, { at, why, link: page }) => [el('h4', '', `${head}, ${moment(at)}`), el('p', '', why), ...link(page)]

/** The button of a merge that waits for a member, in the place of the one that can be pressed. @param {string} words */
function grey(words) {
  const button = el('button', 'button', words)
  button.type = 'button'
  button.disabled = true
  return el('div', 'buttons', button)
}

/** What shows an act on GitHub. @param {string | null} address */
const link = (address) => (address ? onGitHub(address) : [])

/** @param {string[]} texts */
const lines = (texts) => el('ul', '', ...texts.map((text) => el('li', '', text)))

/**
 * Why something was refused, with an item's words for the number that the daemon knows it by.
 * @param {string} refused
 * @param {(n: number) => string} what
 * @param {string} [nothing] what did not happen
 */
export const refusal = (refused, what, nothing = 'Nothing was pressed') =>
  `${nothing}: ${refused.replace(/\.$/, '').replace(/\bitem (\d+)\b/g, (_, n) => `“${what(Number(n))}”`)}.`
