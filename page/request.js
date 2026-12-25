// A pull request where it is merged or asked about: its whole address, which leads to GitHub, and how much it changes.

import { away, el, ending, GITHUB } from './dom.js'

/** @import { SizedRequest } from './answers.js' */

const counted = new Intl.NumberFormat('en-GB')

/** On one line, whether its size is known yet or not. Where that is too narrow the start of the address is cut. @param {SizedRequest} request */
export function request({ owner, repo, number, size }) {
  const link = away(`${GITHUB}${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pull/${number}`, '')
  link.append(el('span', 'start', `${GITHUB}${owner}/`), el('span', '', `${repo}/pull/${number}`))
  const { files = 0, added = 0, removed = 0 } = size ?? {}
  const says = `${counted.format(files)} ${files === 1 ? 'file' : 'files'}, +${counted.format(added)} \u2212${counted.format(removed)}`
  return el('p', 'request', link, ...(size ? [el('span', 'size', says)] : []))
}

/** What ends a question that has no button here: its requests, and the way to GitHub. @param {{ link?: string, requests?: SizedRequest[] }} wait */
export const ends = ({ link, requests = [] }) => [...requests.map(request), ...(link ? ending(link) : [])]
