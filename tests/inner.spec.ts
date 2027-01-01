// The inside of a big task: a planet for each of its pieces, and the ways in and out.

import { expect, test } from '@playwright/test'
import type { Members, Parts, PlanRow, Row, Task } from '../page/answers.js'
import { standings } from '../page/life.js'
import { underWay } from '../page/orbits.js'
import { kind, numbered, settle } from '../page/planets.js'
import { pieceIn } from '../page/card/piece.js'
import { asksOf } from '../page/waiting.js'
import { chain, here, inner, movable, steps, systems } from '../page/space/inner.js'
import { sample } from './answers.js'
import { row } from './pieces.js'

/** 20 open pieces, of which `Piece 5` and those after it wait for the one before; 7 finished and one dropped. */
const ROWS = [
  ...Array.from({ length: 7 }, (_, i) => row(`Ready ${i}`, 'done')),
  ...Array.from({ length: 20 }, (_, i) => row(`Piece ${i}`, i < 3 ? 'held' : 'waiting', ...(i < 5 ? ['Ready 1'] : [`Piece ${i - 1}`]))),
  row('Old plan', 'dropped'),
]
const company = () => sample().tasks!
const large = (task: Task) => ({ ...task, rows: Array.from({ length: 20 }, (_, i) => ({ ...task.rows[0]!, id: `Piece ${i}` })) })

// Breaks: leave out a piece without an id, or one that waits; or give a finished one an orbit.
test('a task has as many planets as open pieces, and a faint one for each finished', () => {
  const [task] = company().tasks
  const nameless = { ...row('', 'waiting'), id: null, label: null }
  const planets = inner(large(task!), [...ROWS, nameless, nameless])
  const on = (orbit: string | null) => planets.filter((one) => one.orbit === orbit)
  expect(planets.filter(({ step }) => step !== 'done')).toHaveLength(22)
  expect(on('now').map(({ title }) => title)).toEqual(['The Piece 0', 'The Piece 1', 'The Piece 2', 'The Piece 3', 'The Piece 4', 'A piece hidden on this page', 'A piece hidden on this page'])
  expect(on('next')).toHaveLength(15)
  expect(on('later')).toEqual([])
  expect(on(null).map(({ step }) => step)).toEqual(Array.from({ length: 7 }, () => 'done'))
  expect(new Set(planets.map(({ id }) => id)).size).toBe(planets.length)
})

// Breaks: have what it waits for win over where it was put; keep a finished one where it was put; or let one be moved whose
// name is hidden.
test('a piece stands where it was put, and only an open one with a name can be put elsewhere', () => {
  const [task] = company().tasks
  const rows = [row('Ground', 'held'), { ...row('Walls', 'waiting', 'Ground'), orbit: 'now' as const }, { ...row('Roof', 'waiting'), orbit: 'later' as const },
    { ...row('Survey', 'done'), orbit: 'now' as const }, { ...row('', 'waiting'), id: null, label: null }]
  const pieces = inner(large(task!), rows)
  expect(pieces.map(({ orbit }) => orbit)).toEqual(['now', 'now', 'later', null, 'now'])
  expect([task!, ...pieces].map(movable)).toEqual([true, true, true, true, false, false])
})

// Breaks: let go of the move once any answer came; or keep it when the plan has it.
test('a moved piece stays where he put it until the plan is read again', async () => {
  const tasks = company()
  const task = large(tasks.tasks[0]!)
  tasks.tasks = [task]
  let come: (rows: PlanRow[]) => void = () => {}
  const moves = underWay()
  const all = systems({ show: () => {}, read: () => new Promise((done) => { come = done }), open: () => {}, moves })
  const id = `${task.id}/Walls`
  await all.update({ tasks } as Parts)
  const inside = all.press(task.id)
  come([row('Walls', 'waiting')])
  await inside
  moves.written(moves.start(id, 'later'))
  expect(moves.of(id)?.to).toBe('later')
  const later = { ...tasks }
  const anew = all.update({ tasks: later } as Parts)
  // What waits came meanwhile, and the plan has not.
  await all.update({ tasks: later, waits: null } as Parts)
  expect(moves.of(id)?.to).toBe('later')
  come([{ ...row('Walls', 'waiting'), orbit: 'later' }])
  await anew
  expect(moves.of(id)).toBeUndefined()
})

// Breaks: leave the mark of the last write out of what the moves hear; or read the plan anew with the tasks alone.
test('a moved piece goes back once a plan read after a later write has it where it was', async () => {
  const tasks = company()
  const task = large(tasks.tasks[0]!)
  tasks.tasks = [task]
  let stored = 'one'
  const moves = underWay(() => stored)
  const all = systems({ show: () => {}, read: async () => [row('Walls', 'waiting')], open: () => {}, moves })
  const id = `${task.id}/Walls`
  await all.update({ tasks, stored } as Parts)
  await all.press(task.id)
  moves.written(moves.start(id, 'later'))
  // A plan that is as old as the move says nothing of it.
  const later = { ...tasks }
  await all.update({ tasks: later, stored } as Parts)
  expect(moves.of(id)?.to).toBe('later')
  // He took it back before any plan had it; the mark comes after the tasks.
  stored = 'two'
  await all.update({ tasks: later, stored } as Parts)
  expect(moves.of(id)).toBeUndefined()
})

// Break: take in every plan that comes, whenever it was asked for.
test('a plan asked for earlier that comes later changes nothing', async () => {
  const tasks = company()
  const task = large(tasks.tasks[0]!)
  tasks.tasks = [task]
  const answers: ((rows: ReturnType<typeof row>[]) => void)[] = []
  let shown: Parts | undefined
  const all = systems({ show: (parts) => { shown = parts }, read: () => new Promise((give) => answers.push(give)), open: () => {} })
  await all.update({ tasks, stored: 'one' } as Parts)
  const entered = all.press(task.id)
  answers.shift()!([row('Walls', 'waiting')])
  await entered
  const later = { ...tasks }
  const first = all.update({ tasks: later, stored: 'one' } as Parts)
  const second = all.update({ tasks: later, stored: 'two' } as Parts)
  const [old, fresh] = answers
  fresh!([{ ...row('Walls', 'waiting'), orbit: 'later' }])
  await second
  old!([row('Walls', 'waiting')])
  await first
  expect(shown?.tasks?.tasks.map(({ orbit }) => orbit)).toEqual(['later'])
})

// Break: give each piece the number of its task, and all of them have one planet.
test('the pieces of a task the company numbered have planets of their own', () => {
  const [task] = company().tasks
  const pieces = inner({ ...large(task!), number: 7 }, ROWS).filter(({ step }) => step !== 'done')
  numbered(pieces)
  settle(pieces.map(({ id }) => id))
  expect(new Set(pieces.map(({ id }) => kind(id))).size).toBe(pieces.length)
  numbered([])
})

// Breaks: leave the task's id where a piece's planet belongs, or show who has something of another task.
test('inside a task a member is at the piece that their chat holds, between two turns too', () => {
  const { tasks } = company()
  const garden = { ...tasks[0]!, rows: ['Beds', 'Paths'].map((id) => ({ ...tasks[0]!.rows[0]!, id, owners: ['Ada'] })) }
  const pieces = inner(garden, ['Beds', 'Paths'].map((id) => ({ ...row(id, 'held'), owners: ['Ada'] })))
  const at = (holds: object, stands: object | null = null) => {
    const staff = { members: [{ name: 'Ada', role: null, state: 'idle', since: null, stands, holds: { action: '', task: garden.id, row: null, waits: null, ...holds } }] } as Members
    return standings(here(staff, garden, pieces, [garden]), { tasks: pieces, unread: 0 }, [], 0).map(({ state, task }) => `${state} ${task}`)
  }
  expect(at({ row: 'Paths' })).toEqual([`work ${garden.id}/Paths`])
  expect(at({ row: 'Paths', waits: 'its review' })).toEqual([`wait ${garden.id}/Paths`])
  expect(at({ row: 'Paths' }, { is: 'waits', for: 'run', task: garden.id, row: null, whom: [], since: null })).toEqual([`wait ${garden.id}/Paths`])
  expect(at({}), 'a review').toEqual([`work ${garden.id}/Beds`])
  expect(at({ task: 'T-0099', row: 'Paths' })).toEqual([])
})

// Breaks: leave out the first task of all, or whether a piece is theirs.
test('inside a task those at work are who works on a piece of it now', () => {
  const { tasks } = company()
  const owned = (id: string, ...owners: string[]) => ({ ...tasks[0]!.rows[0]!, id, owners })
  const garden = { ...tasks[0]!, rows: [owned('Beds', 'Ada'), owned('Paths', 'Bo'), owned('Unlisted', 'Eve')] }
  const bus = { ...tasks[1]!, rows: [owned('Stops', 'Bo', 'Cy')] }
  const staff = { members: ['Ada', 'Bo', 'Cy', 'Di', 'Eve'].map((name) => ({ name, role: null, state: name === 'Di' ? 'idle' : 'working' })) } as Members
  const pieces = inner(garden, [{ ...row('Beds', 'held'), owners: ['Ada'] }, { ...row('Paths', 'held'), owners: ['Bo'] }])
  expect(here(staff, garden, pieces, [bus, garden]).members.map(({ name }) => name)).toEqual(['Ada', 'Di'])
  expect(here(staff, garden, pieces, [garden, bus]).members.map(({ name }) => name)).toEqual(['Ada', 'Bo', 'Di'])
})

// Breaks: show those that wait in another task; or leave each at its first piece.
test('inside a task those that wait are who does it here, each at the piece it waits with', () => {
  const { tasks } = company()
  const garden = { ...tasks[0]!, rows: [{ ...tasks[0]!.rows[0]!, id: 'Beds', owners: ['Ada', 'Bo'] }] }
  const at = (id: string) => `${garden.id}/${id}`
  const waits = (task: string | null, row: string | null) => ({ is: 'waits' as const, for: 'run' as const, task, row, whom: [], since: null })
  const staff = { members: Object.entries({ Ada: waits(garden.id, 'Paths'), Bo: waits(null, null), Cy: waits('T-0009', 'Paths'), Di: null }).map(([name, stands]) => ({ name, role: null, state: 'idle', since: null, stands })) } as Members
  const pieces = inner(garden, [{ ...row('Beds', 'held'), owners: ['Ada', 'Bo'] }, row('Paths', 'waiting')])
  expect(here(staff, garden, pieces, [garden]).members.map(({ name, stands }) => [name, stands?.is === 'waits' ? stands.task : null])).toEqual([['Ada', at('Paths')], ['Bo', at('Beds')], ['Di', null]])
})

// Breaks: show the pieces that come after he has left; open the card of a big task, or the task's for a piece; or give
// the star no pieces.
test('a press flies into a big task, opens a small one and a piece, and the way out leads back to the company', async () => {
  const tasks = company()
  const [first, second] = [large(tasks.tasks[0]!), { ...tasks.tasks[1]!, rows: [], filled: { done: 0, all: 1 } }]
  tasks.tasks = [first, second]
  const seen: string[] = []
  let answer: (rows: PlanRow[] | null) => void = () => {}
  const all = systems({
    show: ({ system, sun, tasks }) => seen.push(`${system ?? 'company'}: ${tasks?.tasks.length}${sun ? `, a star of ${sun.pieces}` : ''}`),
    read: () => new Promise((resolve) => { answer = resolve }),
    open: (task, page) => seen.push(`card ${task} ${page ?? ''}`.trim()),
  })
  await all.update({ tasks } as Parts)
  await all.press(second.id)
  expect(all.out()).toBe(false)

  const entered = all.press(first.id)
  answer(ROWS)
  await entered
  await all.press(`${first.id}/Piece 4`)
  await all.press(first.id, 'needs')
  expect(all.out()).toBe(true)
  expect(seen).toEqual(['company: 2', `card ${second.id}`, `${first.id}: 27, a star of ${first.filled?.all}`, `card ${first.id}/Piece 4`, `card ${first.id} needs`, 'company: 2'])

  const left = all.press(first.id)
  all.out()
  answer(ROWS)
  await left
  expect(seen.at(-1)).toBe('company: 2')
})

// Breaks: leave out what a piece waits for, here or in another task, or name what was done already; show words that only
// repeat its name; take the points or the requests of the task; say 0 points of one that says none; or find one that was dropped.
test('a piece tells its own words, points and requests, and the open pieces it waits for', () => {
  const [task] = company().tasks
  const pr = { ...task!.prs[0]!, number: 21, rows: ['Second'] }
  const own = { ...task!, prs: [pr, { ...pr, number: 22, rows: ['First'] }, { ...pr, number: 23, rows: undefined }], rows: [{ ...task!.rows[0]!, id: 'Second', on_hold: 'the spring' }] }
  const rows = [
    { ...row('Old', 'done'), points: 5 }, { ...row('First', 'held', 'Old'), text: 'The First', points: 0 }, row('Gone', 'dropped'),
    { ...row('Second', 'waiting', 'First', 'Old'), elsewhere: [{ task: 'T-0009', row: 'Door', state: 'waiting' as const }, { task: 'T-0009', row: 'Key', state: 'done' as const }] },
  ]
  expect(pieceIn(own, rows, 'Second')).toEqual({ name: 'The Second', words: 'Second', points: null, done: false, hold: 'the spring', waits: ['The First', 'Door of T-0009'], after: [], prs: [pr] })
  expect(pieceIn(own, rows, 'Second', { tasks: { ...company(), tasks: [{ ...task!, id: 'T-0009', title: 'Town hall' }] } })!.waits).toEqual(['The First', 'Door of Town hall'])
  expect(pieceIn(own, rows, 'First')).toMatchObject({ words: null, points: 0, waits: [], hold: null })
  expect(pieceIn(own, rows, 'Old')).toMatchObject({ points: 5, done: true })
  expect([pieceIn(own, rows, 'Gone'), pieceIn(own, rows, 'Nothing')]).toEqual([undefined, undefined])
})

// Breaks: leave out a wait for no row, name a row twice, or tell one of a piece that co says can begin.
test('a piece tells what else it comes after while it waits, as its plan names it', () => {
  const [task] = company().tasks
  const words = ['First', 'T-0009 Door', 'https://github.com/acme/site/pull/12', 'Q-0007 yes', 'run 41']
  const second = { ...row('Second', 'waiting', 'First'), words, elsewhere: [{ task: 'T-0009', row: 'Door', state: 'done' as const }] }
  const after = (state: Row['state'], plan: PlanRow) =>
    pieceIn({ ...task!, rows: [{ ...task!.rows[0]!, id: 'Second', state }] }, [row('First', 'done'), plan], 'Second')!.after
  expect(after('waits', second)).toEqual(words.slice(2))
  // An older co does not say whether it waits.
  expect(after(undefined, second)).toEqual(words.slice(2))
  expect([after('open', second), after('taken', { ...second, state: 'held' })]).toEqual([[], []])
})

// Breaks: go one step only; keep a finished piece in the chain; or walk back out from what the pressed one holds up.
test('a chain holds all a piece waits for and all it holds up, the whole way', () => {
  const rows = [
    row('Old', 'done'), row('First', 'held', 'Old'), row('Second', 'waiting', 'First'), row('Beside', 'waiting', 'First'), row('Third', 'waiting', 'Second'),
    row('Other', 'waiting'), row('Last', 'waiting', 'Third', 'Other'), row('Alone', 'waiting', 'Old'),
  ]
  const its = (of: string) => chain(of, steps(rows))?.steps.map((step) => step.join(' > ')).sort()
  expect(its('Second')).toEqual(['First > Second', 'Second > Third', 'Third > Last'])
  expect(its('Last')).toEqual(['First > Second', 'Other > Last', 'Second > Third', 'Third > Last'])
  expect([...chain('Second', steps(rows))!.pieces].sort()).toEqual(['First', 'Last', 'Second', 'Third'])
  expect([its('Old'), its('Alone')]).toEqual([undefined, undefined])
  // A finished piece in between has ended the wait before it.
  expect(chain('C', steps([row('A', 'held'), row('B', 'done', 'A'), row('C', 'waiting', 'B')]))).toBeUndefined()
  // A plan can go round in a ring.
  expect(chain('A', steps([row('A', 'waiting', 'B'), row('B', 'waiting', 'A')]))?.steps).toHaveLength(2)
})

// Breaks: keep the chain as it was when the plan changes; keep it on the way out; leave the pressed one out of
// `pieces`; or make the planets anew for a chain.
test('a lit chain follows the plan, and ends with its piece and on each way out', async () => {
  const tasks = company()
  const task = large(tasks.tasks[0]!)
  tasks.tasks = [task]
  const first = [row('First', 'held'), row('Second', 'waiting', 'First'), row('Old', 'done')]
  let rows = first
  const seen: Parts[] = []
  const all = systems({ show: (parts) => seen.push(parts), read: async () => rows, open: () => {} })
  const lit = () => seen.at(-1)!.chain?.steps.length
  const second = `${task.id}/Second`
  const anew = (now: PlanRow[]) => {
    rows = now
    return all.update({ tasks: { ...tasks } } as Parts)
  }
  await all.update({ tasks } as Parts)
  await all.press(task.id)
  expect([all.light(`${task.id}/Old`), all.letGo(), all.light(second), all.light(second)]).toEqual([false, false, true, false])
  const { pieces, steps } = seen.at(-1)!.chain!
  expect([[...pieces].sort(), steps]).toEqual([[`${task.id}/First`, second], [[`${task.id}/First`, second]]])
  // The same planets, so nothing is read again for them.
  expect(seen.at(-1)!.tasks).toBe(seen.at(-2)!.tasks)
  expect(seen.at(-2)!.steps).toEqual(steps)

  await anew([...first, row('Third', 'waiting', 'Second')])
  expect(lit()).toBe(2)
  await anew([row('First', 'held'), row('Second', 'done'), row('Third', 'waiting', 'Second')])
  expect([lit(), all.letGo()]).toEqual([undefined, false])

  await anew(first)
  expect([all.light(second), all.letGo(), lit()]).toEqual([true, true, undefined])
  all.light(second)
  expect([all.out(), seen.at(-1)!.system, lit(), all.letGo()]).toEqual([true, undefined, undefined, false])
  await all.press(task.id)
  expect(lit()).toBeUndefined()
})

// Breaks: tell of no pieces on their way; or read them again for a second press; or leave the sign when he goes or none come.
test('a big task tells that its pieces are on their way until they stand, he leaves or none come', async () => {
  const tasks = company()
  const [first, second] = [large(tasks.tasks[0]!), large(tasks.tasks[1]!)]
  tasks.tasks = [first, second]
  const answers: ((rows: PlanRow[] | null) => void)[] = []
  const seen: string[] = []
  let sign: string | undefined
  const all = systems({
    show: ({ system }) => seen.push(`${system ?? 'company'}, sign ${sign ?? 'gone'}`),
    read: () => new Promise((resolve) => answers.push(resolve)),
    open: (task) => seen.push(`card ${task}, sign ${sign ?? 'gone'}`),
    comes: (task) => { sign = task },
  })
  await all.update({ tasks } as Parts)
  const entered = all.press(first.id)
  expect(sign).toBe(first.id)
  await all.press(first.id)
  expect(answers).toHaveLength(1)
  await all.update({ tasks } as Parts)
  expect(sign).toBe(first.id)
  answers[0]!(ROWS)
  await entered
  expect(seen.at(-1)).toBe(`${first.id}, sign gone`)

  all.out()
  const left = all.press(first.id)
  all.out()
  expect(sign).toBeUndefined()
  answers[1]!(ROWS)
  await left

  void all.press(first.id)
  const other = all.press(second.id)
  expect(sign).toBe(second.id)
  answers[3]!(null)
  await other
  expect(seen.at(-1)).toBe(`card ${second.id}, sign gone`)
})

// Breaks: tell of the way in once the pieces came; or not of the way back before they do.
test('the way into a big task is a step from the press on, and going back before its pieces come opens nothing', async () => {
  const tasks = company()
  const task = large(tasks.tasks[0]!)
  tasks.tasks = [task]
  const seen: string[] = []
  let answer: (rows: PlanRow[] | null) => void = () => {}
  const all = systems({
    show: ({ system }) => seen.push(system ?? 'company'),
    read: () => new Promise((resolve) => { answer = resolve }),
    open: (id) => seen.push(`card ${id}`),
    went: (id) => seen.push(`into ${id}`),
    returned: () => seen.push('returned'),
  })
  await all.update({ tasks } as Parts)
  const left = all.press(task.id)
  expect(seen).toEqual(['company', `into ${task.id}`])
  all.out()
  answer(ROWS)
  await left
  expect(seen.slice(2)).toEqual(['company', 'returned'])
  const none = all.press(task.id)
  answer(null)
  await none
  expect(seen.slice(4)).toEqual([`into ${task.id}`, `card ${task.id}`, 'returned'])
})

// Breaks: forget `into`; or open the card where no pieces come; or go in again with every answer; or after he went out.
test('a page loaded anew goes into the task he was in, and gives the way up where it is gone', async () => {
  const tasks = company()
  const task = large(tasks.tasks[0]!)
  tasks.tasks = [task]
  const again = (rows: PlanRow[] | null, into = task.id) => {
    const seen: string[] = []
    const all = systems({
      show: ({ system }) => seen.push(system ?? 'company'),
      read: () => Promise.resolve(rows),
      open: (id) => seen.push(`card ${id}`),
      went: (id) => seen.push(`into ${id}`),
      returned: () => seen.push('returned'),
      into,
    })
    return { all, seen }
  }
  const back = again(ROWS)
  await back.all.update({} as Parts)
  await back.all.update({ tasks } as Parts)
  expect(back.seen).toEqual(['company', 'company', `into ${task.id}`, task.id])
  await back.all.update({ tasks: { ...tasks } } as Parts)
  back.all.out()
  await back.all.update({ tasks: { ...tasks } } as Parts)
  expect(back.seen.slice(4)).toEqual([task.id, 'company', 'company'])

  const none = again(null)
  await none.all.update({ tasks } as Parts)
  expect(none.seen).toEqual(['company', `into ${task.id}`, 'returned'])
  const gone = again(ROWS, 'T-0009')
  await gone.all.update({ tasks } as Parts)
  expect(gone.seen).toEqual(['company', 'returned'])

  const left = again(ROWS)
  await left.all.update({} as Parts)
  left.all.out()
  await left.all.update({ tasks } as Parts)
  expect(left.seen).toEqual(['company', 'company'])
})

// Breaks: give the pieces the company's signs, or none; or drop the page that a press on the red sign asks for.
test('inside a task each piece has the signs of its own questions and its unread entries', async () => {
  const tasks = company()
  const task = large(tasks.tasks[0]!)
  tasks.tasks = [task]
  const item = (n: number, own?: string) => ({ n, what: `Question ${n}`, details: { task: task.id }, row: own })
  const waits = { items: [item(1, 'Walls'), item(2)], blockers: [], lists: [], hidden: 0, later: [], later_hidden: 0, unread: 0 } as unknown as Parts['waits']
  const mail = { tasks: [{ task: task.id, unread: 5, rows: [{ row: 'Roof', unread: 2 }] }] }
  let shown: Parts = {}
  const opened: unknown[] = []
  const all = systems({ show: (parts) => { shown = parts }, read: async () => [row('Walls', 'held'), row('Roof', 'done')], open: (...to) => opened.push(to) })
  await all.update({ tasks, waits, mail } as Parts)
  await all.press(task.id)
  const [walls, roof] = [`${task.id}/Walls`, `${task.id}/Roof`]
  expect([walls, roof].map((id) => asksOf(shown.waits, id))).toEqual([1, 0])
  expect(shown.sun?.asks).toBe(2)
  expect(shown.mail).toEqual({ tasks: [{ task: roof, unread: 2, rows: [] }] })
  await all.press(walls, 'needs')
  expect(opened).toEqual([[walls, 'needs']])
})
