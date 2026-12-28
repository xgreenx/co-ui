// One line of all that waits on the owner: its words with yes and no, which unfold where it stands.

import { called, el, once, swap } from './dom.js'
import { single } from './links.js'
import { request } from './request.js'
import { hold } from './steady.js'
import { holds } from './still.js'
import { answer, opens, whole } from './waiting.js'

/** @import { Parts } from './answers.js' */
/** @import { buttons } from './press.js' */
/** @import { ways } from './say/ways.js' */
/** @import { Wait } from './waiting.js' */

/**
 * @param {string} key
 * @param {ReturnType<typeof buttons>} acts
 * @param {ReturnType<typeof ways>} says
 * @param {() => void} turned called once it opened or folded
 */
export function waitLine(key, acts, says, turned) {
  const what = el('strong', '')
  const task = el('span', 'quiet')
  const body = el('div', '')
  const title = el('summary', '', what, task)
  // It takes the focus of a button that is gone, with the key still held.
  title.addEventListener('keydown', once)
  // The one that was open above it folds, and this one stays under his hand.
  title.addEventListener('click', (event) => {
    event.preventDefault()
    hold(document.documentElement, [title], () => { item.open = !item.open })
  })
  const item = el('details', 'ask', title, body)
  // The browser closes the one that was open.
  item.name = 'waits'
  const quick = el('div', 'quick')
  const told = el('div', 'became')
  told.setAttribute('role', 'status')
  const again = el('div', 'again')
  const requests = el('div', 'requests')
  const line = el('div', 'waits-line', item, quick, requests, told, again)
  item.id = `waits-${key}`
  line.id = `line-${key}`
  /** What it says now; nothing once that is off the list. @type {Wait | undefined} */
  let its
  item.addEventListener('toggle', () => {
    turned()
    holds(line, false)
    // What can still be done stands under the title, or under the closed line.
    if (item.open) title.after(again)
    else line.append(again)
    if (item.open && its?.n !== undefined) acts.opened(its.n)
  })
  // One whose answers don't stand on its line is answered anew where they do.
  again.addEventListener('click', () => {
    const wait = its
    if (wait && opens(acts, says)(wait) && !(wait.n !== undefined && acts.quick(wait.n)?.goes) && !quick.childElementCount) item.open = true
  })
  return {
    item,
    line,
    /** @param {Wait} wait @param {Parts} parts */
    draw(wait, parts) {
      const act = wait.n === undefined ? undefined : acts.quick(wait.n)
      // One that runs in a list pressed above keeps its other answers.
      const still = (opens(acts, says)(wait) && !act?.goes) || (wait.n !== undefined && acts.stand(wait.n)?.is === 'listed')
      if (its) holds(line)
      its = wait
      what.textContent = says.said(wait) + wait.what
      const of = parts.tasks?.tasks.find((one) => one.id === wait.task)
      task.textContent = [...(of ? [called(of)] : []), ...(wait.answered ? ['answered'] : [])].join(' · ')
      item.classList.toggle('answered', says.answered(wait))
      swap(told, el('div', '', ...(act?.told ?? [])))
      swap(requests, el('div', '', ...(wait.requests ?? []).map(request)))
      // Under the hand that answered nothing takes a press: what can still be done stands under the line.
      if (!still && quick.childElementCount) quick.style.minWidth = `${quick.offsetWidth}px`
      else if (still) quick.style.removeProperty('min-width')
      swap(quick, el('div', '', ...(still ? says.quick(wait, act) : [])), item.querySelector('summary'))
      const fresh = single(el('div', '', ...answer(wait), ...whole(wait, parts, wait.n === undefined ? undefined : acts.of(wait.n, item.open)), ...says.wait(wait)))
      const after = still ? [] : [...fresh.querySelectorAll('.buttons')]
      for (const one of after) one.remove()
      swap(again, el('div', '', ...after.filter((one) => !one.matches('.says'))), item.querySelector('summary'))
      swap(body, fresh, item.querySelector('summary'))
    },
    /** It is off the list: it says so, and takes no press. */
    over() {
      if (!its) return
      holds(line)
      if (!item.classList.contains('answered')) told.replaceChildren(el('p', 'quiet', 'It no longer waits for you.'))
      item.classList.add('answered')
      quick.replaceChildren()
      again.replaceChildren()
      for (const buttons of body.querySelectorAll('.buttons')) buttons.remove()
      its = undefined
    },
  }
}
