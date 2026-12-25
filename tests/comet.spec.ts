// The comet alone, before a dark ground.

import { expect, test } from './open.js'

test.use({ deep: true })

// Breaks: let it come at the start of each turn, not at its end; or let it shine through the whole turn.
test('a comet is there only now and then, and moves with the clock alone', async ({ company, page }) => {
  await company.open()
  const lit = await page.evaluate(async () => {
    const files = ['/space/look/comet.js', '/three/three.js']
    const [{ comet }, T] = await Promise.all(files.map((file) => import(file)))
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
    renderer.setSize(200, 200)
    const time = { value: 0 }
    const { object } = comet({ time })
    const scene = new T.Scene().add(object)
    // From high above, so it is in the picture wherever it comes.
    const eye = new T.PerspectiveCamera(60, 1, 1, 40_000)
    eye.position.set(0, 9000, 1)
    eye.lookAt(0, 0, 0)
    const at = (seconds: number) => {
      time.value = seconds
      renderer.render(scene, eye)
      const paper = new OffscreenCanvas(200, 200).getContext('2d')!
      paper.drawImage(renderer.domElement, 0, 0)
      return paper.getImageData(0, 0, 200, 200).data.filter((value, i) => i % 4 === 2 && value > 8).length
    }
    return [0, 40, 63, 63, 76].map(at)
  })
  const [start, before, seen, again, after] = lit
  expect({ start, before, after }).toEqual({ start: 0, before: 0, after: 0 })
  expect(seen).toBeGreaterThan(5)
  expect(again).toBe(seen)
})
