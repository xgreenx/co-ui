// Paints and compiles what the space draws before it is drawn: the space without its planets once, then each new
// planet, the largest on the screen first, while the space stands and moves.

import { rested } from './look/chip.js'

/** @import { Object3D, Scene, WebGLRenderer } from 'three' */
/** @import { Look } from './look.js' */
/** @import { crowd } from './crowd.js' */
/** @import { Body } from './bodies.js' */
/** @import { view } from './view.js' */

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
  async function unfold() {
    await heaven.paint?.(renderer)
    await crew.paint?.()
    if (signal.aborted) return
    await renderer.compileAsync(scene, V.eye)
    if (signal.aborted) return
    await warm(scene)
    ready = !signal.aborted
    if (ready) performance.mark('space: sky')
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
