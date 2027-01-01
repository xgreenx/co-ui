// The open tasks that a test's company starts with: more than the stream's sample has, one in each state a test needs.

import type { Tasks } from '../page/answers.js'

type Task = Tasks['tasks'][number]
type Row = Task['rows'][number]

/** A row that is free to a developer, but for what is its `own`. */
const row = (task: string, id: string, place: number, global: number, own: Partial<Row> = {}): Row => ({
  id, label: id, owners: [], free_for: 'developer', key: `${task}/${id}`, place, new: false, global, set: false,
  points: null, says: null, taken: null, written: null, on_hold: null, state: 'open', ...own,
})

/** What a task has to say of itself: the rest is as most have it. */
type Own = Partial<Task> & Pick<Task, 'points' | 'last' | 'goal' | 'placed' | 'filled'>

/** A task under way that nothing holds, but for what is its `own`. */
const task = (id: string, title: string, place: number, own: Own): Task => ({
  id, title, step: 'execution', place, new: false, base: 0, paused: null, orbit: 'now', merges_without_owner: true, spec: null,
  blockers: [], prs: [], decisions: [], rows: [], ...own,
})

export const tasks: Tasks = {
  tasks: [
    task('T-0001', 'Garden shop', 1, {
      points: { open: 0, done: 36, open_without: 7, done_without: 0 },
      last: '2026-05-04T09:40:00+00:00',
      goal: 'Customers can order seeds for a day they choose.',
      placed: '2026-05-01T08:00:00+00:00',
      filled: { done: 18, all: 25 },
      prs: [{ owner: 'acme', repo: 'site', number: 12, registered_by: 'dev-1', move: 'merge', since: null, rows: [] }],
      decisions: [
        { id: 'P-0002', day: '2026-05-04', text: 'Seeds are sold by weight.', rows: ['Calendar'] },
        { id: 'P-0001', day: '2026-05-02', text: 'The shop opens in one country first.', rows: ['Calendar'] },
      ],
      rows: [
        row('T-0001', 'Calendar', 1, 1, { label: 'Days without delivery', owners: ['dev-1'], free_for: null, taken: '2026-05-04T09:35:00+00:00', state: 'taken' }),
        row('T-0001', 'Basket', 2, 2, { label: 'Seeds by weight', owners: ['dev-2', 'rev-1'], free_for: null }),
        row('T-0001', 'Receipt', 3, 3),
        row('T-0001', 'Search', 4, 4),
        row('T-0001', 'Labels', 5, 5),
        row('T-0001', 'Opening', 6, 6),
        row('T-0001', 'Stock', 7, 7),
      ],
    }),
    task('T-0002', 'Bus times', 2, {
      points: { open: 0, done: 18, open_without: 11, done_without: 0 },
      last: '2026-05-04T10:30:00+00:00',
      goal: 'Each stop shows the next three buses.',
      placed: '2026-05-02T08:00:00+00:00',
      filled: { done: 9, all: 20 },
      blockers: [{ id: 'B1', by: 'dev-2', what: 'Which town comes second?', to: 'owner', since: '2026-05-04T10:30:00+00:00' }],
      prs: [{ owner: 'acme', repo: 'app', number: 7, registered_by: 'dev-1', move: 'reviewers', since: null, rows: [] }],
      rows: [
        row('T-0002', 'Stops', 1, 8, { label: 'The next three buses', owners: ['rev-1'], free_for: null }),
        row('T-0002', 'Routes', 2, 9),
        row('T-0002', 'Delays', 3, 10),
        row('T-0002', 'Holidays', 4, 11),
        row('T-0002', 'Night', 5, 12),
        row('T-0002', 'Map', 6, 13),
        row('T-0002', 'Screen', 7, 14),
        row('T-0002', 'Sound', 8, 15),
        row('T-0002', 'Tickets', 9, 16),
        row('T-0002', 'Colours', 10, 17),
        row('T-0002', 'Print', 11, 18),
      ],
    }),
    task('T-0003', 'Recipe book', 3, {
      points: { open: 0, done: 16, open_without: 0, done_without: 0 },
      last: '2026-05-03T08:00:00+00:00',
      goal: 'Families keep their recipes in one place.',
      orbit: 'next',
      placed: '2026-05-03T08:00:00+00:00',
      filled: { done: 8, all: 8 },
    }),
    task('T-0004', 'Old maps', 4, {
      points: { open: 0, done: 6, open_without: 3, done_without: 0 },
      last: '2026-05-04T08:00:00+00:00',
      goal: "The town's old maps can be seen online.",
      orbit: 'later',
      placed: '2026-05-04T08:00:00+00:00',
      filled: { done: 3, all: 6 },
      rows: [
        row('T-0004', 'Scans', 1, 19, { label: 'Sorted by year' }),
        row('T-0004', 'Names', 2, 20),
        row('T-0004', 'Paper', 3, 21),
      ],
    }),
    task('T-0005', 'Choir plan', 5, {
      step: 'discovery',
      points: { open: 0, done: 0, open_without: 0, done_without: 0 },
      last: '2026-05-01T07:00:00+00:00',
      goal: null,
      orbit: null,
      placed: null,
      filled: null,
    }),
  ],
  bases: { board: 0, global: 0 },
  unread: 1,
  unread_in: ['T-0006'],
}
