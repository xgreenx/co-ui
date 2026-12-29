// The tasks as planets in a wide space round what waits on the owner: far away small lights, close by each with its
// inside moving. A picture is drawn only while something moves.

import { called, el } from '../dom.js'
import { underWay } from '../orbits.js'
import { Scene, Vector3, WebGLRenderer } from '../three/three.js'
import { above } from './above.js'
import { bodies, seedOf } from './bodies.js'
import { cards } from './cards.js'
import { chained } from './chain.js'
import { crowd } from './crowd.js'
import { crystals } from './crystals.js'
import { flight } from './flight.js'
import { ground } from './ground.js'
import { FULL, GONE, NEAR as WHOLE, NEARS } from './look.js'
import { chipless } from './look/chip.js'
import { plain } from './look/plain.js'
import { beat } from './marks.js'
import { SEEN } from './members.js'
import { names } from './names.js'
import { LAP, pace } from './pace.js'
import { painting } from './painting.js'
import { said } from './said.js'
import { SUN } from './seats.js'
import { signs } from './signs.js'
import { steer } from './steer.js'
import { view } from './view.js'

/** @import { Chain, Parts, Shape, Tasks } from '../answers.js' */
/** @import { Body } from './bodies.js' */
/** @import { Put } from './carry.js' */
/** @import { Thing } from './hands.js' */
/** @import { Look, Star } from './look.js' */
/** @import { Move } from './steer.js' */

/** From this radius on the screen a press opens the task; a smaller one is flown to. */
const NEAR = 120
/** How much the planet of a finished piece shines, and one that a playback doesn't tell of. */
const DONE = 0.15
const BACK = 0.4
/** Dots a point, each way: at most, and where a processor draws. */
const SHARPEST = 1.35
const COARSE = 0.5

/**
 * It throws where the browser has no 3D.
 * @param {HTMLElement} place
 * @param {(task: string, page?: 'needs') => void} open
 * @param {{ sight: HTMLElement, over: HTMLElement[], beside?: HTMLElement[], asks?: () => void, put?: Put, move?: Move, moves?: ReturnType<typeof underWay>, pieces?: ReturnType<typeof underWay>,
 *   out?: () => boolean, press?: (id: string) => boolean, letGo?: () => boolean, went?: (task?: string) => void, returned?: (still?: boolean) => void, into?: string,
 *   renewed?: () => void }} head the window of what changes the view, what lies
 *   over it at its top and its foot, and what stands in it anywhere: words keep clear of both; asks opens the first that waits on him; put puts a member on a task, move a task on another orbit; moves are those under way, pieces the same inside a task;
 *   out leads from the inside of a task back to the company, and says whether there was a way; press hears of a press on
 *   the planet itself, before its card opens, and says whether it lit a chain; letGo lets a lit chain go, and says whether one was
 *   lit; went hears that he goes closer to something, or into a task, returned that the whole is in sight again, or still
 *   not, but he is in no task; into is the task he was in before the page loaded anew; renewed hears that the pieces of
 *   a task stand anew
 * @param {(canvas: HTMLCanvasElement) => void} lost the browser took its 3D away; the canvas hears when it is back
 * @param {Look} [look]
 * @returns {Shape}
 */
export function space(place, open, { sight, over, beside = [], asks, put, move, moves = underWay(), pieces = underWay(), out, press, letGo, went, returned }, lost, look = plain) {
  const renderer = new WebGLRenderer({ powerPreference: 'low-power' })
  const off = new AbortController()
  const { signal } = off
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const V = view()
  const scene = new Scene()
  const heaven = look.sky({ radius: SUN })
  const small = look.far()
  const plainly = look.balls?.()
  const floor = ground()
  const crew = crowd(look.flock(), look.pods(), (task) => (task === null ? sun : planets.all.get(task)))
  const lines = chained()
  scene.add(heaven.behind, heaven.sun, floor.group, lines.object, small.object)
  if (plainly) scene.add(plainly.object)
  renderer.setClearColor('#05070c')

  const { sunTitle, coming, layer, none, says } = above((event) => {
    // The number leads where the one beside the space does: under a thumb to the next planet that waits, else to its card.
    const thumbs = matchMedia('(hover: none)').matches
    if (!middle && !thumbs && !asks) return
    event.preventDefault()
    if (middle) middle.press()
    else if (thumbs) by.next()
    else asks?.()
  })
  /** The task that a playback tells of: its planet alone shines. An ended one is told at the sun. @type {string | undefined} */
  let told
  /** The pieces that shine while the others step back. @type {Chain | undefined} */
  let chain
  /** @param {Body} one */
  const shines = ({ id }) => (told !== undefined ? id === told : !chain || chain.pieces.has(id))
  /** @param {Body} one */
  const light = (one) => Math.min(shines(one) ? 1 : BACK, told === undefined && one.task.step === 'done' && !crew.visited().has(one.id) ? DONE : 1)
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
  /** @type {Thing} */
  const sun = { title: sunTitle, at: new Vector3(), seenAt: new Vector3(), radius: SUN, reach: 1.8, px: 0, x: 0, y: 0, seen: false }
  /** Which system it is; none for the company's own. @type {string | undefined} */
  let system
  /** The star of the system that is shown; none for the company's own. @type {Star | undefined} */
  let star
  /** What stands in the middle in place of what waits on him. @type {Parts['sun']} */
  let middle

  let begun = false
  /** The task whose card is open. @type {string | undefined} */
  let carded
  const pictures = pace(V, still, chipless(renderer) ? COARSE : SHARPEST, { draw, resize }, signal)
  const { travels, moved, ask } = pictures
  const paint = painting(renderer, scene, V, { heaven, crew, signal, ask })

  /** What is on its way to another orbit in the system that is shown. */
  const under = () => (system === undefined ? moves : pieces)
  const planets = bodies(scene, layer, look, still, pictures, {
    moves: under,
    open,
    light,
    gone(one) {
      by.gone(one)
      trip.leaves(one)
    },
  })
  const deck = cards(V, { sky, over, sun, sunTitle, bodies: planets.all, beside, crewNames, ask, lap: LAP, near: NEAR }, () => ({ inside: system !== undefined,
    named: by.named, turned: pictures.turned, pointed: by.pointed, told, came: trip.came, chain, order: planets.order, spread: planets.spread,
    // With no planet the eye stays where it stands.
    begun: begun || !planets.order.length, drawn: paint.settled(),
    thumbs: by.thumbs, decided, coming,
  }))
  const trip = flight(V, still, planets, deck, { large: NEAR, moved, returned })
  const { fly, whole } = trip
  const by = steer(place, sky, layer, V, still, {
    sun, planets, crew, floor, deck, trip, pictures, beside, large: NEAR, inside: () => system !== undefined, middle: () => middle,
    shining: () => ({ stars: decided, belt: learned }),
  }, { open, put, move, moves: under, out, press, letGo, went }, signal)

  const decided = said(sky, layer, V, (task) => planets.all.get(task), (task) => called(/** @type {Body} */ (planets.all.get(task)).task), by.meant, moved)
  decided.show(chooser?.decisions() ?? true)
  const learned = crystals(sky, V, (q, finger) => by.meant(q, finger) || decided.has(q, finger), () => { location.hash = '#notes' }, moved)
  learned.show(chooser?.crystals?.() ?? true)
  scene.add(decided.object, learned.object)
  /** The mark of the store with which the decisions were asked last. @type {string | undefined} */
  let askedWith
  /** The notes that the crystals show. @type {Parts['notes']} */
  let notes
  /** What is shown. @type {Parts | undefined} */
  let laid
  for (const all of [moves, pieces]) {
    all.follow(() => {
      if (!laid || all !== under()) return
      lay(laid)
      moved()
    }, signal)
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
    const picture = pictures.begins(now)
    const { dt } = picture
    const { calm, clock } = pictures
    if (travels()) {
      heaven.time(clock)
      star?.time(clock)
      beat(planets.order, clock)
    }
    planets.travel(travels() ? dt : 0)
    by.pulled.frame()
    const flies = V.step(now, dt)
    if (deck.settled() && !flies && !by.hand.busy()) deck.limits()
    const recolours = chooser?.step(dt, still.matches)
    let lively = flies || by.hand.busy() || !!recolours
    look2d(sun)
    const dots = renderer.getPixelRatio()
    /** The radius of its ball in dots; a system has none. @param {Body} one */
    const ball = ({ planet, px }) => (plainly && planet.size ? px * dots * planet.size / planet.radius : Infinity)
    /** Whether it is more than a plain ball. @param {Body} one */
    const rich = (one) => !one.planet.over && ball(one) >= NEARS
    for (const one of planets.order) {
      one.seenAt.copy(one.at).add(one.touch.at)
      one.deep = look2d(one)
      const drawn = one.ready && one.seen && one.px >= FULL
      one.planet.group.visible = drawn && rich(one)
      // A light too follows the hand.
      if (!drawn && !one.touch.lively()) continue
      if (one.touch.lively() || (!one.planet.over && (travels() || lively))) one.touch.step(dt * calm, one.awake)
      one.seenAt.copy(one.at).add(one.touch.at)
      if (one.touch.lively()) lively = true
      if (!drawn || !rich(one)) continue
      one.planet.group.position.copy(one.seenAt)
      one.planet.group.updateMatrixWorld()
      one.planet.move(one.touch.state)
      if (travels() && one === trip.company && one.goal.distance - one.distance > 1) lively = true
    }
    if (!lively) trip.join()
    const { company } = trip
    floor.frame(V.at, renderer.getPixelRatio(), company && { x: company.at.x, z: company.at.z, wide: company.radius * company.reach })
    const lights = planets.order.filter((one) => one.seen).map((one) => ({ at: one.seenAt, px: one.ready ? one.px : Math.min(one.px, FULL), tone: one.planet.tone, light: light(one), least: crew.visited().has(one.id) ? SEEN : undefined }))
    small.frame(lights, V.eye, V.size.h, clock)
    plainly?.frame(planets.order.filter((one) => one.ready && one.seen && one.px >= FULL && (one.planet.over || ball(one) < WHOLE))
      .map((one) => ({ at: one.seenAt, size: one.planet.size ?? one.radius, tone: one.planet.tone, light: light(one), over: one.planet.over ? seedOf(one.id) : undefined })), renderer, ask)
    const balls = [sun, ...planets.order.filter((one) => one.seen && one.px >= FULL)]
    const members = crew.frame(travels() ? dt : 0, still.matches, balls, V.eye, V.size.h, clock)
    deck.write(members.drawn)
    signed(members.drawn, V, deck.written())
    lines.frame(told === undefined ? planets.all : undefined, V.eye, V.size.h, still.matches ? undefined : clock)
    by.carried.frame()
    if (decided.frame(clock, renderer.getPixelRatio(), sun, deck.written())) lively = true
    if (learned.frame(clock)) lively = true
    if (paint.ready()) renderer.render(scene, V.eye)
    pictures.ends(picture, { lively, flies: members.flies, close: () => planets.order.some((one) => one.seen && !one.planet.over && one.px > NEAR) })
  }

  /** @param {Parts} parts */
  function lay(parts) {
    const { lines, belt, at } = planets.lay(parts)
    floor.orbits(lines)
    heaven.belt?.(belt)
    learned.belt(belt)
    V.limit.outer = Math.max(0, ...[...at.values()].map(({ distance }) => distance)) || 1
    deck.limits()
    if (planets.spread && !begun && V.size.w > 1) begin()
    // What moves while nobody sees it stands in its place at once.
    planets.travel(pictures.seen() ? 0 : Infinity)
    // The first picture waits until it is known which planets there are.
    if (parts.tasks) paint.prepare(planets.order, planets.all)
  }

  function begin() {
    begun = true
    whole(true)
    const one = planets.order.find(({ id }) => id === carded)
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
    const opening = paint.opened()
    const live = !!opening
    if (live) {
      await opening
      if (signal.aborted || star !== next) return
      await renderer.compileAsync(next.object, V.eye, scene)
      if (signal.aborted || star !== next) return
    }
    scene.add(next.object)
    heaven.sun.visible = false
    if (live) await paint.warm(next.object)
  }

  function resize() {
    const dots = pictures.dots()
    const { clientWidth: w, clientHeight: h } = sky
    if (!w || !h) return
    V.resize(w, h)
    renderer.setPixelRatio(Math.min(devicePixelRatio, dots))
    renderer.setSize(w, h)
    deck.settle()
  }
  const sized = new ResizeObserver(() => {
    if (!sky.clientWidth) return pictures.hide()
    const back = pictures.show()
    resize()
    if (planets.order.length && !begun) begin()
    if (!back) return ask()
    // Before the browser paints: hidden, neither the cards nor what lies over the space had a size, so the cards stand
    // elsewhere until both are measured. This picture takes the place of the one on its way, the measure's own too.
    deck.limits()
    pictures.now()
  })
  sized.observe(sky)

  renderer.domElement.addEventListener('webglcontextlost', () => lost(renderer.domElement), { signal })

  return {
    update(parts) {
      const { tasks } = parts
      const other = system !== parts.system
      if (other) {
        planets.change(system, parts.system)
        system = parts.system
        deck.anew()
      }
      middle = parts.sun
      chain = parts.chain
      lines.set(parts.steps ?? [], chain?.steps)
      if (other) centre()
      says(parts)
      laid = parts
      lay(parts)
      // What it still holds ended while he was away, or is drawn anew.
      if (tasks) planets.forget(system)
      if (other && begun) whole()
      crew.update(parts)
      // The page tells when the store moved, not too often. Without its mark the page has put away all it read: what may
      // be shown has changed.
      if (parts.stored !== askedWith) {
        askedWith = parts.stored
        if (parts.stored) {
          decided.ask()
        } else decided.clear()
      }
      if (parts.notes !== notes) {
        notes = parts.notes
        if (notes) learned.lay(notes.notes)
        else if (notes === undefined) learned.clear()
      }
      ask()
    },
    live(life) {
      crew.live(life, travels() && pictures.looks())
      // Else the next picture comes by itself, or none is wanted.
      if (still.matches) ask()
    },
    cover(covers, held) {
      if (held) V.stop()
      V.cover(covers, held)
      deck.settle()
      moved()
    },
    comes(task) {
      coming.task = task
      coming.sign.hidden = !task
      ask()
    },
    away: () => begun && !trip.home(),
    whole,
    card(id) {
      carded = id
      const one = begun && planets.order.find((one) => one.id === id)
      if (one) fly(one)
      return !!one
    },
    tell(beat) {
      const first = told === undefined
      told = beat?.task
      sky.classList.toggle('space-telling', !!beat)
      for (const one of planets.order) {
        one.title.toggleAttribute('data-told', one.id === told)
        one.planet.wake(light(one))
      }
      const planet = planets.order.find(({ id }) => id === told)
      sunTitle.toggleAttribute('data-told', !!beat && !planet)
      // The first beat follows another view, so nobody sees the jump.
      if (beat && !trip.stands(planet ?? sun)) whole(first)
      if (beat) crew.again(beat.acts)
      ask()
    },
    close() {
      off.abort()
      sized.disconnect()
      pictures.stop()
      deck.stop()
      planets.close()
      heaven.close()
      star?.close()
      small.close()
      plainly?.close()
      decided.close()
      learned.close()
      by.carried.close()
      crew.close()
      floor.close()
      lines.close()
      renderer.dispose()
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
      place.classList.remove('space')
      place.replaceChildren()
      chooser?.close()
    },
  }
}
