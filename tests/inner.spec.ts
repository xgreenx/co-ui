// The inside of a big task: a planet for each of its pieces, and the ways in and out.

import { expect, test } from '@playwright/test'
import type { Parts, PlanRow, Task } from '../page/answers.js'
import { kind, numbered, settle } from '../page/planets.js'
import { inner, systems } from '../page/space/inner.js'
import { sample } from './answers.js'

const row = (id: string, state: PlanRow['state'], ...after: string[]): PlanRow =>
  ({ id, label: `The ${id}`, text: id, owners: [], taken: null, state, after, elsewhere: [], words: [] })

/** 20 open pieces, of which `Piece 5` and those after it wait for the one before; 7 finished and one dropped. */
const ROWS = [
  ...Array.from({ length: 7 }, (_, i) => row(`Ready ${i}`, 'done')),
  ...Array.from({ length: 20 }, (_, i) => row(`Piece ${i}`, i < 3 ? 'held' : 'waiting', ...(i < 5 ? ['Ready 1'] : [`Piece ${i - 1}`]))),
  row('Old plan', 'dropped'),
]
const company = () => sample()['page.tasks']!
const large = (task: Task) => ({ ...task, rows: Array.from({ length: 20 }, (_, i) => ({ ...task.rows[0]!, id: `Piece ${i}` })) })

// Break: leave out a piece without an id, or one that waits.
test('a task has as many planets as open pieces, and a faint one for each finished', () => {
  const [task] = company().tasks
  const nameless = { ...row('', 'waiting'), id: null, label: null }
  const planets = inner(large(task!), [...ROWS, nameless, nameless])
  const on = (orbit: string) => planets.filter((one) => one.orbit === orbit)
  expect(planets.filter(({ step }) => step !== 'done')).toHaveLength(22)
  expect(on('now').map(({ title }) => title)).toEqual(['The Piece 0', 'The Piece 1', 'The Piece 2', 'The Piece 3', 'The Piece 4', 'A piece not shown here', 'A piece not shown here'])
  expect(on('next')).toHaveLength(15)
  expect(on('later').every(({ step }) => step === 'done')).toBe(true)
  expect(on('later')).toHaveLength(7)
  expect(new Set(planets.map(({ id }) => id)).size).toBe(planets.length)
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

// Breaks: show the pieces that come after he has left; or open the card of a big task; or give the star no pieces.
test('a press flies into a big task and opens a small one, and the way out leads back to the company', async () => {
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
  expect(seen).toEqual(['company: 2', `card ${second.id}`, `${first.id}: 27, a star of ${first.filled?.all}`, `card ${first.id}`, `card ${first.id} needs`, 'company: 2'])

  const left = all.press(first.id)
  all.out()
  answer(ROWS)
  await left
  expect(seen.at(-1)).toBe('company: 2')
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
  expect(none.seen).toEqual(['company', 'returned'])
  const gone = again(ROWS, 'T-0009')
  await gone.all.update({ tasks } as Parts)
  expect(gone.seen).toEqual(['company', 'returned'])

  const left = again(ROWS)
  await left.all.update({} as Parts)
  left.all.out()
  await left.all.update({ tasks } as Parts)
  expect(left.seen).toEqual(['company', 'company'])
})
