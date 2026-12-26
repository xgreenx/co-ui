// The inside of a big task: its pieces as planets round the task, by the same rules as the tasks round the company.
// Inmost what is under way or can begin, further out what waits for another piece, outmost what is finished.

import { called } from '../dom.js'
import { firstTasks } from '../orbits.js'
import { asksOf } from '../waiting.js'

/** @import { Blocker, Chain, Members, Orbit, Parts, PlanRow, Task, Tasks } from '../answers.js' */

/** From so many pieces, done or open, a task is a system of its own: a press flies into it. */
const BIG = 2

/** @param {Task} task */
export const big = ({ filled }) => (filled?.all ?? 0) >= BIG

/** What stands between a task's id and its piece's in the id of a planet. */
const OF = '/'

/** The task and the piece that a planet inside stands for. @param {string} id */
export function pieceOf(id) {
  const at = id.indexOf(OF)
  return at < 0 ? undefined : { task: id.slice(0, at), piece: id.slice(at + OF.length) }
}

/** The pieces that are not finished. @param {PlanRow[]} rows */
const open = (rows) => rows.filter(unfinished)

/** Whether a piece is not finished. @param {Pick<PlanRow, 'state'>} row */
const unfinished = ({ state }) => state === 'waiting' || state === 'held'

/**
 * What a piece waits for: the open pieces before it, here and in other tasks.
 * @param {PlanRow} row @param {PlanRow[]} rows all of its plan @param {Set<string | null>} ahead @param {string} since
 * @returns {Blocker[]}
 */
const waitsFor = ({ after, elsewhere }, rows, ahead, since) => [
  ...after.filter((id) => ahead.has(id)).map((id) => ({ id, by: null, what: rows.find((one) => one.id === id)?.label ?? id, to: null, since })),
  ...elsewhere.filter(unfinished).map(({ task, row }) => ({ id: `${task}${OF}${row}`, by: null, what: `${row} of ${task}`, to: null, since })),
]

/** Each step from an open piece to an open one that waits for it. @param {PlanRow[]} rows all of the plan @returns {Chain['steps']} */
export function steps(rows) {
  const all = open(rows)
  const ids = new Set(all.map(({ id }) => id))
  return all.flatMap(({ id, after }) => (id === null ? [] : after.filter((from) => ids.has(from)).map((from) => /** @type {[string, string]} */ ([from, id]))))
}

/**
 * The open pieces that `of` waits for and those that wait for it, the whole way; none where nothing open comes before
 * or after it.
 * @param {string} of @param {Chain['steps']} all each step of the plan @returns {Chain | undefined}
 */
export function chain(of, all) {
  /** All steps that lead on from `of`, one way. @param {0 | 1} here @param {0 | 1} there */
  const walk = (here, there) => {
    // What it finds joins the round it goes, each piece once.
    const reached = new Set([of])
    for (const one of reached) for (const step of all) if (step[here] === one) reached.add(step[there])
    return all.filter((step) => reached.has(step[here]))
  }
  const its = [...new Set([...walk(1, 0), ...walk(0, 1)])]
  return its.length ? { of, pieces: new Set(its.flat()), steps: its } : undefined
}

/**
 * The pieces of `task` as tasks of their own. A dropped one is left out.
 * @param {Task} task @param {PlanRow[]} rows all of its plan @returns {Task[]}
 */
export function inner(task, rows) {
  const ahead = new Set(open(rows).map(({ id }) => id))
  return rows.flatMap((row, i) => {
    if (row.state === 'dropped') return []
    const done = row.state === 'done'
    const waits = done ? [] : waitsFor(row, rows, ahead, task.last)
    /** @type {Orbit} */
    const orbit = done ? 'later' : waits.length ? 'next' : 'now'
    const { id, label, text, owners, taken } = row
    const own = task.rows.find((one) => one.id !== null && one.id === id)
    return [{
      ...task,
      id: `${task.id}${OF}${id ?? `row ${i + 1}`}`,
      title: label ?? id ?? 'A piece hidden on this page',
      number: undefined,
      // Its words, where they say more than its name.
      goal: text && text !== label ? text : null,
      step: done ? 'done' : 'execution',
      paused: own?.on_hold ? task.last : null,
      orbit,
      placed: null,
      rows: done ? [] : [own ?? { id, label, says: null, owners, taken, written: null, free_for: null, on_hold: null }],
      filled: { done: done ? 1 : 0, all: 1 },
      prs: [],
      decisions: [],
      blockers: waits,
    }]
  })
}

/**
 * Who is seen inside `task`: of those at work only who works on one of its pieces, and of those that wait only who does it
 * here, each at the piece it waits with.
 * @param {Members} members @param {Task} task @param {Task[]} pieces @param {Task[]} tasks the company's @returns {Members}
 */
export function here({ members }, task, pieces, tasks) {
  const first = firstTasks(tasks)
  const at = firstTasks(pieces)
  return {
    members: members.flatMap((one) => {
      const { name, state, stands } = one
      if (state === 'working') return first.get(name)?.id === task.id && at.has(name) ? [one] : []
      if (stands?.is !== 'waits') return [one]
      if ((stands.task ?? first.get(name)?.id) !== task.id) return []
      const its = pieces.find(({ id }) => id === `${task.id}${OF}${stands.row}`) ?? at.get(name)
      return its ? [{ ...one, stands: { ...stands, task: its.id } }] : []
    }),
  }
}

/**
 * Shows the company's tasks or the pieces of one of them in `space`, which knows neither from the other.
 * @param {object} does
 * @param {(parts: Parts) => void} does.show the planets to show, and what is their sun
 * @param {(task: string) => Promise<PlanRow[] | null>} does.read all rows of a task's plan
 * @param {(task: string, page?: 'needs') => void} does.open the card of a task
 * @param {(task: string) => void} [does.went] he goes into a task
 * @param {() => void} [does.returned] he is in no task after all: its pieces did not come, or he turned back before
 * @param {(task?: string) => void} [does.comes] whose pieces are on their way, or none's
 * @param {() => void} [does.stand] the pieces of a task stand anew, and a card may name one of them
 * @param {string} [does.into] the task he was in before the page loaded anew
 */
export function systems({ show, read, open, went, returned, comes, stand, into }) {
  /** @type {Parts | undefined} */
  let company
  /** The task whose inside is shown, or was asked for last. @type {string | undefined} */
  let inside
  /** @type {PlanRow[] | undefined} */
  let rows
  /** The planet of the piece whose chain is lit. @type {string | undefined} */
  let lit
  /** The planets of the pieces, made once for each answer. @type {{ of: Task, rows: PlanRow[], tasks: Tasks, steps: Chain['steps'] } | undefined} */
  let pieces

  const tell = () => comes?.(rows ? undefined : inside)

  /** The chain of a planet inside, by planets. @param {string} planet @returns {Chain | undefined} */
  function chained(planet) {
    return pieces && rows ? chain(planet, pieces.steps) : undefined
  }
  function draw() {
    tell()
    if (!company) return
    const task = company.tasks?.tasks.find(({ id }) => id === inside)
    if (!task || !rows) return show(company)
    const fresh = pieces?.of !== task || pieces.rows !== rows
    if (fresh) {
      /** @param {string} piece */
      const planet = (piece) => `${task.id}${OF}${piece}`
      pieces = { of: task, rows, tasks: { tasks: inner(task, rows), unread: 0 }, steps: steps(rows).map(([from, to]) => [planet(from), planet(to)]) }
    }
    const made = /** @type {NonNullable<typeof pieces>} */ (pieces)
    const asks = asksOf(company.waits, task.id)
    const sun = { asks, says: called(task), pieces: task.filled?.all ?? 0, press: () => open(task.id, asks ? 'needs' : undefined) }
    const its = lit === undefined ? undefined : chained(lit)
    // A piece that ended lets its chain go.
    lit = its?.of
    const members = company.members && here(company.members, task, made.tasks.tasks, company.tasks?.tasks ?? [])
    show({ ...company, members, mail: null, system: task.id, sun, tasks: made.tasks, chain: its, steps: made.steps })
    if (fresh) stand?.()
  }
  /** @param {string} id @param {boolean} [again] he was in it already */
  async function enter(id, again) {
    lit = undefined
    inside = id
    rows = undefined
    tell()
    // From the press on it is a step that "back" undoes.
    went?.(id)
    const came = await read(id)
    // He may have gone elsewhere while they came.
    if (inside !== id) return
    if (!came) {
      inside = undefined
      tell()
      if (!again) open(id)
      return returned?.()
    }
    rows = came
    draw()
  }
  /** Goes into the task he was in, once the tasks are there. */
  async function resume() {
    if (!into || !company?.tasks) return
    const was = company.tasks.tasks.find(({ id }) => id === into)
    into = undefined
    if (was && big(was)) await enter(was.id, true)
    else returned?.()
  }
  return {
    /** @param {Parts} parts */
    async update(parts) {
      const same = company?.tasks === parts.tasks
      company = parts
      const task = inside
      if (task && !parts.tasks?.tasks.some(({ id }) => id === task)) {
        const came = rows
        inside = rows = lit = undefined
        if (!came) returned?.()
      }
      else if (task && rows && !same) {
        const came = await read(task)
        if (inside === task && came) rows = came
      }
      draw()
      await resume()
    },
    /** Into a task that a step of the page names. @param {string} task */
    async into(task) {
      into = task
      await resume()
    },
    /** A press or Enter on a planet; with a page, on the sign at it. @param {string} id @param {'needs'} [page] */
    async press(id, page) {
      if (pieceOf(id)) return open(id)
      const task = company?.tasks?.tasks.find((one) => one.id === id)
      if (!task || !big(task) || page) return open(id, page)
      // They are on their way already.
      if (inside === id) return
      await enter(id)
    },
    inside: () => inside !== undefined,
    /** The piece that a planet inside stands for, while its task is shown. @param {string} id */
    piece: (id) => (pieceOf(id)?.task === inside ? pieces?.tasks.tasks.find((one) => one.id === id) : undefined),
    /** Lights the chain of a piece; whether there was one to light, and it was not lit yet. @param {string} planet */
    light(planet) {
      if (lit === planet || !chained(planet)) return false
      lit = planet
      draw()
      return true
    },
    /** Lets the chain go; whether one was lit. */
    letGo() {
      const was = lit !== undefined
      lit = undefined
      if (was) draw()
      return was
    },
    /** Back to the company; whether there was a way out. */
    out() {
      const was = inside !== undefined
      const came = rows
      inside = rows = into = lit = undefined
      if (was) draw()
      if (was && !came) returned?.()
      return was
    },
  }
}
