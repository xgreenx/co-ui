// What the members and the tasks do, read from the answers: how each member stands now, and what happened once.

import { firstTasks } from './orbits.js'

/** @import { Act, Day, Happened, Members, Moves, Moved, Standing, Still, Tasks } from './answers.js' */

/** The owner, as a blocker names whom it goes to. */
const OWNER = 'owner'

/** Two meet over an ask that stands so long; about half are answered sooner. */
const MEETS_MS = 60_000

/**
 * How each member stands: at work, waiting, at rest, or not able to work; and at which task, by what it waits for or its
 * first open row. Where the daemon doesn't say why one stands still, its last ask does. Who asks and who is asked meet at
 * the task of the first.
 * @param {Members} members
 * @param {Tasks} tasks
 * @param {Moves} moves
 * @param {number} now ms
 * @returns {Standing[]}
 */
export function standings({ members }, { tasks }, { asks }, now) {
  const first = firstTasks(tasks)
  const all = members.map(({ name, role, state, stands: why }) => {
    const its = first.get(name)?.id ?? null
    if (why !== undefined && state !== 'working') return { name, role, ...still(why, its), meets: null }
    const working = state === 'working'
    const ask = working ? undefined : last(asks.filter((ask) => ask.from === name && ask.state === 'waiting'))
    /** @type {Standing} */
    const stands = { name, role, state: working ? 'work' : ask ? 'wait' : 'rest', task: ask?.task ?? its, to: ask?.to ?? null, meets: null }
    return stands
  })
  meet(all, asks.filter(({ since, state, review }) => state === 'waiting' && !review && now - Date.parse(since) >= MEETS_MS))
  return all
}

/** How one stands that doesn't work. @param {Still | null} why what holds it @param {string | null} task its own @returns {Pick<Standing, 'state' | 'task' | 'to' | 'stays'>} */
function still(why, task) {
  if (!why) return { state: 'rest', task, to: undefined }
  if (why.is === 'unable') return { state: 'unable', task: null, to: undefined }
  const to = why.for === 'answer' || why.for === 'review' ? why.whom[0] ?? null : undefined
  return { state: 'wait', task: why.task ?? task, to, stays: true }
}

/**
 * Brings the two of each ask together, each member once: the oldest ask first, so that a new one parts nobody. Who waits
 * at a planet of its own or can't work comes to nobody.
 * @param {Standing[]} standings
 * @param {Moves['asks']} asks
 */
function meet(standings, asks) {
  const named = new Map(standings.map((one) => [one.name, one]))
  for (const { from, to } of [...asks].sort((a, b) => Date.parse(a.since) - Date.parse(b.since))) {
    const [host, guest] = [named.get(from), named.get(to)]
    if (!host?.task || !guest || host === guest || host.meets || guest.meets || guest.stays || host.state === 'unable' || guest.state === 'unable') continue
    host.meets = { whom: to, hosts: true }
    guest.meets = { whom: from, hosts: false }
  }
}

/**
 * The latest of some asks.
 * @param {Moves['asks']} asks
 */
function last(asks) {
  return asks.reduce((/** @type {Moves['asks'][number] | undefined} */ a, b) => (a && a.since >= b.since ? a : b), undefined)
}

/**
 * What happened, oldest first. An act has the same id in every answer that holds its event; of equal events in one
 * second each after the first has its number in it.
 * @param {Day['events']} events
 * @param {Moves['messages']} messages
 * @returns {Act[]}
 */
export function acts(events, messages) {
  /** @type {Map<string, number>} */
  const seen = new Map()
  const own = events.flatMap(did).map((act) => {
    const nth = (seen.get(act.id) ?? 0) + 1
    seen.set(act.id, nth)
    return nth > 1 ? { ...act, id: `${act.id} #${nth}` } : act
  })
  return [...own, ...messages.map(said)].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

/**
 * @param {Moved} message
 * @returns {Act}
 */
function said({ id, at, from, to, kind, task }) {
  return { id, at, act: 'say', from, to, what: kind, task }
}

/**
 * What one event of a task shows; a member who is not named flies nowhere.
 * @param {Happened} event
 * @returns {Act[]}
 */
function did(event) {
  const { at, task, by } = event
  const id = [at, by, task, event.kind, 'pr' in event ? event.pr : 'to' in event ? event.to : ''].join(' ')
  /** @param {string | null} who @returns {Act[]} */
  const fly = (who) => (who ? [{ id: `${id} fly`, at, act: 'fly', who, task }] : [])
  switch (event.kind) {
    case 'blocked':
      return by && event.to === OWNER ? [{ id: `${id} say`, at, act: 'say', from: by, to: [null], what: 'ask', task }] : []
    case 'assigned':
      return fly(event.to)
    case 'taken':
    case 'linked':
    case 'judged':
      return fly(by)
    case 'settled':
      return event.state === 'merged' ? [{ id, at, act: 'moon', task, pr: event.pr, what: event.state }] : []
    default:
      return []
  }
}
