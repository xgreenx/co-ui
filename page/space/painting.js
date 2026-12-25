// Paints and compiles what the space draws before it is drawn: the space without its planets once, then each new
// planet, the largest on the screen first, while the space stands and moves.

import { rested } from './look/chip.js'

/** So many things that share a program are drawn the first time in one turn. */
const ALIKE = 8

/** @import { Material, Object3D, Scene, WebGLRenderer } from 'three' */
/** @import { Look } from './look.js' */
/** @import { crowd } from './crowd.js' */
/** @import { Body } from './bodies.js' */
/** @import { view } from './view.js' */

/** @typedef {Object3D & { material: Material }} Drawn */

/**
 * @param {WebGLRenderer} renderer @param {Scene} scene @param {ReturnType<typeof view>} V
 * @param {{ heaven: ReturnType<Look['sky']>, crew: ReturnType<typeof crowd>, signal: AbortSignal, ask: () => void }} space
 */
export function painting(renderer, scene, V, { heaven, crew, signal, ask }) {
  let ready = false
  /** Whether the space without its planets could not be painted: then nothing waits for it. */
  let failed = false
  /** How many planets are not drawn themselves yet. */
  let coming = 0
  /** The space without its planets, painted and compiled once. @type {Promise<void> | undefined} */
  let opening
  /** The same of the members. @type {Promise<void> | undefined} */
  let joined
  /** What has been drawn once. @type {WeakSet<Object3D>} */
  const warmed = new WeakSet()
  async function unfold() {
    await heaven.paint?.(renderer)
    if (signal.aborted) return
    await renderer.compileAsync(scene, V.eye)
    if (signal.aborted) return
    await warm(scene, shows)
    ready = !signal.aborted
    if (ready) performance.mark('space: sky')
    ask()
  }

  /** The members and all that the first picture doesn't show: painted and compiled behind it, then drawn. */
  async function people() {
    await crew.paint?.()
    if (signal.aborted) return
    await renderer.compileAsync(crew.object, V.eye, scene)
    if (signal.aborted) return
    scene.add(crew.object)
    await warm(scene, (one) => !warmed.has(one))
    if (!signal.aborted) performance.mark('space: members')
  }

  /** Lets the members in; those that can't be painted have their emblems and names all the same. */
  async function join() {
    if (ready) await people().catch((error) => {
      if (signal.aborted) return
      crew.object.removeFromParent()
      reportError(error)
    })
    crew.object.visible = true
    ask()
  }

  /** Paints and compiles each new planet before it is drawn, the largest on the screen first: the space stands and moves meanwhile. */
  /** @param {Body[]} order @param {Map<string, Body>} bodies */
  async function prepare(order, bodies) {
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
    await (opening ??= unfold().catch((error) => {
      if (signal.aborted) return
      failed = true
      reportError(error)
      ask()
    }))
    await (joined ??= join())
    while (fresh.length) {
      const one = fresh.reduce((most, one) => (one.px > most.px ? one : most))
      fresh.splice(fresh.indexOf(one), 1)
      if (!gone(one)) await one.planet.paint?.(renderer)
      if (!gone(one)) await renderer.compileAsync(one.planet.group, V.eye, scene)
      if (!gone(one)) {
        scene.add(one.planet.group)
        await warm(one.planet.group)
        one.ready = true
        if (!performance.getEntriesByName('space: planet').length) performance.mark('space: planet')
        ask()
      }
      if (!--coming) renderer.domElement.ariaBusy = 'false'
    }
  }

  /**
   * Draws each thing of `root` once in one dot, the hidden too, one new program a turn: the first draw with one keeps the
   * chip busy.
   * @param {Object3D} root @param {(one: Object3D) => boolean} [which]
   */
  async function warm(root, which = () => true) {
    /** @type {Drawn[]} */
    const parts = []
    root.traverse((one) => {
      if ('material' in one && which(one)) parts.push(/** @type {Drawn} */ (one))
    })
    while (parts.length) {
      if (signal.aborted) return
      const its = program(parts[0])
      const other = parts.findIndex((part, i) => i > 0 && (i === ALIKE || !its || program(part) !== its))
      for (const part of parts.splice(0, other < 0 ? parts.length : other)) dot(part)
      // The dots took the picture's place.
      if (ready) renderer.render(scene, V.eye)
      await rested(renderer)
    }
  }

  /** @param {Drawn} part */
  const program = (part) => /** @type {{ currentProgram?: object }} */ (renderer.properties.get(part.material)).currentProgram

  /** @param {Drawn} part */
  function dot(part) {
    warmed.add(part)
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
  }

  return {
    prepare,
    warm,
    /** Once the space without its planets is being painted, the promise of its end. */
    opened: () => opening,
    /** Whether the space without its planets is drawn. */
    ready: () => ready,
    /** Whether it is drawn, or never will be. */
    settled: () => ready || failed,
  }
}

/** Whether nothing above it hides it. @param {Object3D} one */
function shows(one) {
  /** @type {Object3D | null} */
  let above = one
  while (above?.visible) above = above.parent
  return !above
}
