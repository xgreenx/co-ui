// The chat of a reviewer's session while they read a request: what they were asked, what they write and what they do. It
// only shows, as plain text.

import { el, moment, plainButton, prLink, style } from './dom.js'
import { settle } from './settle.js'
import { AGAIN_MS, NEXT_MS, forget, read } from './source.js'
import { stays } from './talk/place.js'

/** @import { ChatLine, ReviewChat, ShownText, TaskPr } from './answers.js' */

// The style comes with the script: a chat is never shown without it.
await style('review.css')

/** @param {ShownText} text */
const shown = (text) => (text === 'held' ? el('span', 'held', 'held back') : el('span', 'text', text.text))

/** What a line says. @param {ChatLine} line @returns {(Node | string)[]} */
function words(line) {
  switch (line.kind) {
    case 'asked':
      return [shown(line.by), ...(line.text === null ? [' asked something about other work'] : [' asked: ', shown(line.text)])]
    case 'said':
      return [shown(line.text)]
    case 'ran':
      return line.text === null ? ['ran a command'] : ['ran: ', shown(line.text)]
    case 'read':
      return ['read ', shown(line.file)]
    case 'changed':
      return ['changed ', shown(line.file)]
    case 'searched':
      return ['searched']
    case 'browsed':
      return ['looked at the web']
    case 'delegated':
      return ['had a subagent do something']
    case 'used':
      return ['used another tool']
    // A newer co may know more kinds than this page.
    default:
      return ['did something that this page does not know']
  }
}

/** @param {ChatLine} line */
function lineOf(line) {
  const item = el('li', '', el('span', 'at', moment(line.at)), el('div', 'words', ...words(line)))
  item.dataset.kind = line.kind
  return item
}

/**
 * Opens the chat of `reader`, who reads `request`, and follows it until he closes it.
 * @param {Pick<TaskPr, 'owner' | 'repo' | 'number'>} request @param {string} reader @param {() => void} closed
 */
export function review(request, reader, closed) {
  const name = `${request.repo}#${request.number}`
  const link = prLink(request, name)
  const place = el('dialog', 'review')
  place.ariaLabel = `${reader} reviews ${name}`
  const state = el('p', 'quiet state', 'One moment…')
  state.setAttribute('role', 'status')
  const list = el('ol', 'lines')
  list.ariaLabel = 'What they were asked, what they write and what they do'
  // The arrow keys scroll what has the focus.
  list.tabIndex = 0

  /** The lines that stand here, the oldest first, each by what it was drawn from. @type {Map<string, { line: HTMLElement }>} */
  let lines = new Map()
  /** Since when they have the review whose lines stand here. */
  let since = ''
  /** When the last lines came. */
  let told = ''
  const open = new AbortController()
  // He stands where his own scroll or press left him, as in a talk.
  const where = stays(list, () => {}, open.signal)
  where.clear()

  /** @param {string} text */
  const say = (text) => {
    // The same words told again would be read out again.
    if (state.textContent !== text) state.textContent = text
  }

  /** @param {ReviewChat} chat */
  function draw(chat) {
    // They took it anew: these are the lines of another review.
    if (chat.since !== since) clear()
    since = chat.since
    // Before the lines, for it may grow into their room.
    say([
      `Reads since ${moment(chat.since)}.`,
      'Other work of theirs can stand here too.',
      ...(chat.more ? ['Earlier lines are not shown.'] : []),
      ...(chat.broken ? [`${chat.broken} ${chat.broken === 1 ? 'line' : 'lines'} could not be read.`] : []),
    ].join(' '))
    const had = lines
    lines = new Map()
    for (const line of chat.lines) {
      const from = JSON.stringify(line)
      // Two of the same second may be alike.
      let nth = 1
      while (lines.has(`${from} ${nth}`)) nth++
      const key = `${from} ${nth}`
      lines.set(key, had.get(key) ?? { line: lineOf(line) })
    }
    settle(list, [...lines.values()].map(({ line }) => line))
    const stands = { name: since, lines, entries: [], asks: [], read: true, more: false }
    if (had.size) where.drew(stands, [...lines.keys()].filter((key) => !had.has(key)))
    else where.opened(stands, {})
  }

  function clear() {
    lines = new Map()
    list.replaceChildren()
    where.clear()
  }

  /** No line stays that may no longer be shown. @param {string} why */
  function empty(why) {
    // Nor the text that brought it.
    forget('page.review')
    clear()
    say(why)
  }

  async function follow() {
    while (!open.signal.aborted) {
      let rest = NEXT_MS
      // co works out nothing for a page that nobody sees.
      if (!document.hidden) {
        try {
          const answer = await read('page.review', open.signal, { change: link.href, reader })
          if (open.signal.aborted) return
          if (answer === 'over') {
            // Who takes it again has a button of their own in the table.
            return empty(`This review is over: ${reader} does not read ${name} now.`)
          }
          if (answer === 'not_shown') empty(`This page does not show this chat: ${reader} has other work that it never names, or their session can’t be read.`)
          else {
            draw(answer.chat)
            told = new Date().toISOString()
          }
        } catch {
          if (open.signal.aborted) return
          say(lines.size ? `These are the lines of ${moment(told)}. Newer ones did not load; it tries again by itself.` : 'The chat did not load; it tries again by itself.')
          rest = AGAIN_MS
        }
      }
      await new Promise((done) => setTimeout(done, rest))
    }
  }

  place.append(
    el('div', 'line', el('strong', 'name', `${reader} reviews `, link), plainButton('button', () => place.close(), 'Close')),
    state, el('div', 'chat', list, el('div', 'signs', ...where.signs)))
  place.addEventListener('click', ({ target }) => {
    if (target === place) place.close()
  })
  place.addEventListener('close', () => {
    open.abort()
    forget('page.review')
    place.remove()
    closed()
  })
  document.body.append(place)
  place.showModal()
  list.focus()
  void follow()
}
