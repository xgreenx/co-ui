// How a task stands: whether somebody works on it, its deployments, what holds it up, and what the owner can do with it.

import { deployments } from '../deploys.js'
import { AT_WORK } from '../doing.js'
import { day, el, linked, moment, short, swap } from '../dom.js'
import { STEPS } from '../map/planet.js'
import { nameOf } from '../named.js'
import { past } from '../past.js'
import { request } from '../request.js'
import { history } from '../source.js'
import { stance } from '../team.js'
import { pieceName } from './pieces.js'
import { SHOWN, edge, part } from './tile.js'

/** @import { Parts, Task, TaskPr } from '../answers.js' */
/** @import { Piece } from './piece.js' */
/** @import { ways } from '../say/ways.js' */
/** @import { Mate } from '../team.js' */
/** @import { Wait } from '../waiting.js' */
/** @import { tile } from './tile.js' */

/** Who moves next on a pull request, in words. */
const MOVES = { author: 'its author works on it', reviewers: 'waits for its reviewers', merge: 'ready to merge' }

/** As it stands behind a name. @param {string} words */
const lower = (words) => words.replace(/^./, (first) => first.toLowerCase())

/** A member, with how they stand where they don't work on it right now. @param {Mate} mate @param {string} says */
const behind = ({ name }, says) => (says === AT_WORK ? nameOf(name) : `${nameOf(name)}, ${lower(says)}`)

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })
const DAY = 86_400_000

/** The day since which nothing happened: its name within a week, then its date; nothing in the first 24 hours. @param {string} at */
function quietSince(at) {
  const long = Date.now() - Date.parse(at)
  return long < DAY ? '' : long < 6 * DAY ? weekday.format(new Date(at)) : day(at)
}

/** @param {ReturnType<typeof tile>} status @param {ReturnType<typeof ways>} says @param {HTMLElement} back gets the focus of a button that is gone */
export function standing(status, says, back) {
  const now = el('b', 'now')
  const aim = el('p', 'aim')
  const doing = el('ul', 'some')
  status.body.append(now, aim, doing)
  const steps = el('div', 'steps')
  status.body.append(steps)
  const work = edge()
  status.place.append(work)
  const goal = el('p', 'goal')
  const rules = el('div', 'rules')
  const runs = part('Deployments', 'deploys')
  const holds = part('What holds it up', 'holds')
  const turns = el('div', '')
  const prs = part('Pull requests', 'prs')
  let drawDeploys = () => {}
  const deploys = deployments(() => drawDeploys())
  const before = past(history)
  /** @param {TaskPr[]} all */
  const requests = (all) => prs.fill(all.map((pr) => el('div', '', request(pr), el('p', 'quiet', MOVES[pr.move]))))
  return {
    page: [goal, rules, runs.place, holds.place, prs.place, turns, before.place],
    /** Its page opens. */
    opened: before.show,
    /** @param {Task} task @param {Parts} parts @param {Wait[]} own what waits on the owner in it @param {number} left how many of them are open @param {Mate[]} mates */
    show(task, parts, own, left, mates) {
      before.place.hidden = false
      goal.textContent = task.goal
      goal.hidden = !task.goal
      const had = mates.filter(({ has, act }) => has.length || act)
      const working = !task.paused && had.length > 0
      // What waits on the owner is told before a piece whose member waits too.
      const busy = !task.paused && had.some(({ here }) => here)
      deploys.show(task.id)
      const holding = task.blockers.find((blocker) => blocker.to && !own.some((wait) => wait.key === `${task.id}-${blocker.id}`))?.to
      const quiet = task.paused || mates.some(({ member }) => member?.state === 'working') ? '' : quietSince(task.last)
      drawDeploys = () => {
        const goes = deploys.now()
        now.textContent = goes ? goes.name : task.paused ? 'Paused' : busy || (working && !left) ? 'In work' : left ? 'Waits for you' : 'Nobody works on it now'
        aim.textContent = goes ? (goes.title === goes.name ? '' : goes.title) : [STEPS[task.step], ...(holding ? [`waits for ${nameOf(holding)}`] : []), ...(quiet ? [`quiet since ${quiet}`] : [])].join(', ')
        aim.hidden = !aim.textContent
        status.more.textContent = goes?.place ?? ''
        work.hidden = goes ? goes.waits : !busy
        doing.hidden = !!goes
        swap(steps, el('div', '', ...(goes ? [goes.road] : [])))
        runs.fill(deploys.all())
      }
      drawDeploys()
      const line = (/** @type {string} */ what, /** @type {string} */ who) => el('li', '', el('span', '', what), el('small', '', who))
      const underWay = task.rows.flatMap((row) => {
        const its = mates.filter(({ has }) => has.includes(row))
        return its.length ? [line(pieceName(row), its.map((mate) => behind(mate, stance(mate, row, task))).join('; '))] : []
      })
      const acts = mates.flatMap((mate) => (mate.act ? [line(mate.act, behind(mate, stance(mate, null, task)))] : []))
      swap(doing, el('ul', '', ...(working ? [...underWay, ...acts] : []).slice(0, SHOWN)))

      swap(rules, el('div', '',
        ...(task.paused ? [el('p', '', `Paused since ${moment(task.paused)}: nothing new starts in it.`)] : []),
        ...(task.merges_without_owner ? [] : [el('p', '', 'Each of its pull requests waits for your yes.')]),
      ))
      swap(turns, el('div', '', says.task(task, parts)), back)
      // Those on the owner stand on their own page, in full.
      const others = task.blockers
        .filter((blocker) => !own.some((wait) => wait.key === `${task.id}-${blocker.id}`))
        .map(({ id, what, to }) => el('li', '', el('span', '', what ?? id ?? 'Hidden on this page'), el('span', 'quiet', to ? `waits for ${nameOf(to)}` : '')))
      holds.fill(others.length ? [el('ul', 'pieces', ...others)] : [])
      requests(task.prs)
    },
    /**
     * A piece of a task. The deployments, the history and the forms are the whole task's, and so is the time of what
     * happened last.
     * @param {Piece | string} piece as the plan has it, or why it is not there @param {Mate[]} mates those named for it @param {Task} task @param {number} left how many questions about it wait on the owner
     */
    piece(piece, mates, task, left) {
      const { paused } = task
      const its = mates.flatMap((mate) => mate.has.map((row) => ({ name: nameOf(mate.name), says: stance(mate, row, task) })))
      const { words, done, hold, waits, after, prs } = typeof piece === 'string' ? { words: null, done: false, hold: null, waits: [], after: [], prs: [] } : piece
      const working = typeof piece !== 'string' && !done && !hold && !paused && its.length > 0
      const busy = working && its.some(({ says }) => says === AT_WORK)
      /** What comes first, each with what is known of it. @param {(word: string) => (Node | string)[]} told */
      const first = (told) => [
        ...waits.map((name) => ({ what: [name], how: 'comes first' })),
        ...after.map((word) => ({ what: told(word), how: 'it comes after this' })),
      ]
      deploys.clear()
      drawDeploys = () => {}
      before.place.hidden = true
      now.textContent = typeof piece === 'string' ? piece : done ? 'Done' : hold ? 'On hold' : paused ? 'Its task is paused' : busy || (working && !left) ? 'In work' : left ? 'Waits for you' : waits.length ? 'Waits for another piece' : after.length ? 'Waits' : 'Nobody works on it now'
      aim.textContent = hold
      aim.hidden = !hold
      status.more.textContent = ''
      work.hidden = !busy
      doing.hidden = false
      swap(steps, el('div', ''))
      runs.fill([])
      swap(doing, el('ul', '', ...(words ? [el('li', 'words', el('span', '', words))] : []), ...(working ? its : []).map(({ name, says }) => el('li', '', el('span', '', name), el('small', '', lower(says)))), ...first((word) => [short(word)]).map(({ what, how }) => el('li', '', el('span', '', ...what), el('small', '', how)))))
      goal.textContent = words ?? (typeof piece === 'string' ? piece : '')
      goal.hidden = !goal.textContent
      swap(rules, el('div', '', ...(hold ? [el('p', '', `On hold: ${hold}`)] : []), ...(paused && !done ? [el('p', '', `Its task is paused since ${moment(paused)}: nothing new starts in it.`)] : [])))
      swap(turns, el('div', ''), back)
      const all = first(linked)
      holds.fill(all.length ? [el('ul', 'pieces', ...all.map(({ what, how }) => el('li', '', el('span', '', ...what), el('span', 'quiet', how))))] : [])
      requests(prs)
    },
    /** Reads its deployments anew. */
    deployed: deploys.again,
    clear() {
      deploys.clear()
      before.clear()
    },
  }
}
