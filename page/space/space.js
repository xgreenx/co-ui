// The tasks as planets in a wide space round what waits on the owner: far away small lights, close by each with its
// inside moving. A picture is drawn only while something moves.

import { called, el, style } from '../dom.js'
import { numbered, settle as assign } from '../planets.js'
import { turnTo, within } from '../map/camera.js'
import { awake, spoken, standing } from '../map/planet.js'
import { ORBITS } from '../orbits.js'
import { Scene, Vector3, WebGLRenderer } from '../three/three.js'
import { waiting } from '../waiting.js'
import { carry } from './carry.js'
import { crowd } from './crowd.js'
import { crystals } from './crystals.js'
import { ground } from './ground.js'
import { hands } from './hands.js'
import { big } from './inner.js'
import { keys } from './keys.js'
import { FULL, GONE } from './look.js'
import { chipless, rested } from './look/chip.js'
import { plain } from './look/plain.js'
import { beat, letter, letters, mark, marked, spots } from './marks.js'
import { names } from './names.js'
import { pull } from './pull.js'
import { said } from './said.js'
import { CARD, EDGE, measure, past, seated, SUN } from './seats.js'
import { signs } from './signs.js'
import { thumb } from './thumb.js'
import { titles } from './titles.js'
import { touch } from './touch.js'
import { view } from './view.js'

// The style comes with the script.
await style('space.css')

/** @import { Object3D } from 'three' */
/** @import { Orbit, Parts, Shape, Task, Tasks } from '../answers.js' */
/** @import { Put } from './carry.js' */
/** @import { Thing } from './hands.js' */
/** @import { Look, Planet, Star } from './look.js' */
/** @import { Named } from './names.js' */
/** @import { Title } from './titles.js' */

/**
 * Whether its form could open; `said` runs once the move is written down, `left` once the form closes without that.
 * @typedef {(task: Task, to: Orbit, then: { said: () => void, left: () => void }) => Promise<boolean>} Move
 */
/**
 * @typedef {Thing & {
 *   id: string, task: Task, asks: number, share: number, awake: boolean, title: HTMLButtonElement, mark: HTMLElement, mail: HTMLElement | null, deep: number, down: number, tall: boolean,
 *   angle: number, distance: number, height: number, orbit: number, goal: { angle: number, distance: number, height: number },
 *   planet: Planet, pieces: number, touch: ReturnType<typeof touch>, moves: { to: Orbit, goal: Body['goal'], said?: Tasks | null } | null,
 *   painted: boolean,
 *   ready: boolean,
 * }} Body pieces: how many its system is drawn with, none for a planet; down: how far under its planet's middle its card stands, px; tall: whether that has room for a second line; angle: without what the orbit has turned; orbit: its number from the sun; moves: he let it go on another orbit, where it stays until the tasks tell; said: those it was written down after; painted: or being painted; ready: drawn itself, before that as its light from far
 */

/** A number of a task's own, the same each time. @param {string} id */
const seedOf = (id) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7)

/** Seconds for a whole round, on every ring. */
const LAP = 600
/** From this radius on the screen a press opens the task; a smaller one is flown to. */
const NEAR = 120
/** A planet that a key leads to stands so much further off than one he flies to: its neighbours stay in sight. */
const BY_KEY = 4
/** How much the planet of a finished piece shines, and one that a playback doesn't tell of. */
const DONE = 0.15
const BACK = 0.4
/** So long the room must hold still before the whole is measured anew. */
const SETTLES_MS = 150
/** For so many seconds a card keeps its width. */
const STRETCH = 12
/** So far up or down the card of the one he points at goes, where a sign stands in its way, px. */
const ASIDE = [0, ...Array.from({ length: 10 }, (_, i) => [-4 * (i + 1), 4 * (i + 1)]).flat()]
/** From this one he travels with it: more than any planet has with the whole in sight. */
const COMPANY = 60
const STEP_OUT = 34
/** So close to the place from where the whole is seen, he is there. */
const NEARLY = 90
/** The radius of a planet: a task without pieces. */
const PLANET = 40
/** What a planet from far takes up at least, px of radius. */
const LIGHT = 5
/** A pointer this close to its middle means a planet, however small it is, px. */
const LEAST = 20
/** Dots a point, each way: at most, and where a processor draws. */
const SHARPEST = 1.35
const COARSE = 0.5
/** Pictures a second: at rest from `rest` to `close`, and `close` with a planet close by; `touched` to `most` just after a touch or while a member flies; `away` once he has been away for a while. */
const PICTURES = { rest: 12, close: 20, touched: 30, away: 5, most: 60 }
const TOUCHED_MS = 10_000
const AWAY_MS = 180_000
const GONE_MS = 1_200_000
/** Behind another window it goes on this long. */
const BEHIND_MS = 5000
const SLOW_PICTURE_MS = 20

/**
 * It throws where the browser has no 3D.
 * @param {HTMLElement} place
 * @param {(task: string, page?: 'needs') => void} open
 * @param {{ sight: HTMLElement, over: HTMLElement[], beside?: HTMLElement[], put?: Put, move?: Move, out?: () => boolean, went?: () => void }} head the window of what changes the view, what lies
 *   over it at its top and its foot, and what stands in it anywhere: words keep clear of both; put puts a member on a task, move a task on another orbit;
 *   out leads from the inside of a task back to the company, and says whether there was a way; went hears that he goes
 *   closer to something
 * @param {(canvas: HTMLCanvasElement) => void} lost the browser took its 3D away; the canvas hears when it is back
 * @param {Look} [look]
 * @returns {Shape}
 */
export function space(place, open, { sight, over, beside = [], put, move, out, went }, lost, look = plain) {
  const renderer = new WebGLRenderer({ powerPreference: 'low-power' })
  const off = new AbortController()
  const { signal } = off
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const V = view()
  const scene = new Scene()
  const heaven = look.sky({ radius: SUN })
  const small = look.far()
  const floor = ground()
  const crew = crowd(look.flock(), look.pods(), (task) => (task === null ? sun : bodies.get(task)))
  scene.add(heaven.behind, heaven.sun, floor.group, small.object, crew.object)
  renderer.setClearColor('#05070c')

  const count = el('b', '')
  const sunTitle = el('a', 'space-title space-sun space-unseen', count)
  sunTitle.href = '#waits'
  sunTitle.draggable = false
  sunTitle.addEventListener('click', (event) => {
    // Under a thumb the number leads to the next one that waits.
    if (!middle && !matchMedia('(hover: none)').matches) return
    event.preventDefault()
    if (middle) middle.press()
    else pressed.next()
  })
  const layer = el('div', 'space-titles', sunTitle)
  /** The task that a playback tells of: its planet alone shines. An ended one is told at the sun. @type {string | undefined} */
  let told
  /** @param {Body} one */
  const light = (one) => (told === undefined ? (one.task.step === 'done' ? DONE : 1) : one.id === told ? 1 : BACK)
  const none = el('p', 'none quiet')
  const sky = el('div', 'space-sky', renderer.domElement, layer)
  sky.tabIndex = -1
  place.classList.add('space')
  place.append(sky, none)
  const chooser = look.chooser?.(sight, () => whole(), () => {
    decided.show(chooser?.decisions() ?? true)
    learned.show(chooser?.crystals?.() ?? true)
    moved()
  })
  // It covers words, which are drawn again where it stood.
  sight.addEventListener('toggle', () => ask(), { signal })
  const crewNames = names(layer)
  const signed = signs(layer)
  let setTitles = titles()
  /** Whether each planet has its card, and the one that the pointer is on. */
  let named = false
  /** @type {Body | undefined} */
  let pointed
  /** From where the whole is seen, and how wide a card may be there. */
  let measured = ''
  /** What the number at the right edge covers there, px. */
  let aside = 0
  /** @type {Omit<ReturnType<typeof measure>, 'cards'> & Partial<ReturnType<typeof measure>>} */
  let seenWhole = { far: 0, slant: 0, x: 0, z: 0 }
  /** The whole as he last flew to it: new tasks measure another one, and leave the view where it is. */
  let flown = seenWhole
  /** @param {typeof flown} place */
  const at = ({ far, slant, x, z }) => Math.abs(V.at.far / far - 1) < 0.02 && Math.abs(V.at.slant - slant) < 0.02 && Math.hypot(V.at.x - x, V.at.z - z) < NEARLY
  /** The timer of a room that changes, and whether it has settled since the last measure. */
  let settling = 0
  let settled = false
  /** How far all had turned when the cards got their widths. */
  let widened = 0

  /** @type {Thing} */
  const sun = { title: sunTitle, at: new Vector3(), seenAt: new Vector3(), radius: SUN, reach: 1.8, px: 0, x: 0, y: 0, seen: false }
  /** @type {Map<string, Body>} */
  const bodies = new Map()
  /** The bodies as the tasks come. @type {Body[]} */
  let order = []
  /** The seats of the system that is shown, and of those he came from. @type {ReturnType<typeof seated> | undefined} */
  let spread
  /** @type {Map<string | undefined, ReturnType<typeof seated>>} */
  const kept = new Map()
  /**
   * The planets of the company and of the system he left last, painted and compiled, by the system and the task: the way
   * back finds them as they were.
   * @type {Map<string | undefined, Map<string, Pick<Body, 'planet' | 'touch' | 'pieces'>>>}
   */
  const left = new Map()
  /** Which system it is; none for the company's own. @type {string | undefined} */
  let system
  /** The star of the system that is shown; none for the company's own. @type {Star | undefined} */
  let star
  /** What stands in the middle in place of what waits on him. @type {Parts['sun']} */
  let middle
  let outer = 0
  let asksAll = 0

  let frame = 0
  let timer = 0
  let last = 0
  let clock = 0
  /** How far all of it has turned. */
  let turned = 0
  let calm = 1
  let touched = performance.now()
  let front = true
  let behind = 0
  let ready = false
  /** How many planets are not drawn themselves yet. */
  let coming = 0
  let begun = false
  /** The task whose card is open. @type {string | undefined} */
  let carded
  let sharp = chipless(renderer) ? COARSE : SHARPEST
  let blunt = false
  /** @type {number[]} */
  let took = []

  /** @param {Thing} thing */
  const close = ({ radius }) =>
    V.from(radius, radius === SUN ? V.size.h * 0.2 : Math.min(V.size.h * 0.29, V.wide() * 0.29, 420))
  /** @param {Thing} thing @param {number} [far] */
  function fly(thing, far = close(thing)) {
    V.fly(thing.at, { far, still: still.matches })
    moved()
  }
  const covers = (all = over) => all.filter((one) => one.offsetWidth).map(box)
  /** How far what stays over the space reaches down from its top, and up from its foot; an open menu soon goes. */
  function edges(boxes = covers(over.filter((one) => !one.closest(':popover-open')))) {
    const high = boxes.filter(({ y, bottom }) => y + bottom < V.size.h)
    const low = boxes.filter((one) => !high.includes(one))
    return { top: Math.max(0, ...high.map(({ bottom }) => bottom)), foot: Math.max(0, ...low.map(({ y }) => V.size.h - y)) }
  }
  /** The task that the keys came to: its planet has its card. @type {string | undefined} */
  let came
  function whole(quick = false) {
    fresh()
    came = undefined
    flown = seenWhole
    const { far, slant, x, z } = flown
    V.fly(null, { far, slant, x, z, still: quick || still.matches })
    moved()
  }
  /** Whether a thing stands in the last picture with room for its words. @param {Thing} thing */
  function stands({ x, y, seen }) {
    const { top, foot } = edges()
    const { left, right } = V.room
    return seen && x > left + STEP_OUT && y > top + STEP_OUT && x < V.size.w - right - STEP_OUT && y < V.size.h - foot - STEP_OUT
  }
  /** How far it stands from the middle, px. @param {Thing} one */
  const away = (one) => Math.hypot(one.x - V.middle().x, one.y - V.middle().y)
  const near = () => order.find((one) => one.px > NEAR && away(one) < one.px)

  const carried = carry(sky, V, crew, () => order, put, (one) => pulled.can(one))
  const pulled = pull(V, floor, {
    // Inside a task the rings tell how far its pieces are.
    lines: () => (move && system === undefined ? spread?.lines : undefined),
    ...carried.line,
    move(thing, to, { x, z, line }, q) {
      const one = /** @type {Body} */ (thing)
      // He stays where he is, and the planet where it is seen.
      if (company === one) {
        company = undefined
        V.follow(null)
      }
      const was = one.at.clone()
      one.angle = Math.atan2(z, x) - turned
      one.distance = Math.hypot(x, z)
      one.height = 0
      one.at.set(x, 0, z)
      one.touch.left(was.subVectors(one.at, was))
      const moves = { to, goal: { angle: one.angle, distance: line, height: 0 } }
      one.moves = moves
      one.goal = moves.goal
      const back = () => {
        if (one.moves === moves) home(one)
        moved()
      }
      const said = () => { if (one.moves === moves) one.moves = { ...moves, said: askedWith } }
      void move?.(one.task, to, { said, left: back }).then((opened) => {
        if (opened) return
        back()
        carried.line.failed(q, false)
      })
    },
  })
  /** Sends a planet back to its place. @param {Body} one */
  function home(one) {
    one.moves = null
    const at = spread?.at.get(one.id)
    if (at) one.goal = { ...at, angle: one.angle + turnTo(one.angle, at.angle) }
  }
  const hand = hands(
    sky,
    V,
    {
      things: () => [sun, ...order],
      press(thing) {
        if (thing === sun && middle) middle.press()
        else if (thing === sun && thing.px > NEAR) location.hash = '#waits'
        else if ('task' in thing) open(/** @type {Body} */ (thing).id)
        else {
          went?.()
          fly(thing)
        }
      },
      fly,
      toward({ x, y, z }) {
        went?.()
        V.fly(null, { x, y, z, far: Math.max(V.at.far / 3, 260), still: still.matches })
      },
      home: whole,
      back() {
        const one = near()
        if (one) fly(one, V.from(one.radius, STEP_OUT))
        else if (!out?.()) whole()
      },
      moved,
      carry: carried,
      pull: pulled,
    },
    close,
    signal,
  )

  /** What the keys do, and a phone's buttons. */
  const steer = {
    /** Shows a card beside each planet, or none. @param {boolean} shown */
    cards(shown) {
      if (named === shown) return
      named = shown
      if (shown) {
        fresh()
        widen()
      }
      moved()
    },
    /** Goes to where the whole system is in sight; answers whether it was so already. */
    whole() {
      fresh()
      const was = at(seenWhole)
      whole()
      return was
    },
    /** Goes to a task's planet. @param {string} task */
    go(task) {
      const one = bodies.get(task)
      if (!one) return
      came = task
      went?.()
      fly(one, close(one) * BY_KEY)
    },
    /** The tasks in which something waits on him, from the sun outwards and round it. */
    asking: () => order.filter((one) => one.asks).sort((a, b) => a.goal.distance - b.goal.distance || a.goal.angle - b.goal.angle).map(({ id }) => id),
    marked: () => came,
    open,
  }
  const pressed = keys(sky, { ...steer, out: () => void out?.() }, signal)
  const thumbs = thumb({ cards: steer.cards, whole: () => { if (steer.whole()) out?.() } })
  place.append(thumbs.element)
  // Under a thumb the number beside the space leads on as well, for the sun may be out of sight by then.
  for (const number of beside) {
    number.addEventListener('click', (event) => {
      if (!place.hidden && matchMedia('(hover: none)').matches && pressed.next()) event.stopImmediatePropagation()
    }, { capture: true, signal })
  }

  /** Whether a planet or a member is meant at a place of the screen. @param {{ x: number, y: number }} q @param {boolean} finger */
  const meant = (q, finger) => !!carried.under(q, finger) || [sun, ...order].some((one) => one.seen && Math.hypot(one.x - q.x, one.y - q.y) < Math.max(LEAST, one.px))
  const decided = said(sky, layer, V, (task) => bodies.get(task), (task) => called(/** @type {Body} */ (bodies.get(task)).task), meant, moved)
  decided.show(chooser?.decisions() ?? true)
  const learned = crystals(sky, V, (q, finger) => meant(q, finger) || decided.has(q, finger), () => { location.hash = '#notes' }, moved)
  learned.show(chooser?.crystals?.() ?? true)
  scene.add(decided.object, learned.object)
  /** The answer of the tasks with which the decisions were asked last. @type {Tasks | null | undefined} */
  let askedWith
  /** What was written over the last picture. @type {ReturnType<typeof setTitles>} */
  let written = []

  const travels = () => !still.matches && !document.hidden && (front || !!behind)

  /** He has done something. */
  function moved() {
    touched = performance.now()
    ask()
  }
  function ask() {
    clearTimeout(timer)
    timer = 0
    if (V.size.w && !document.hidden) frame ||= requestAnimationFrame(draw)
  }

  /** Puts every planet on its way round the sun. @param {number} dt seconds */
  function travel(dt) {
    const glide = still.matches ? 1 : 1 - Math.exp(-dt * 2.5)
    for (const one of order) {
      one.angle += (one.goal.angle - one.angle) * glide
      one.distance += (one.goal.distance - one.distance) * glide
      const at = one.angle + turned
      one.height += (one.goal.height - one.height) * glide
      one.at.set(Math.cos(at) * one.distance, one.height, Math.sin(at) * one.distance)
    }
  }
  /** @type {Body | undefined} */
  let company

  /** What he is close to, he travels with. */
  function join() {
    company = order.filter((one) => one.seen && one.px > COMPANY).sort((a, b) => away(a) - away(b))[0]
    V.follow(company?.at ?? null)
  }

  /** @param {Thing} thing */
  function look2d(thing) {
    const { x, y, deep, unit } = V.seen(thing.seenAt)
    thing.x = x
    thing.y = y
    thing.px = thing.radius * unit
    const round = thing.px * thing.reach + GONE
    thing.seen = deep > V.eye.near && x > -round && x < V.size.w + round && y > -round && y < V.size.h + round
    return deep
  }

  /** @param {number} now */
  function draw(now) {
    frame = 0
    const gap = now - last
    last = now
    const dt = within(gap / 1000, 0, 0.1)
    const alone = now - touched
    if (travels()) {
      const away = alone > AWAY_MS
      calm += ((away ? 0.25 : 1) - calm) * Math.min(1, dt * (away ? 0.3 : 4))
      clock += dt * calm
      turned += ((dt * calm) / LAP) * 2 * Math.PI
      heaven.time(clock)
      star?.time(clock)
      beat(order, clock)
    }
    travel(travels() ? dt : 0)
    pulled.frame()
    const flies = V.step(now, dt)
    if (settled && !flies && !hand.busy()) limits()
    const recolours = chooser?.step(dt, still.matches)
    let lively = flies || hand.busy() || !!recolours
    look2d(sun)
    for (const one of order) {
      one.seenAt.copy(one.at).add(one.touch.at)
      one.deep = look2d(one)
      const drawn = one.ready && one.seen && one.px >= FULL
      one.planet.group.visible = drawn
      // A light too follows the hand.
      if (!drawn && !one.touch.lively()) continue
      if (travels() || lively || one.touch.lively()) one.touch.step(dt * calm, one.awake)
      one.seenAt.copy(one.at).add(one.touch.at)
      if (one.touch.lively()) lively = true
      if (!drawn) continue
      one.planet.group.position.copy(one.seenAt)
      one.planet.group.updateMatrixWorld()
      one.planet.move(one.touch.state)
      if (travels() && one === company && one.goal.distance - one.distance > 1) lively = true
    }
    if (!lively) join()
    floor.frame(V.at, renderer.getPixelRatio(), company && { x: company.at.x, z: company.at.z, wide: company.radius * company.reach })
    const lights = order.filter((one) => one.seen).map((one) => ({ at: one.seenAt, px: one.ready ? one.px : Math.min(one.px, FULL), tone: one.planet.tone, light: light(one) }))
    small.frame(lights, V.eye, V.size.h, clock)
    const balls = [sun, ...order.filter((one) => one.seen && one.px >= FULL)]
    const members = crew.frame(travels() ? dt : 0, still.matches, balls, V.eye, V.size.h, clock)
    write(members.drawn)
    signed(members.drawn, V, written)
    carried.frame()
    if (decided.frame(clock, renderer.getPixelRatio(), sun, written)) lively = true
    if (learned.frame(clock)) lively = true
    if (ready) renderer.render(scene, V.eye)
    if (lively) {
      watch(gap)
      return ask()
    }
    if (blunt) resize()
    if (!travels() || alone > GONE_MS) return
    const close = order.some((one) => one.seen && one.px > NEAR)
    const quick = alone < TOUCHED_MS || members.flies
    const least = members.flies ? PICTURES.most : quick ? PICTURES.touched : close ? PICTURES.close : PICTURES.rest
    const pictures = calm > 0.4 || alone < TOUCHED_MS ? least : PICTURES.away
    timer = window.setTimeout(ask, Math.max(0, 1000 / pictures - 10))
  }

  /** Where pictures come late, the next still moment draws with fewer dots. @param {number} gap */
  function watch(gap) {
    if (gap > 1000 || took.push(gap) < 30) return
    const middle = took.sort((a, b) => a - b)[15]
    took = []
    if (middle > SLOW_PICTURE_MS && sharp > 1) {
      sharp = Math.max(1, sharp - 0.25)
      blunt = true
    }
  }

  /** The signs, and the cards where they are asked for: always at the right, and those that find no room are left out. With a
   * card come the names of those at its planet. @param {(Named & { place: string | null })[]} fliers the members in the picture */
  function write(fliers) {
    if (named && Math.abs(turned - widened) > (STRETCH / LAP) * 2 * Math.PI) widen()
    const { w, h } = V.size
    /** @param {Thing} thing */
    // Before `begin` the eye stands nowhere yet, and what it sees lies in a corner.
    const inside = ({ seen, x, y }) => begun && seen && x > 0 && x < w && y > 0 && y < h
    const focused = document.activeElement
    const byDepth = order.toSorted((a, b) => a.deep - b.deep)
    /** @param {Body} one */
    const first = (one) => one === pointed || one.id === told || one.id === came || one.title === focused
    /** @param {Body} one @returns {Title} */
    const card = (one) => {
      const whole = first(one)
      const shown = inside(one) && (named || whole)
      one.title.classList.toggle('space-all', whole)
      const [, line] = one.title.children
      const says = whole || one.tall ? standing(one.task, one.asks) : ''
      if (line.textContent !== says) line.textContent = says
      // Beside a large one there is no room left: its card stands over its edge.
      const x = one.px > NEAR ? Math.min(one.x + past(one.px), w - V.room.right - aside - CARD.most - EDGE) : one.x + past(one.px)
      const y = one.y + (named ? one.down : 0)
      const spots = (whole ? ASIDE : [0]).map((by) => ({ x, y: y + by, up: 0.5, side: 1 }))
      // Its whole words may be wider than what the window has at its right: then left of it, else under it.
      if (whole) spots.push(...ASIDE.map((by) => ({ x: one.x - past(one.px), y: y + by, up: 0.5, side: -1 })), { x: w - V.room.right - aside - EDGE, y: one.y + past(one.px), up: 0, side: -1 })
      return { element: one.title, spots: shown ? spots : [], always: shown && whole, whole, gives: whole }
    }
    const head = covers()
    const { top } = edges(head)
    // On the sun's edge at its upper left, where a planet has its sign: in its middle it would hide a small star.
    const brim = sun.px * Math.SQRT1_2
    const shown = [
      ...spots(byDepth, inside, { right: w - V.room.right, top }),
      ...letters(byDepth, inside),
      ...byDepth.filter(first).map(card),
      { element: sunTitle, spots: inside(sun) ? [{ x: sun.x - brim, y: sun.y - brim, up: 0.5, side: 0 }] : [], always: true },
      ...byDepth.filter((one) => !first(one)).toSorted((a, b) => b.asks - a.asks).map(card),
      ...crewNames(fliers.filter(({ place }) => named || (place !== null && place === pointed?.id)), V),
    ]
    const covered = [...head, ...covers([...beside, thumbs.element])]
    // No card is cut by the window's edge; the eye tells how many found no room.
    written = setTitles(shown, [...covered, { x: w, y: 0, right: Infinity, bottom: h }, { x: -Infinity, y: 0, right: 0, bottom: h }])
    if (named) thumbs.left(order.filter((one) => inside(one) && one.title.classList.contains('space-unseen')).length)
    decided.write(covered, edges(head))
  }

  /** The room that one over the space takes. @param {HTMLElement} one */
  function box(one) {
    const { x, y, right, bottom } = one.getBoundingClientRect()
    const { x: left, y: top } = sky.getBoundingClientRect()
    return { x: x - left - 6, y: y - top - 6, right: right - left + 6, bottom: bottom - top + 6 }
  }

  /** @param {Task} task */
  function body(task) {
    const seed = seedOf(task.id)
    const its = left.get(system)
    const before = its?.get(task.id)
    // Its size and its bodies tell how many pieces it has.
    const pieces = big(task) ? (task.filled?.all ?? 0) : 0
    const known = before?.pieces === pieces ? before : undefined
    if (known) its?.delete(task.id)
    const planet = known?.planet ?? (look.system && pieces ? look.system({ id: task.id, seed, pieces }) : look.planet({ id: task.id, seed, radius: PLANET }))
    // Not seen before it has its place.
    const title = el('button', 'space-title space-unseen')
    title.type = 'button'
    title.append(el('span', ''), el('small', ''))
    title.dataset.task = task.id
    title.addEventListener('click', ({ target }) => open(task.id, target instanceof Element && target.closest('em') ? 'needs' : undefined))
    const sign = mark()
    layer.append(title, sign)
    planet.group.visible = false
    if (known) scene.add(planet.group)
    /** @type {Body} */
    const one = {
      id: task.id, task, asks: 0, share: 0, awake: false, title, mark: sign, mail: null, deep: 0, down: 0, tall: false, angle: 0, distance: 0, height: 0, orbit: 0,
      goal: { angle: 0, distance: 0, height: 0 }, planet, pieces, touch: known?.touch ?? touch({ radius: planet.radius, seed: seed % 97 }), moves: null,
      at: new Vector3(), seenAt: new Vector3(), radius: planet.radius, reach: Math.max(1.24, planet.reach), px: 0, x: 0, y: 0, seen: false, painted: !!known, ready: !!known,
    }
    return one
  }

  /** Keeps the planets that stand for the way back into the system `from`, and lets go of what no way back is left to. @param {string | undefined} from @param {string | undefined} to */
  function leave(from, to) {
    const stand = [...bodies.values()].filter(({ ready }) => ready)
    left.set(from, new Map([...(left.get(from) ?? []), ...stand.map(({ id, planet, touch, pieces }) => /** @type {const} */ ([id, { planet, touch, pieces }]))]))
    for (const one of [...bodies.values()]) drop(one, one.ready)
    for (const one of left.keys()) if (one !== undefined && one !== from && one !== to) forget(one)
  }

  /** Closes what was kept of a system. @param {string | undefined} one */
  function forget(one) {
    for (const { planet } of left.get(one)?.values() ?? []) planet.close()
    left.delete(one)
  }

  /** @param {Body} one @param {boolean} [stays] whether its planet is kept for the way back */
  function drop(one, stays = false) {
    if (company === one) company = undefined
    hand.drop(one)
    V.follow(company?.at ?? null)
    one.title.remove()
    one.mark.remove()
    one.mail?.remove()
    if (pointed === one) pointed = undefined
    scene.remove(one.planet.group)
    if (!stays) one.planet.close()
    bodies.delete(one.id)
  }

  /** @param {Parts} parts */
  function lay({ tasks, waits, mail }) {
    const shown = tasks?.tasks ?? []
    const all = waiting(waits)
    // Inside a big task the pieces have no number, and the company's stay: its star among them.
    if (!system) numbered(shown)
    assign(shown.map(({ id }) => id))
    for (const one of [...bodies.values()]) {
      const task = shown.find(({ id }) => id === one.id)
      // With its second piece a planet becomes a system.
      if (!task || big(task) !== big(one.task)) drop(one)
    }
    const fresh = new Set(shown.filter(({ id }) => !bodies.has(id)))
    for (const task of fresh) bodies.set(task.id, body(task))
    const now = seated(shown, (id) => bodies.get(id)?.radius ?? 0, spread)
    order = shown.flatMap((task) => {
      const at = now.at.get(task.id)
      const one = bodies.get(task.id)
      if (!at || !one) return []
      const orbit = ORBITS.findIndex(([name]) => name === task.orbit)
      one.orbit = orbit < 0 ? ORBITS.length : orbit
      if (one.moves && (task.orbit === one.moves.to || (one.moves.said !== undefined && one.moves.said !== tasks))) one.moves = null
      one.goal = one.moves?.goal ?? { ...at, angle: one.angle + turnTo(one.angle, at.angle) }
      if (fresh.has(task)) Object.assign(one, at, { goal: at })
      one.task = task
      one.asks = all.filter((wait) => wait.task === task.id).length
      one.share = task.filled ? task.filled.done / task.filled.all : 0
      one.awake = awake(task, one.asks)
      one.planet.part(one.share)
      one.planet.wake(light(one))
      one.title.children[0].textContent = called(task)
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
    floor.orbits(now.lines)
    heaven.belt?.(now.belt)
    learned.belt(now.belt)
    outer = Math.max(0, ...[...now.at.values()].map(({ distance }) => distance))
    V.limit.outer = outer || 1
    limits()
    if (shown.length && !begun && V.size.w > 1) begin()
    travel(0)
    prepare()
  }

  /** Measures once the room has held still and no flight is on: it takes longer than a picture. */
  function settle() {
    if (!seenWhole.cards) return limits()
    clearTimeout(settling)
    settled = false
    settling = window.setTimeout(() => {
      settling = 0
      settled = true
      ask()
    }, SETTLES_MS)
  }
  /** Measures now what waits to be measured. */
  function fresh() {
    if (settling || settled) limits()
  }
  function limits() {
    clearTimeout(settling)
    settling = 0
    settled = false
    if (!spread || V.size.w < 2) return
    const { top, foot } = edges()
    const right = V.size.w - V.room.right
    const room = { w: V.wide(), h: V.size.h, top, foot, right: Math.max(0, ...covers(beside).filter((one) => one.right >= right && one.y < V.size.h * 0.7).map((one) => right - one.x)), touch: matchMedia('(hover: none)').matches }
    const from = JSON.stringify([room, ...spread.at])
    if (from === measured) return
    measured = from
    aside = room.right
    seenWhole = measure(spread, (id) => /** @type {Body} */ (bodies.get(id)), room)
    widen()
    V.limit.far = seenWhole.far * 1.3
  }

  /** Gives each card the room that it has for the next moments. */
  function widen() {
    if (!seenWhole.cards) return
    const cards = seenWhole.cards(turned, ((STRETCH + 3) / LAP) * 2 * Math.PI)
    for (const one of order) {
      const { wide, down, tall } = cards.get(one.id) ?? { wide: CARD.most, down: 0, tall: false }
      one.title.style.setProperty('--card', `${wide}px`)
      one.down = down
      one.tall = tall
    }
    widened = turned
    setTitles = titles()
  }
  function begin() {
    begun = true
    whole(true)
    const one = order.find(({ id }) => id === carded)
    if (one) fly(one)
  }

  /** Puts the star of the system that is shown into the middle, or the company's own sun, which stays until the star is compiled. */
  async function centre() {
    star?.object.removeFromParent()
    star?.close()
    heaven.sun.visible = true
    const next = system && middle ? look.star?.({ id: system, seed: seedOf(system), pieces: middle.pieces, radius: SUN }) : undefined
    star = next
    if (!next) return
    const live = !!opening
    if (live) {
      await opening
      if (signal.aborted || star !== next) return
      await renderer.compileAsync(next.object, V.eye, scene)
      if (signal.aborted || star !== next) return
    }
    scene.add(next.object)
    heaven.sun.visible = false
    if (live) await warm(next.object)
  }

  /** The space without its planets, painted and compiled once. @type {Promise<void> | undefined} */
  let opening
  async function unfold() {
    await heaven.paint?.(renderer)
    await crew.paint?.()
    if (signal.aborted) return
    await renderer.compileAsync(scene, V.eye)
    if (signal.aborted) return
    await warm(scene)
    ready = !signal.aborted
    ask()
  }

  /** Paints and compiles each new planet before it is drawn, the largest on the screen first: the space stands and moves meanwhile. */
  async function prepare() {
    const fresh = order.filter((one) => !one.painted)
    for (const one of fresh) one.painted = true
    if (!fresh.length) {
      if (ready) ask()
      return
    }
    /** @param {Body} one */
    const gone = (one) => signal.aborted || bodies.get(one.id) !== one
    coming += fresh.length
    renderer.domElement.ariaBusy = 'true'
    await (opening ??= unfold())
    while (fresh.length) {
      const one = fresh.reduce((most, one) => (one.px > most.px ? one : most))
      fresh.splice(fresh.indexOf(one), 1)
      if (!gone(one)) await one.planet.paint?.(renderer)
      if (!gone(one)) await renderer.compileAsync(one.planet.group, V.eye, scene)
      if (!gone(one)) {
        scene.add(one.planet.group)
        await warm(one.planet.group)
        one.ready = true
        ask()
      }
      if (!--coming) renderer.domElement.ariaBusy = 'false'
    }
  }

  /** Draws each thing of `root` once in one dot, the hidden too, one a turn: the first draw with a program keeps the chip busy. @param {Object3D} root */
  async function warm(root) {
    /** @type {Object3D[]} */
    const parts = []
    root.traverse((one) => {
      if ('material' in one) parts.push(one)
    })
    for (const part of parts) {
      if (signal.aborted) return
      /** @type {[Object3D, boolean][]} */
      const before = []
      scene.traverse((one) => {
        before.push([one, one.visible])
        one.visible = one === part || !('material' in one)
      })
      renderer.setScissor(0, 0, 1, 1)
      renderer.setScissorTest(true)
      renderer.render(scene, V.eye)
      renderer.setScissorTest(false)
      for (const [one, seen] of before) one.visible = seen
      // The dot took the picture's place.
      if (ready) renderer.render(scene, V.eye)
      await rested(renderer)
    }
  }

  function resize() {
    blunt = false
    const { clientWidth: w, clientHeight: h } = sky
    if (!w || !h) return
    V.resize(w, h)
    renderer.setPixelRatio(Math.min(devicePixelRatio, sharp))
    renderer.setSize(w, h)
    settle()
  }
  // Another view hides the space, which then draws nothing.
  const sized = new ResizeObserver(() => {
    if (!sky.clientWidth) {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      frame = timer = 0
      return
    }
    resize()
    if (order.length && !begun) begin()
    last = performance.now()
    ask()
  })
  sized.observe(sky)

  /** The space travels while its window is in front, and a little longer. */
  function wake() {
    const before = front
    front = document.hasFocus() && !document.hidden
    clearTimeout(behind)
    behind = 0
    if (before && !front && !document.hidden) behind = window.setTimeout(() => { behind = 0 }, BEHIND_MS)
    last = performance.now()
    ask()
  }
  addEventListener('focus', wake, { signal })
  addEventListener('blur', wake, { signal })
  document.addEventListener('visibilitychange', wake, { signal })
  still.addEventListener('change', ask, { signal })
  wake()

  layer.addEventListener(
    'focusin',
    ({ target }) => {
      if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return
      const one = target === sunTitle ? sun : order.find(({ title }) => title === target)
      if (!one) return
      if (stands(one)) return ask()
      fly(one, V.at.far)
    },
    { signal },
  )
  // Pointed at, a planet has its card, with the whole name.
  sky.addEventListener('pointermove', (event) => {
    const { x, y } = sky.getBoundingClientRect()
    const on = event.pointerType === 'mouse' && !event.buttons ? order.filter((one) => one.seen && Math.hypot(one.x + x - event.clientX, one.y + y - event.clientY) < Math.max(LEAST, one.px)) : []
    const next = on.sort((a, b) => a.deep - b.deep)[0]
    if (next === pointed) return
    pointed = next
    moved()
  }, { signal })
  renderer.domElement.addEventListener('webglcontextlost', () => lost(renderer.domElement), { signal })

  return {
    update(parts) {
      const { tasks, waits } = parts
      const other = system !== parts.system
      if (other) {
        if (spread) kept.set(system, spread)
        leave(system, parts.system)
        system = parts.system
        spread = kept.get(system)
        measured = ''
      }
      middle = parts.sun
      if (other) centre()
      asksAll = middle ? middle.asks : waiting(waits).length + (waits?.hidden ?? 0)
      count.textContent = asksAll ? `${asksAll}` : ''
      sunTitle.ariaLabel = middle ? middle.says : !waits ? 'What waits on you' : asksAll ? `${asksAll} ${asksAll === 1 ? 'waits' : 'wait'} on you` : 'Nothing waits on you'
      sunTitle.classList.toggle('space-asks', asksAll > 0)
      none.hidden = !!tasks?.tasks.length
      none.textContent = tasks ? 'No open task.' : tasks === null ? 'The tasks have no answer now.' : 'Reading the tasks…'
      lay(parts)
      // What it still holds ended while he was away, or is drawn anew.
      if (tasks) forget(system)
      if (other && begun) whole()
      crew.update(parts)
      // One mark tells of tasks and decisions, and the page reads the tasks anew when it moves, not too often. With no
      // tasks the page has put away all it read: what may be shown has changed.
      if (tasks !== askedWith) {
        askedWith = tasks
        if (tasks) {
          decided.ask()
          learned.ask()
        } else {
          decided.clear()
          learned.clear()
        }
      }
      ask()
    },
    live(life) {
      crew.live(life, travels() && performance.now() - touched < GONE_MS)
      // Else the next picture comes by itself, or none is wanted.
      if (still.matches) ask()
    },
    cover(covers, held) {
      if (held) V.stop()
      V.cover(covers, held)
      settle()
      moved()
    },
    away: () => begun && !at(flown),
    whole,
    card(id) {
      carded = id
      const one = begun && order.find((one) => one.id === id)
      if (one) fly(one)
    },
    tell(beat) {
      const first = told === undefined
      told = beat?.task
      sky.classList.toggle('space-telling', !!beat)
      for (const one of order) {
        one.title.toggleAttribute('data-told', one.id === told)
        one.planet.wake(light(one))
      }
      const planet = order.find(({ id }) => id === told)
      sunTitle.toggleAttribute('data-told', !!beat && !planet)
      // The first beat follows another view, so nobody sees the jump.
      if (beat && !stands(planet ?? sun)) whole(first)
      if (beat) crew.again(beat.acts)
      ask()
    },
    close() {
      off.abort()
      sized.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      clearTimeout(behind)
      clearTimeout(settling)
      for (const one of [...bodies.values()]) drop(one)
      for (const one of [...left.keys()]) forget(one)
      heaven.close()
      star?.close()
      small.close()
      decided.close()
      learned.close()
      carried.close()
      crew.close()
      floor.close()
      renderer.dispose()
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
      place.classList.remove('space')
      place.replaceChildren()
      chooser?.close()
    },
  }
}
