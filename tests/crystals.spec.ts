// The notes that members learned, as a loose belt of small crystals behind the orbits.

import type { Page } from '@playwright/test'
import type { LiveNote } from '../page/answers.js'
import { type Company, drawNothing, expect as soon, names, test } from './open.js'

test.use({ deep: true })
test.beforeEach(() => test.slow())
const expect = soon.configure({ timeout: 30_000 })

const note = (id: number, more: Partial<LiveNote> = {}): LiveNote => ({
  id: `N-${String(id).padStart(4, '0')}`,
  text: `Note ${id}.`,
  by: 'dev-1',
  since: '2026-05-01T15:00:00+00:00',
  repositories: [],
  roles: [],
  event: null,
  question: null,
  program: null,
  learned_in: null,
  source: null,
  shown: { times: 0, members: 0, last: null },
  ...more,
})

/** Enough notes so several stand in sight on a small screen. */
const belt = Array.from({ length: 24 }, (_, i) =>
  note(i + 1, {
    shown: i % 2 === 0 ? { times: 3, members: 2, last: new Date().toISOString() } : { times: 0, members: 0, last: null },
  }),
)

/** Opens the space and waits until its words stand in their places. */
async function enter(page: Page) {
  await page.evaluate(drawNothing)
  await names(page)
  await expect(page.locator('.space-title[data-task="T-0001"]:not(.space-unseen)')).toBeVisible()
  await page.keyboard.up('v')
}

/**
 * Moves the pointer up the sky until it means a crystal, skipping `avoid` where given, and then to the middle of where it
 * does: crystals drift, and one met at its rim is gone by the press.
 */
const crystal = (page: Page, avoid?: { x: number; y: number; width: number; height: number }) =>
  page.locator('.space-sky').evaluate((sky, box) => {
    const canvas = sky.querySelector('canvas')!
    const { left, top, right, bottom } = canvas.getBoundingClientRect()
    const means = (x: number, y: number) => {
      if (box && x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) return false
      if (document.elementFromPoint(x, y) !== canvas) return false
      canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, pointerType: 'mouse' }))
      return sky.classList.contains('space-crystal')
    }
    /** The middle of what `hits` says from `from` on, both ways. */
    const middle = (from: number, hits: (at: number) => boolean) => {
      let [low, high] = [from, from]
      while (from - low < 24 && hits(low - 1)) low--
      while (high - from < 24 && hits(high + 1)) high++
      return Math.round((low + high) / 2)
    }
    for (let y = bottom - 70; y > top + 70; y -= 8) for (let x = left + 12; x < right - 60; x += 8) {
      if (!means(x, y)) continue
      const over = middle(x, (at) => means(at, y))
      const down = middle(y, (at) => means(over, at))
      const across = middle(over, (at) => means(at, down))
      if (means(across, down)) return { x: across, y: down }
    }
    return null
  }, avoid)

test.describe('with a pointer', () => {
  test.use({ viewport: { width: 900, height: 600 } })
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'a finger points at nothing')
  })

// Break: omit freshness decay, omit flare on use, or tint crystals red.
test('a recently used note glows brighter than one long unused, lights up when used again, and is never red', async ({ company, page }) => {
  const now = Date.now()
  const recent = new Date(now - 60_000).toISOString()
  const old = new Date(now - 90 * 86_400_000).toISOString()
  company.answers.notes = {
    notes: [
      note(1, { since: old, shown: { times: 4, members: 2, last: recent } }),
      note(2, { since: old, shown: { times: 1, members: 1, last: old } }),
      note(3, { since: old, shown: { times: 0, members: 0, last: null } }),
    ],
    waiting: 0,
    unread: 0,
  }
  await company.open()
  const result = await page.evaluate(async (notes) => {
    const [{ crystals, freshness }, T] = await Promise.all([
      import('/space/crystals.js' as string),
      import('/three/three.js' as string),
    ])
    const sky = document.body.appendChild(document.createElement('div'))
    const eye = new T.PerspectiveCamera(50, 1, 1, 20_000)
    eye.position.set(0, 1600, 2600)
    eye.lookAt(0, -180, 0)
    const V = { eye, size: { w: 200, h: 200 }, seen: () => ({ x: 100, y: 100, deep: 1000, unit: 1 }) }
    const one = crystals(sky, V, () => false, () => {}, () => {})
    one.belt(1200)
    one.lay(notes)
    const wait = async (check: () => boolean) => {
      for (let i = 0; i < 60 && !check(); i++) await new Promise((done) => setTimeout(done, 50))
    }
    await wait(() => one.object.geometry.instanceCount === 3)
    const states = () => Array.from({ length: 3 }, (_, i) => ({
      glow: one.object.geometry.attributes.state.getX(i),
      lit: one.object.geometry.attributes.state.getY(i),
    }))
    const before = states()
    const livelyBefore = one.frame(5)

    // Aim the camera at crystal 0 (recently used) and crystal 1 (long unused) to check real rendered pixels.
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
    renderer.setSize(200, 200)
    const scene = new T.Scene().add(one.object)
    const snap = (index: number) => {
      const p = one.object.geometry.attributes.place
      const ring = 1200
      const far = Math.max(ring + p.getY(index), 260)
      const turn = p.getX(index) + 5 * 0.008 * (ring / far) ** 1.5
      const [cx, cy, cz] = [Math.cos(turn) * far, p.getZ(index), Math.sin(turn) * far]
      eye.position.set(cx, cy + 16, cz + 48)
      eye.lookAt(cx, cy, cz)
      renderer.render(scene, eye)
      const ctx = new OffscreenCanvas(200, 200).getContext('2d')!
      ctx.drawImage(renderer.domElement, 0, 0)
      const data = ctx.getImageData(0, 0, 200, 200).data
      let litPixels = 0
      let redPixels = 0
      let sum = 0
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
        const total = r + g + b
        if (total > 24) {
          litPixels++
          sum += total
          if (r > g || r > b) redPixels++
        }
      }
      return { litPixels, redPixels, mean: litPixels ? sum / litPixels : 0 }
    }
    const freshSnap = snap(0)
    const dullSnap = snap(1)
    Object.assign(window, { __crystals: one, __states: states })
    return {
      before,
      livelyBefore,
      litPixels: freshSnap.litPixels,
      redPixels: freshSnap.redPixels + dullSnap.redPixels,
      freshMean: freshSnap.mean,
      dullMean: dullSnap.mean,
      freshRecent: freshness({ since: '2026-01-01T00:00:00Z', shown: { times: 2, members: 1, last: new Date().toISOString() } }),
      freshOld: freshness({ since: '2026-01-01T00:00:00Z', shown: { times: 2, members: 1, last: '2026-01-02T00:00:00Z' } }),
    }
  }, company.answers.notes!.notes)
  expect(result.freshRecent).toBeGreaterThan(result.freshOld * 3)
  expect(result.before[0].glow).toBeGreaterThan(result.before[1].glow * 2)
  expect(result.before[0].glow).toBeGreaterThan(result.before[2].glow * 2)
  expect(result.before[0].lit).toBeLessThan(0)
  expect(result.livelyBefore).toBe(false)
  expect(result.litPixels).toBeGreaterThan(5)
  expect(result.redPixels).toBe(0)
  expect(result.freshMean).toBeGreaterThan(result.dullMean * 1.4)

  // Now a member uses note 3: its crystal lights up and settles after the flare.
  company.answers.notes!.notes[2].shown = { times: 1, members: 1, last: new Date().toISOString() }
  const after = await page.evaluate(async (notes) => {
    const w = window as unknown as {
      __crystals: { lay(notes: LiveNote[]): void; frame(s: number): boolean; close(): void }
      __states(): { glow: number; lit: number }[]
    }
    w.__crystals.lay(notes)
    for (let i = 0; i < 60 && w.__states()[2].lit < 0; i++) await new Promise((done) => setTimeout(done, 50))
    const states = w.__states()
    const during = w.__crystals.frame(5.5)
    const settled = w.__crystals.frame(12)
    w.__crystals.close()
    return { states, during, settled }
  }, company.answers.notes!.notes)
  expect(after.states[2].lit).toBeGreaterThanOrEqual(0)
  expect(after.states[2].glow).toBeGreaterThan(result.before[2].glow * 2)
  expect(after.during).toBe(true)
  expect(after.settled).toBe(false)
})

// Break: ignore `prefers-reduced-motion` when updating time or flaring on use.
test('with movement off, crystals stand still and do not run a flare animation', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const old = new Date(Date.now() - 60 * 86_400_000).toISOString()
  company.answers.notes = {
    notes: [note(1, { since: old, shown: { times: 0, members: 0, last: null } })],
    waiting: 0,
    unread: 0,
  }
  await company.open()
  const first = await page.evaluate(async (notes) => {
    const [{ crystals }, T] = await Promise.all([
      import('/space/crystals.js' as string),
      import('/three/three.js' as string),
    ])
    const sky = document.body.appendChild(document.createElement('div'))
    const eye = new T.PerspectiveCamera(50, 1, 1, 20_000)
    eye.position.set(0, 1200, 2200)
    eye.lookAt(0, -180, 0)
    const V = { eye, size: { w: 200, h: 200 }, seen: () => ({ x: 100, y: 100, deep: 1000, unit: 1 }) }
    const one = crystals(sky, V, () => false, () => {}, () => {})
    one.belt(1200)
    one.lay(notes)
    for (let i = 0; i < 60 && one.object.geometry.instanceCount !== 1; i++) await new Promise((done) => setTimeout(done, 50))
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
    renderer.setSize(200, 200)
    const scene = new T.Scene().add(one.object)
    const p = one.object.geometry.attributes.place
    const far = Math.max(1200 + p.getY(0), 260)
    const [cx, cy, cz] = [Math.cos(p.getX(0)) * far, p.getZ(0), Math.sin(p.getX(0)) * far]
    eye.position.set(cx, cy + 16, cz + 48)
    eye.lookAt(cx, cy, cz)
    const snap = (s: number) => {
      one.frame(s)
      renderer.render(scene, eye)
      const ctx = new OffscreenCanvas(200, 200).getContext('2d')!
      ctx.drawImage(renderer.domElement, 0, 0)
      return [...ctx.getImageData(0, 0, 200, 200).data]
    }
    const a = snap(1)
    const b = snap(25)
    let litPixels = 0
    for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 24) litPixels++
    const same = a.length === b.length && a.every((v, i) => v === b[i])
    const glowBefore = one.object.geometry.attributes.state.getX(0)
    Object.assign(window, { __still: one })
    return { same, litPixels, glowBefore }
  }, company.answers.notes!.notes)
  expect(first.litPixels).toBeGreaterThan(5)
  expect(first.same).toBe(true)

  company.answers.notes!.notes[0].shown = { times: 1, members: 1, last: new Date().toISOString() }
  const after = await page.evaluate(async (notes) => {
    const one = (window as unknown as { __still: { lay(notes: LiveNote[]): void; frame(s: number): boolean; close(): void; object: { geometry: { attributes: { state: { getX(i: number): number; getY(i: number): number } } } } } }).__still
    const prev = one.object.geometry.attributes.state.getX(0)
    one.lay(notes)
    for (let i = 0; i < 60 && one.object.geometry.attributes.state.getX(0) === prev; i++) await new Promise((done) => setTimeout(done, 50))
    const glow = one.object.geometry.attributes.state.getX(0)
    const lit = one.object.geometry.attributes.state.getY(0)
    const lively = one.frame(26)
    one.close()
    return { glow, lit, lively }
  }, company.answers.notes!.notes)
  expect(after.glow).toBeGreaterThan(first.glowBefore * 2)
  expect(after.lit).toBeLessThan(0)
  expect(after.lively).toBe(false)
})

// Break: throw or block rendering when co can't read the notes.
test('the space opens cleanly when the notes have no answer', async ({ company, page }) => {
  delete company.answers.notes
  await company.open()
  await enter(page)
  expect(await crystal(page)).toBeNull()
  await expect(page.locator('#lost')).toBeHidden()
})

// Break: leave `learned.clear()` out of `space.js`.
test('crystals go away at once when what may be shown changes', async ({ company, page }) => {
  company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
  await company.open()
  await enter(page)
  await expect.poll(() => crystal(page)).not.toBeNull()
  delete company.answers.notes
  company.move('unnamed')
  await expect.poll(() => crystal(page)).toBeNull()
})

// Break: omit the press handler or show text in the space.
test('a press on a crystal opens What we know, with no text in the space', async ({ company, page }) => {
  company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
  await company.open()
  await enter(page)
  await expect.poll(() => crystal(page)).not.toBeNull()
  const at = (await crystal(page))!
  await expect(page.locator('.space-said')).toBeHidden()
  await page.mouse.click(at.x, at.y)
  await expect(page.getByRole('region', { name: 'What we know' })).toBeVisible()
})

// Break: open immediately on pointerup without waiting for a second press.
test('a double click on a crystal flies closer and leaves What we know closed, while one press still opens it', async ({ company, page }) => {
  company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
  await company.open()
  await enter(page)
  await expect.poll(() => crystal(page)).not.toBeNull()
  const at = (await crystal(page))!
  const sun = page.locator('.space-sun')
  const before = (await sun.boundingBox())!
  const notes = page.getByRole('region', { name: 'What we know' })
  await page.mouse.dblclick(at.x, at.y)
  await expect.poll(async () => {
    const now = await sun.boundingBox()
    return !now || Math.hypot(now.x - before.x, now.y - before.y) > 40
  }).toBe(true)
  await page.waitForTimeout(600)
  await expect(notes).toBeHidden()
  await expect(page.locator('.space-sky')).toBeVisible()
  await page.locator('.space-sky').press('z')
  await expect.poll(async () => {
    const now = await sun.boundingBox()
    return !!now && Math.hypot(now.x - before.x, now.y - before.y) < 10
  }).toBe(true)
  await expect.poll(() => crystal(page)).not.toBeNull()
  const one = (await crystal(page))!
  await page.mouse.click(one.x, one.y)
  await expect(notes).toBeVisible()
})

// Break: set `DOUBLE_MS` back to 300 in `crystals.js`.
test('two presses 400 ms apart on a crystal leave What we know closed', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
  await company.open()
  await enter(page)
  await expect.poll(() => crystal(page)).not.toBeNull()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const at = await crystal(page)
  expect(at).not.toBeNull()
  const notes = page.getByRole('region', { name: 'What we know' })
  await page.mouse.click(at!.x, at!.y)
  await page.clock.runFor(400)
  await page.mouse.click(at!.x, at!.y)
  await page.clock.runFor(600)
  await expect(notes).toBeHidden()
  expect(new URL(page.url()).hash).toBe('')
})

// Break: omit the open-popover check and toggle cancel in `crystals.js`.
test('a press that closes the look window does not open What we know', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
  await company.open()
  await enter(page)
  await page.locator('#eye').click()
  const sight = page.locator('#sight')
  await expect(sight).toBeVisible()
  const box = (await sight.boundingBox())!
  await page.keyboard.press('Escape')
  await expect(sight).toBeHidden()
  await expect.poll(() => crystal(page, box)).not.toBeNull()
  const at = (await crystal(page, box))!
  await page.locator('#eye').click()
  await expect(sight).toBeVisible()
  const notes = page.getByRole('region', { name: 'What we know' })
  await page.mouse.click(at.x, at.y)
  await expect(sight).toBeHidden()
  await page.waitForTimeout(600)
  await expect(notes).toBeHidden()
  await page.mouse.click(at.x, at.y)
  await expect(notes).toBeVisible()
})

// Break: leave `learned.show` out of the look switch.
test('the look has a switch for them, and it is kept', async ({ company, page }) => {
  company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
  await company.open()
  await enter(page)
  await expect.poll(() => crystal(page)).not.toBeNull()
  await page.locator('#eye').click()
  const pressed = page.getByRole('button', { name: 'Notes as crystals' })
  await expect(pressed).toHaveAttribute('aria-pressed', 'true')
  await pressed.click()
  await page.keyboard.press('Escape')
  expect(await crystal(page)).toBeNull()
  await page.reload()
  await page.locator('#eye').click()
  await expect(pressed).toHaveAttribute('aria-pressed', 'false')
})

test.describe('beside a card', () => {
  test.use({ viewport: { width: 1200, height: 700 } })

  // Break: ask for `dialog[open]` instead of `dialog:modal` in `covered` in `crystals.js`.
  test('with a task card open beside the space, a press on a crystal still opens What we know', async ({ company, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
    await page.addInitScript(drawNothing)
    await company.open('/#task/T-0001')
    const card = page.getByRole('dialog', { name: 'Garden shop' })
    await expect(card).toBeVisible()
    await expect(page.getByRole('separator', { name: 'Width of the card' })).toBeVisible()
    await names(page)
    await expect(page.locator('.space-title[data-task="T-0001"]:not(.space-unseen)')).toBeVisible()
    await page.keyboard.up('v')
    await page.locator('.space-sky').press('0')
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
    await expect.poll(() => crystal(page)).not.toBeNull()
    await expect(card).toBeVisible()
    const at = (await crystal(page))!
    await page.mouse.click(at.x, at.y)
    await expect(page.getByRole('region', { name: 'What we know' })).toBeVisible()
  })
})
})

/** Opens the space on a phone with movement off so crystals hold their places. */
async function enterPhone(page: Page, company: Company) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await company.open()
  await page.evaluate(drawNothing)
  await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible()
  await expect(page.locator('.space-thumb')).toBeVisible()
}

/** Finds a point on a crystal (within 7 px) and a point in empty sky 16–18 px from the nearest crystal. */
const crystalAndSky = (page: Page) => page.locator('.space-sky').evaluate((sky) => {
  const canvas = sky.querySelector('canvas')!
  const { left, top, right, bottom } = canvas.getBoundingClientRect()
  const probe = (x: number, y: number) => {
    if (x <= left + 8 || x >= right - 8 || y <= top + 60 || y >= bottom - 80) return null
    if (document.elementFromPoint(x, y) !== canvas) return null
    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, pointerType: 'mouse' }))
    return {
      crystal: sky.classList.contains('space-crystal'),
      other: sky.classList.contains('space-over') || sky.classList.contains('space-star'),
    }
  }
  const clear = (x: number, y: number) => {
    for (const [ox, oy] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4]]) {
      const hit = probe(x + ox, y + oy)
      if (!hit || hit.crystal || hit.other) return false
    }
    return true
  }
  const deepOn = (x: number, y: number) => {
    for (const [ox, oy] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) {
      const hit = probe(x + ox, y + oy)
      if (!hit?.crystal || hit.other) return false
    }
    return true
  }
  const reset = () => canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0, bubbles: true, pointerType: 'touch' }))
  for (let y = top + 70; y < bottom - 90; y += 8) for (let x = left + 16; x < right - 16; x += 8) {
    const start = probe(x, y)
    if (!start?.crystal || start.other) continue
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let [bx, by] = [x, y]
      for (let step = 0; step < 40; step++) {
        const next = probe(bx + dx, by + dy)
        if (!next?.crystal) break
        bx += dx
        by += dy
      }
      const edge = probe(bx + dx, by + dy)
      if (!edge || edge.other) continue
      const [ex, ey] = [bx + dx * 8, by + dy * 8]
      const [cx, cy] = [bx - dx * 5, by - dy * 5]
      if (deepOn(cx, cy) && clear(ex, ey)) {
        reset()
        return { on: { x: cx, y: cy }, sky: { x: ex, y: ey } }
      }
    }
  }
  reset()
  return null
})

test.describe('on a phone', () => {
  test.use({ deviceScaleFactor: 1 })
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, 'a mouse has its own tests')
  })

  // Break: let `FINGER` stay at 20 px (empty sky nearby opens notes) or ignore touch presses.
  test('a finger tap on a crystal opens What we know, and a tap in empty sky nearby does not', async ({ company, page }) => {
    company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
    company.answers['page.decisions'] = { decisions: [], next: null, unread: 0 }
    await enterPhone(page, company)
    await expect.poll(() => crystalAndSky(page)).not.toBeNull()
    const spot = (await crystalAndSky(page))!
    const notes = page.getByRole('region', { name: 'What we know' })
    await page.touchscreen.tap(spot.sky.x, spot.sky.y)
    await page.waitForTimeout(600)
    await expect(notes).toBeHidden()
    await expect(page.locator('.space-sky')).toBeVisible()
    await page.touchscreen.tap(spot.on.x, spot.on.y)
    await expect(notes).toBeVisible()
    await expect(page.locator('.space-said')).toBeHidden()
  })

  // Break: omit multi-touch tracking or drag distance check on touch presses.
  test('a finger drag or pinch from a crystal leaves the space open', async ({ company, page }) => {
    company.answers.notes = { notes: belt, waiting: 0, unread: 0 }
    company.answers['page.decisions'] = { decisions: [], next: null, unread: 0 }
    await enterPhone(page, company)
    await expect.poll(() => crystalAndSky(page)).not.toBeNull()
    const spot = (await crystalAndSky(page))!
    const notes = page.getByRole('region', { name: 'What we know' })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: spot.sky.x, y: spot.sky.y, id: 1 }] })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: spot.sky.x, y: spot.sky.y, id: 1 }, { x: spot.on.x, y: spot.on.y, id: 2 }],
    })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: spot.sky.x, y: spot.sky.y, id: 1 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(600)
    await expect(notes).toBeHidden()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: spot.on.x, y: spot.on.y, id: 3 }] })
    for (let i = 1; i <= 5; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: spot.on.x + i * 8, y: spot.on.y, id: 3 }] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(600)
    await expect(notes).toBeHidden()
    await expect(page.locator('.space-sky')).toBeVisible()
  })
})
