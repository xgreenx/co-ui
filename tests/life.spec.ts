import { expect, test } from '@playwright/test'
import type { Happened, Member, OpenAsk, Standing } from '../page/answers.js'
import { acts, standings } from '../page/life.js'
import { sample } from './answers.js'

const SHOP = 'https://github.com/acme/shop/pull/9'
const at = (minute: number) => `2026-05-04T10:0${minute}:00Z`

const ask = (minute: number, from: string, to: string, more: Partial<OpenAsk> = {}): OpenAsk => {
  return { id: `M-${minute}`, since: at(minute), from, to, read: null, review: false, state: 'waiting', task: null, ...more }
}

/** Break: let an open ask outrank work, take the first ask for the last, or let a parked one hold its member. */
test('a member is at work, waits for the last it asked, or rests', () => {
  const { tasks } = sample().tasks
  const [task] = tasks
  const row = { ...task.rows[0], owners: ['dev-1', 'dev-2', 'dev-3'] }
  const all = { tasks: [{ ...task, id: 'T-0004', rows: [row] }], unread: 0 }
  const member = (name: string, state: Member['state'], role = 'developer'): Member => ({ name, role, state, since: at(0) })
  const members = [member('dev-1', 'working'), member('dev-2', 'idle'), member('dev-3', 'idle'), member('rev-1', 'down', 'reviewer')]
  const asks = [
    ask(1, 'dev-1', 'rev-1'),
    ask(2, 'dev-2', 'dev-1'),
    ask(3, 'dev-2', 'rev-1', { task: 'T-0001' }),
    ask(1, 'dev-2', 'dev-1'),
    ask(1, 'dev-3', 'rev-1', { state: 'parked' }),
  ]
  expect(standings({ members }, all, asks, Date.parse(at(1)))).toEqual([
    { name: 'dev-1', role: 'developer', state: 'work', task: 'T-0004', to: null, meets: null },
    { name: 'dev-2', role: 'developer', state: 'wait', task: 'T-0001', to: 'rev-1', meets: null },
    { name: 'dev-3', role: 'developer', state: 'rest', task: 'T-0004', to: null, meets: null },
    { name: 'rev-1', role: 'reviewer', state: 'rest', task: null, to: null, meets: null },
  ])
})

/** Breaks, each in turn: take the last ask of one whom nothing holds; send who waits to its first task in place of the one
 * it waits with; send the look of one that waits to the owner where nobody is named; let one that waits or can't work meet another. */
test('what holds a member is what the daemon says, not its last ask', () => {
  const { tasks } = sample().tasks
  const [task] = tasks
  const all = { tasks: [{ ...task, id: 'T-0004', rows: [{ ...task.rows[0], owners: ['ana', 'bo', 'cy', 'di', 'eve'] }] }], unread: 0 }
  const waits = { is: 'waits' as const, for: 'run' as const, task: null, row: null, whom: [], since: at(0) }
  const members = Object.entries({
    ana: null,
    bo: waits,
    cy: { ...waits, for: 'review' as const, task: 'T-0001', whom: ['ana'] },
    di: { ...waits, for: 'answer' as const },
    eve: { is: 'unable' as const, why: 'limit' as const },
  }).map(([name, stands]): Member => ({ name, role: null, state: 'idle', since: at(0), stands }))
  const asks = ['ana', 'eve'].flatMap((from) => [ask(1, from, 'bo'), ask(2, 'di', from)])
  const now = standings({ members }, all, asks, Date.parse(at(9)))
  expect(now.map(({ name, state, task, to, stays, meets }) => [name, state, task, to, !!stays, meets?.whom])).toEqual([
    ['ana', 'rest', 'T-0004', undefined, false, 'di'],
    ['bo', 'wait', 'T-0004', undefined, true, undefined],
    ['cy', 'wait', 'T-0001', 'ana', true, undefined],
    ['di', 'wait', 'T-0004', undefined, true, 'ana'],
    ['eve', 'unable', null, undefined, false, undefined],
  ])
})

// Breaks: go by the turn alone, or put a member at the first task with a piece of theirs.
test('a member is at the task that their chat holds, at work between two turns too', () => {
  const [task] = sample().tasks.tasks
  const row = { ...task.rows[0], owners: ['dev-1'] }
  const all = { tasks: [{ ...task, id: 'T-0001', rows: [row] }, { ...task, id: 'T-0002', rows: [row] }], unread: 0 }
  const waits = { is: 'waits', for: 'run', task: 'T-0001', row: null, whom: [], since: null } satisfies Member['stands']
  const now = (member: Partial<Member>) => {
    const one: Member = { name: 'dev-1', role: null, state: 'idle', since: null, stands: null, holds: { action: 'Till', task: 'T-0002', row: 'Till', waits: null }, ...member }
    const [{ state, task }] = standings({ members: [one] }, all, [], 0) as [Standing]
    return `${state} ${task}`
  }
  expect(now({})).toBe('work T-0002')
  expect(now({ state: 'working' })).toBe('work T-0002')
  expect(now({ holds: { action: 'Till', task: 'T-0002', row: 'Till', waits: 'its review' } })).toBe('wait T-0002')
  expect(now({ stands: { ...waits, task: 'T-0002' } })).toBe('wait T-0002')
  expect(now({ stands: waits }), 'something else waits').toBe('work T-0002')
  expect(now({ stands: { is: 'unable', why: 'limit' } })).toBe('unable null')
  expect(now({ holds: null })).toBe('rest T-0001')
  expect(now({ holds: null, state: 'working' })).toBe('work T-0001')
  expect(now({ holds: { action: 'Till', task: 'T-0009', row: 'Till', waits: null } }), 'a task that is not shown').toBe('work T-0001')
})

/** Breaks, each in turn: let a review, a parked ask or one of the last minute bring two together; pair the newest ask
 * first; or let one be in two meetings. */
test('who asks and who is asked meet at the task of the first', () => {
  const { tasks } = sample().tasks
  const [task] = tasks
  const rows = [{ ...task.rows[0], owners: ['dev-1'] }, { ...task.rows[0], owners: ['dev-3', 'dev-4'] }]
  const all = { tasks: [{ ...task, id: 'T-0004', rows }], unread: 0 }
  const members = ['dev-1', 'dev-2', 'dev-3', 'dev-4', 'rev-1']
    .map((name): Member => ({ name, role: 'developer', state: 'working', since: at(0) }))
  /** Who meets whom after some minutes; a star marks who asked. */
  const met = (asks: OpenAsk[], minute = 4) =>
    standings({ members }, all, asks, Date.parse(at(minute)))
      .flatMap(({ name, meets }) => (meets ? [`${name}${meets.hosts ? '*' : ''} ${meets.whom}`] : []))
  const first = ask(1, 'dev-1', 'dev-2')
  expect(met([first])).toEqual(['dev-1* dev-2', 'dev-2 dev-1'])
  expect(met([first], 1), 'at once').toEqual([])
  expect(met([{ ...first, review: true }]), 'a review').toEqual([])
  expect(met([{ ...first, state: 'parked' }]), 'parked').toEqual([])
  expect(met([ask(1, 'dev-2', 'dev-1')]), 'who asks has no planet').toEqual([])
  expect(met([ask(3, 'dev-3', 'dev-2'), first, ask(2, 'dev-4', 'rev-1')]))
    .toEqual(['dev-1* dev-2', 'dev-2 dev-1', 'dev-4* rev-1', 'rev-1 dev-4'])
})

/** Break: send the one who assigns instead of the one assigned, or fly for a session without a name. */
test('who takes, links, judges or is given a task flies to it', () => {
  const event = { at: at(1), task: 'T-0001', by: 'dev-1' }
  const flies = (happened: Happened) => acts([happened], []).flatMap((act) => (act.act === 'fly' ? [act.who] : []))
  expect(flies({ ...event, kind: 'taken', row: 'Map' })).toEqual(['dev-1'])
  expect(flies({ ...event, kind: 'linked', pr: SHOP })).toEqual(['dev-1'])
  expect(flies({ ...event, kind: 'judged', pr: null, decision: 'approve' })).toEqual(['dev-1'])
  expect(flies({ ...event, kind: 'assigned', to: 'dev-2' })).toEqual(['dev-2'])
  expect(flies({ ...event, by: null, kind: 'taken', row: null })).toEqual([])
  expect(flies({ ...event, kind: 'stepped', step: 'execution' })).toEqual([])
})

/** Break: show a closed pull request as merged, leave messages last, or let an event's id depend on its place in the
 * answer. */
test('members, merges and messages come in the order they happened', () => {
  const event = { task: 'T-0001', by: null }
  const events: Happened[] = [
    { ...event, at: at(1), by: 'dev-1', kind: 'taken', row: null },
    { ...event, at: at(2), kind: 'settled', pr: SHOP, state: 'closed' },
    { ...event, at: at(4), kind: 'settled', pr: SHOP, state: 'open' },
    { ...event, at: at(5), kind: 'settled', pr: SHOP, state: 'merged' },
  ]
  const messages = [{ id: 'M-1', at: at(3), from: 'dev-1', to: ['rev-1'], kind: 'ask' as const, re: null, task: null }]
  const shown = acts(events, messages)
  expect(shown).toMatchObject([
    { at: at(1), act: 'fly', who: 'dev-1', task: 'T-0001' },
    { at: at(3), act: 'say', from: 'dev-1', to: ['rev-1'], what: 'ask', task: null },
    { at: at(5), act: 'moon', task: 'T-0001', pr: SHOP, what: 'merged' },
  ])
  const ids = shown.map((act) => act.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(acts(events.slice(3), []).map((act) => act.id)).toEqual(ids.slice(-1))
})

/** Break: send a blocker for a role to the owner. */
test('a blocker for the owner sends a light to the owner', () => {
  const blocked = (to: string): Happened => ({ at: at(1), task: 'T-0001', by: 'dev-1', kind: 'blocked', to })
  expect(acts([blocked('owner')], [])).toMatchObject([{ act: 'say', from: 'dev-1', to: [null], what: 'ask' }])
  expect(acts([blocked('team-lead')], [])).toEqual([])
})

/** Break: leave the member out of the id, or the number of an equal event. */
test('events of one second are told apart, the same way in every answer', () => {
  const event = { at: at(1), task: 'T-0001', kind: 'judged', pr: SHOP, decision: 'approve' } as const
  const taken = { at: at(1), task: 'T-0001', by: 'dev-1', kind: 'taken', row: null } as const
  const ids = (events: Happened[]) => acts(events, []).map(({ id }) => id)
  const both = ids([{ ...event, by: 'rev-1' }, { ...event, by: 'rev-2' }])
  expect(new Set(both).size).toBe(2)
  expect(ids([{ ...event, by: 'rev-2' }])).toEqual(both.slice(1))
  const twice = ids([taken, taken])
  expect(new Set(twice).size).toBe(2)
  expect(ids([taken, taken])).toEqual(twice)
})
