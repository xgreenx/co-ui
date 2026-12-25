// The planets alone, each before a dark ground with the sun to its left.

import type { Page } from '@playwright/test'
import { kind, KINDS } from '../page/planets.js'
import { expect, test } from './open.js'

test.use({ deep: true })

/** An id whose planet is of this kind. */
const one = (wanted: string) => Array.from({ length: 999 }, (_, i) => `T-${i}`).find((id) => kind(id) === wanted)!

/**
 * How bright the picture of a planet is left and right of its middle, 0 to 255.
 */
const sides = (page: Page, id: string) =>
  page.evaluate(async (id) => {
    const files = ['/space/look/worlds.js', '/three/three.js']
    const [{ worlds }, T] = await Promise.all(files.map((file) => import(file)))
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
    renderer.setSize(120, 120)
    const planet = worlds({ id, seed: 7 })
    planet.part(1)
    planet.group.position.set(1000, 0, 0)
    const scene = new T.Scene().add(planet.group)
    const eye = new T.PerspectiveCamera(32, 1, 1, 40_000)
    eye.position.set(1000, 0, planet.radius * 5)
    eye.updateMatrixWorld()
    scene.updateMatrixWorld()
    planet.move({ time: 0, turn: new T.Quaternion(), lean: new T.Vector3(), pull: new T.Vector3(), stir: 0 })
    await planet.paint(renderer)
    renderer.render(scene, eye)
    const paper = new OffscreenCanvas(120, 120).getContext('2d')!
    paper.drawImage(renderer.domElement, 0, 0)
    const { data } = paper.getImageData(0, 0, 120, 120)
    const halves = [0, 0]
    for (let i = 0; i < 120 * 120; i++) {
      const light = Math.max(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!)
      halves[i % 120 < 60 ? 0 : 1]! += light / (60 * 120)
    }
    planet.close()
    renderer.dispose()
    return { left: halves[0]!, right: halves[1]! }
  }, id)

// Others shine by themselves, or have a shape or a ring that changes the sides. Break: light a planet from the other side.
for (const lit of ['ocean', 'violet', 'gas', 'ice']) {
  test(`the ${lit} planet is bright towards the sun and dark behind`, async ({ company, page }) => {
    await company.open()
    const { left, right } = await sides(page, one(lit))
    expect(left).toBeGreaterThan(right * 1.8)
  })
}

/** How many dots of 80 x 80 each kind lights as its task begins and once it is done, and how many its ground changes. */
const drawn = (page: Page, kinds: readonly string[]) =>
  page.evaluate(async (kinds) => {
    const files = ['/space/look/worlds.js', '/three/three.js']
    const [{ worlds }, T] = await Promise.all(files.map((file) => import(file)))
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
    renderer.setSize(80, 80)
    const eye = new T.PerspectiveCamera(32, 1, 1, 40_000)
    const paper = new OffscreenCanvas(80, 80).getContext('2d', { willReadFrequently: true })!
    const all = []
    for (const kind of kinds) {
      const planet = worlds({ id: kind, seed: 7, kind })
      planet.group.position.set(1000, 0, 0)
      const scene = new T.Scene().add(planet.group)
      eye.position.set(1000, 0, planet.radius * 5)
      eye.updateMatrixWorld()
      scene.updateMatrixWorld()
      planet.move({ time: 0, turn: new T.Quaternion(), lean: new T.Vector3(), pull: new T.Vector3(), stir: 0 })
      const picture = (share: number) => {
        planet.part(share)
        renderer.render(scene, eye)
        paper.drawImage(renderer.domElement, 0, 0)
        return paper.getImageData(0, 0, 80, 80).data
      }
      const lit = (data: Uint8ClampedArray) => data.filter((light, i) => i % 4 === 0 && Math.max(light, data[i + 1]!, data[i + 2]!) > 12).length
      const bare = picture(1)
      await planet.paint(renderer)
      const done = picture(1)
      const changed = new Set(Array.from(done, (light, i) => (Math.abs(light - bare[i]!) > 8 ? i >> 2 : -1)))
      all.push({ kind, begun: lit(picture(0)), done: lit(done), ground: changed.size - 1 })
      planet.close()
    }
    renderer.dispose()
    return all
  }, kinds)

// Break: leave the ground of a planet out.
for (let from = 0; from < KINDS.length; from += 10) {
  test(`planets are seen, whether their task is begun or done: ${from + 1} to ${from + 10}`, async ({ company, page }) => {
    await company.open()
    for (const { kind, begun, done, ground } of await drawn(page, KINDS.slice(from, from + 10))) {
      expect.soft(ground, `the ground of ${kind}`).toBeGreaterThan(170)
      expect.soft(Math.min(begun, done), `${kind}, begun and done`).toBeGreaterThan(170)
    }
  })
}

// Break: let a planet go of its ground at once, also while the ground is being painted.
test('planets of a kind share one ground and one mist, and the last one takes both along', async ({ company, page }) => {
  await company.open()
  const left = await page.evaluate(async (id) => {
    const files = ['/space/look/worlds.js', '/three/three.js']
    const [{ worlds }, { WebGLRenderer }] = await Promise.all(files.map((file) => import(file)))
    const renderer = new WebGLRenderer()
    const kept = () => renderer.info.memory.textures as number
    const [one, two, gone] = [1, 2, 3].map((seed) => worlds({ id, seed }))
    await Promise.all([one.paint(renderer), two.paint(renderer)])
    const both = kept()
    one.close()
    await new Promise((next) => setTimeout(next))
    const second = kept()
    two.close()
    await new Promise((next) => setTimeout(next))
    const none = kept()
    const painting = gone.paint(renderer)
    gone.close()
    await painting
    await new Promise((next) => setTimeout(next))
    return { both, second, none, early: kept() }
  }, one('ocean'))
  expect(left).toEqual({ both: 2, second: 2, none: 0, early: 0 })
})
