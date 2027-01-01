// The planets of the system that is shown: made as the tasks come, laid on their orbits, moved round the middle, and kept
// for the way back.

import { called, el } from '../dom.js'
import { turnTo } from '../map/camera.js'
import { awake, spoken } from '../map/planet.js'
import { ORBITS } from '../orbits.js'
import { numbered, settle as assign } from '../planets.js'
import { Vector3 } from '../three/three.js'
import { asksOf } from '../waiting.js'
import { big } from './inner.js'
import { letter, mark, marked } from './marks.js'
import { seed } from './numbers.js'
import { LARGE, seated } from './seats.js'
import { touch } from './touch.js'

/** @import { Scene } from 'three' */
/** @import { Parts, Task } from '../answers.js' */
/** @import { Moving, underWay } from '../orbits.js' */
/** @import { Thing } from './hands.js' */
/** @import { Look, Planet } from './look.js' */
/** @import { pace } from './pace.js' */

/**
 * @typedef {Thing & {
 *   id: string, task: Task, asks: number, share: number, awake: boolean, title: HTMLButtonElement, mark: HTMLElement, mail: HTMLElement | null, deep: number, down: number, tall: boolean,
 *   angle: number, distance: number, height: number, orbit: number, goal: { angle: number, distance: number, height: number },
 *   planet: Planet, pieces: number, touch: ReturnType<typeof touch>, pulled: { moving: Moving, goal: Body['goal'] } | null,
 *   painted: boolean,
 *   ready: boolean,
 * }} Body pieces: how many its system is drawn with, none for a planet; down: how far under its planet's middle its card stands, px; tall: whether that has room for a second line; angle: without what the orbit has turned; orbit: its number from the sun; pulled: he let it go on another orbit, where it stays for as long as that move is under way; painted: or being painted; ready: drawn itself, before that as its light from far
 */

/** A number of a task's own, the same each time. @param {string} id */
export const seedOf = (id) => seed(id, 7, 9973)

/** The radius of a planet: a task without pieces. */
const PLANET = 40

/** Whether it is a finished piece of the task whose inside is shown. @param {Task} task @param {string | undefined} system */
const ended = (task, system) => system !== undefined && task.step === 'done'

/**
 * @param {Scene} scene @param {HTMLElement} layer @param {Look} look @param {MediaQueryList} still @param {ReturnType<typeof pace>} pictures
 * @param {{ moves: () => ReturnType<typeof underWay>, open: (task: string, page?: 'needs') => void, light: (one: Body) => number, gone: (one: Body) => void }} space
 *   moves are the planets shown that are on their way to another orbit; light is how much a planet shines; gone hears that one leaves the space
 */
export function bodies(scene, layer, look, still, pictures, { moves, open, light, gone }) {
  /** @type {Map<string, Body>} */
  const all = new Map()
  /** The bodies as the tasks come. @type {Body[]} */
  let order = []
  /** The seats of the system that is shown, with the moves under way. @type {ReturnType<typeof seated> | undefined} */
  let spread
  /** The seats as the tasks were read, so that a planet whose move is dropped has its own again, and of the systems he came from. @type {ReturnType<typeof seated> | undefined} */
  let settled
  /** @type {Map<string | undefined, ReturnType<typeof seated>>} */
  const kept = new Map()
  /**
   * The planets of the company and of the system he left last, painted and compiled, by the system and the task: the way
   * back finds them as they were.
   * @type {Map<string | undefined, Map<string, Pick<Body, 'planet' | 'touch' | 'pieces'>>>}
   */
  const left = new Map()
  /** The names and signs made and not in the page yet. */
  const words = document.createDocumentFragment()

  /** Puts every planet on its way round the sun. @param {number} dt seconds */
  function travel(dt) {
    const glide = still.matches ? 1 : 1 - Math.exp(-dt * 2.5)
    for (const one of order) {
      one.angle += (one.goal.angle - one.angle) * glide
      one.distance += (one.goal.distance - one.distance) * glide
      const at = one.angle + pictures.turned
      one.height += (one.goal.height - one.height) * glide
      one.at.set(Math.cos(at) * one.distance, one.height, Math.sin(at) * one.distance)
    }
  }
  /** @param {Task} task @param {string | undefined} system */
  function body(task, system) {
    const seed = seedOf(task.id)
    const its = left.get(system)
    const before = its?.get(task.id)
    // Its size and its bodies tell how many pieces it has.
    const pieces = big(task) ? (task.filled?.all ?? 0) : 0
    const over = !!look.dead && ended(task, system)
    const known = before?.pieces === pieces && !!before.planet.over === over ? before : undefined
    if (known) its?.delete(task.id)
    const planet = known?.planet ?? (look.system && pieces ? look.system({ id: task.id, seed, pieces }) : over && look.dead ? look.dead({ id: task.id, radius: PLANET }) : look.planet({ id: task.id, seed, radius: PLANET }))
    // Not seen before it has its place.
    const title = el('button', 'space-title space-unseen')
    title.type = 'button'
    title.append(el('span', ''), el('small', ''))
    title.dataset.task = task.id
    title.addEventListener('click', ({ target }) => open(task.id, target instanceof Element && target.closest('em') ? 'needs' : undefined))
    const sign = mark()
    words.append(title, sign)
    planet.group.visible = false
    if (known) scene.add(planet.group)
    /** @type {Body} */
    const one = {
      id: task.id, task, asks: 0, share: 0, awake: false, title, mark: sign, mail: null, deep: 0, down: 0, tall: false, angle: 0, distance: 0, height: 0, orbit: 0,
      goal: { angle: 0, distance: 0, height: 0 }, planet, pieces, touch: known?.touch ?? touch({ radius: planet.radius, seed: seed % 97 }), pulled: null,
      at: new Vector3(), seenAt: new Vector3(), radius: planet.radius, reach: Math.max(1.24, planet.reach), px: 0, x: 0, y: 0, seen: false, painted: !!known || over, ready: !!known || over,
    }
    return one
  }

  /** Keeps the planets that stand for the way back into the system `from`, and lets go of what no way back is left to. @param {string | undefined} from @param {string | undefined} to */
  function leave(from, to) {
    const stand = [...all.values()].filter(({ ready }) => ready)
    left.set(from, new Map([...(left.get(from) ?? []), ...stand.map(({ id, planet, touch, pieces }) => /** @type {const} */ ([id, { planet, touch, pieces }]))]))
    for (const one of [...all.values()]) drop(one, one.ready)
    for (const one of left.keys()) if (one !== undefined && one !== from && one !== to) forget(one)
  }

  /** Closes what was kept of a system. @param {string | undefined} one */
  function forget(one) {
    for (const { planet } of left.get(one)?.values() ?? []) planet.close()
    left.delete(one)
  }

  /** @param {Body} one @param {boolean} [stays] whether its planet is kept for the way back */
  function drop(one, stays = false) {
    gone(one)
    one.title.remove()
    one.mark.remove()
    one.mail?.remove()
    scene.remove(one.planet.group)
    if (!stays) one.planet.close()
    all.delete(one.id)
  }

  /** Lays the tasks as they came on their orbits, and answers the seats. @param {Parts} parts */
  function lay({ tasks, waits, mail, system }) {
    const read = tasks?.tasks ?? []
    const under = moves()
    const shown = under.after(read)
    // Inside a big task the pieces have no number, and the company's stay: its star among them.
    if (!system) numbered(shown)
    assign(shown.map(({ id }) => id))
    const shownById = new Map(shown.map((task) => [task.id, task]))
    for (const one of [...all.values()]) {
      const task = shownById.get(one.id)
      // With its second piece a planet becomes a system, with its end a dead world.
      if (!task || big(task) !== big(one.task) || (!!look.dead && ended(task, system) !== !!one.planet.over)) drop(one)
    }
    const fresh = new Set(shown.filter(({ id }) => !all.has(id)))
    for (const task of fresh) all.set(task.id, body(task, system))
    // So many names take long to be laid out: they come a picture after the planets have their places.
    if (fresh.size > LARGE) requestAnimationFrame(() => layer.append(words))
    else layer.append(words)
    const radius = (/** @type {string} */ id) => all.get(id)?.radius ?? 0
    const own = seated(read, radius, settled)
    const now = shown === read ? own : seated(shown, radius, settled)
    order = shown.flatMap((task) => {
      const at = now.at.get(task.id)
      const one = all.get(task.id)
      if (!at || !one) return []
      const orbit = ORBITS.findIndex((name) => name === task.orbit)
      one.orbit = orbit < 0 ? ORBITS.length : orbit
      if (one.pulled?.moving !== under.of(one.id)) one.pulled = null
      one.goal = one.pulled?.goal ?? { ...at, angle: one.angle + turnTo(one.angle, at.angle) }
      if (fresh.has(task)) Object.assign(one, at, { goal: at })
      one.task = task
      one.asks = asksOf(waits, task.id)
      one.share = task.filled ? task.filled.done / task.filled.all : 0
      one.awake = awake(task, one.asks)
      one.planet.part(one.share)
      one.planet.wake(light(one))
      // The same words written again would have all names laid out anew.
      const [name] = one.title.children
      const says = called(task)
      if (name.textContent !== says) name.textContent = says
      one.title.classList.toggle('space-done', task.step === 'done')
      one.mail?.remove()
      // Where something waits on him, the red sign says enough.
      const unread = one.asks ? 0 : (mail?.tasks.find((of) => of.task === task.id)?.unread ?? 0)
      one.mail = unread ? letter(unread) : null
      if (one.mail) layer.append(one.mail)
      one.title.ariaLabel = spoken(task, one.asks)
      marked(one)
      return [one]
    })
    spread = shown.length ? now : undefined
    settled = shown.length ? own : undefined
    return now
  }

  return {
    all,
    lay,
    travel,
    forget,
    /** Another system is shown from now on. @param {string | undefined} from @param {string | undefined} to */
    change(from, to) {
      if (settled) kept.set(from, settled)
      leave(from, to)
      settled = kept.get(to)
    },
    get order() {
      return order
    },
    get spread() {
      return spread
    },
    close() {
      for (const one of [...all.values()]) drop(one)
      for (const one of [...left.keys()]) forget(one)
    },
  }
}
