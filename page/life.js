// What the members and the tasks do, read from the answers: how each member stands now, and what happened once.

import { firstTasks } from './orbits.js'

/** @import { Act, Day, Happened, Member, Members, Moves, Moved, OpenAsk, Standing, Still, Tasks } from './answers.js' */

/** The owner, as a blocker names whom it goes to. */
const OWNER = 'owner'

/** Two meet over an ask that stands so long; about half are answered sooner. */
const MEETS_MS = 60_000

/** Whether what a member waits for is not for what their chat holds. @param {Pick<Member, 'stands' | 'holds'>} member */
export const elsewhere = ({ stands, holds }) =>
  !!holds && stands?.is === 'waits' && ((stands.task ?? holds.task) !== holds.task || (stands.row !== null && stands.row !== holds.row))

/** Whether a member works: who has something in their chat does so between two turns too, unless that waits or they can't. @param {Pick<Member, 'state' | 'stands' | 'holds'>} member */
export const works = (member) =>
  member.state === 'working' || (!!member.holds && !member.holds.waits && (!member.stands || elsewhere(member)))

/**
 * How each member stands: at work, waiting, at rest, or not able to work; and at which task: that of what their chat
 * holds, else by what it waits for or its first open row. Where the daemon doesn't say why one stands still, its last ask
 * does. Who asks and who is asked meet at the task of the first.
 * @param {Members} members
 * @param {Tasks} tasks
 * @param {OpenAsk[]} asks the open ones
 * @param {number} now ms
 * @returns {Standing[]}
 */
export function standings({ members }, { tasks }, asks, now) {
  const first = firstTasks(tasks)
  const all = members.map((member) => {
    const { name, role, stands: why, holds } = member
    const held = tasks.find(({ id }) => id === holds?.task)?.id
    const its = held ?? first.get(name)?.id ?? null
    const working = works(member)
    // What their chat waits for is told by `holds` alone where something else is why they stand still.
    const own = why && !elsewhere(member) ? why : null
    if (!working && holds?.waits && !own) return { name, role, .../** @type {const} */ ({ state: 'wait', stays: true }), task: its, to: undefined, meets: null }
    if (!working && why !== undefined) return { name, role, ...still(why, its, held), meets: null }
    const ask = working ? undefined : last(asks.filter((ask) => ask.from === name && ask.state === 'waiting'))
    /** @type {Standing} */
    const stands = { name, role, state: working ? 'work' : ask ? 'wait' : 'rest', task: ask?.task ?? its, to: ask?.to ?? null, meets: null }
    return stands
  })
  meet(all, asks.filter(({ since, state, review }) => state === 'waiting' && !review && now - Date.parse(since) >= MEETS_MS))
  return all
}

/** How one stands that doesn't work. @param {Still | null} why what holds it @param {string | null} task its own @param {string} [held] that of what its chat holds @returns {Pick<Standing, 'state' | 'task' | 'to' | 'stays'>} */
function still(why, task, held) {
  if (!why) return { state: 'rest', task, to: undefined }
  if (why.is === 'unable') return { state: 'unable', task: null, to: undefined }
  return { state: 'wait', task: held ?? why.task ?? task, to: why.whom[0], stays: true }
}

/**
 * Brings the two of each ask together, each member once: the oldest ask first, so that a new one parts nobody. Who waits
 * at a planet of its own or can't work comes to nobody.
 * @param {Standing[]} standings
 * @param {OpenAsk[]} asks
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
 * @param {OpenAsk[]} asks
 */
function last(asks) {
  return asks.reduce((/** @type {OpenAsk | undefined} */ a, b) => (a && a.since >= b.since ? a : b), undefined)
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
