// A task of very many pieces: going into it, showing its names and a change of its plan do little work, counted and not
// timed, and each piece is drawn.

import type { CDPSession, Page } from '@playwright/test'
import { type Company, expect, names, test } from './open.js'
import { big, row } from './pieces.js'

test.use({ deep: true })
test.beforeEach(() => test.setTimeout(180_000))

const pieces = (page: Page) => page.locator('.space-title[data-task^="T-0001/"]')

/** Opens the page and goes into the task, once the whole stands. */
async function into(company: Company, page: Page, before = async () => {}) {
  await company.open()
  const title = page.locator('.space-title[data-task="T-0001"]')
  await expect(title).toBeAttached({ timeout: 60_000 })
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName('space: sky').length), { timeout: 60_000 }).toBe(1)
  await before()
  await title.dispatchEvent('click')
}

/** How often each function of seats.js ran since the last look. */
async function ran(cdp: CDPSession) {
  const { result } = await cdp.send('Profiler.takePreciseCoverage')
  const own = result.filter(({ url }) => url.endsWith('/space/seats.js')).flatMap(({ functions }) => functions)
  const count = (name: string) => own.filter(({ functionName }) => functionName === name).reduce((sum, { ranges }) => sum + ranges[0]!.count, 0)
  return { measure: count('measure'), rooms: count('rooms'), cards: count('cards'), beside: count('beside') }
}

// Breaks: in cards.js give the widths whether or not the cards are shown; in seats.js take 1e4 for `LARGE`.
for (const [over, sought] of [[20, true], [300, false]] as const) {
  test(`the way into a task of ${over + 4} pieces seeks no room for cards, and V ${sought ? 'does' : 'finds them all narrow'}`, async ({ company, page, browserName }) => {
    test.skip(browserName !== 'chromium', 'V8 alone counts')
    const rows = big(company, over)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true })
    await into(company, page, async () => void (await ran(cdp)))
    await expect(pieces(page)).toHaveCount(over + 4, { timeout: 60_000 })
    await expect(page.locator('canvas[aria-busy]').first()).toHaveAttribute('aria-busy', 'false', { timeout: 120_000 })
    const way = await ran(cdp)
    expect(way.measure).toBeGreaterThan(0)
    expect(way.rooms > 0).toBe(sought)
    expect(way).toMatchObject({ cards: 0, beside: 0 })

    rows.push(row('Piece 4', 'waiting'))
    company.move('store')
    await expect(pieces(page)).toHaveCount(over + 5, { timeout: 60_000 })
    const changed = await ran(cdp)
    expect(changed.measure).toBeGreaterThan(0)
    expect(changed).toMatchObject({ cards: 0, beside: 0 })

    await page.keyboard.down('v')
    await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).not.toHaveCount(0)
    const shown = await ran(cdp)
    expect(shown.cards).toBeGreaterThan(0)
    expect(shown.beside > 0).toBe(sought)
  })
}

// Break: in cards.js give the widths while the names are not in the page yet: each is cut to the least width.
test('with the names held on the way into a task of many pieces each has room for its first two words', async ({ company, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const rows = big(company, 300)
  for (const one of rows) one.label = `Considerable improvements of ${one.id}`
  await into(company, page, () => names(page))
  const shown = page.locator('.space-title[data-task^="T-0001/"]:not(.space-unseen)')
  await expect(shown).not.toHaveCount(0, { timeout: 60_000 })
  const cut = await shown.evaluateAll((all) => all.filter(({ firstElementChild: name }) => {
    const two = document.createRange()
    two.setStart(name!.firstChild!, 0)
    two.setEnd(name!.firstChild!, /^\S+ \S+/.exec(name!.textContent!)![0].length)
    return two.getBoundingClientRect().right > name!.getBoundingClientRect().right
  }).length)
  expect(cut).toBe(0)
})

// Breaks: in bodies.js write each name whether or not it changed; in marks.js write `hidden` each time.
test('a change of the plan writes nothing at the pieces that stay as they are', async ({ company, page }) => {
  const rows = big(company, 200)
  await into(company, page)
  await expect(pieces(page)).toHaveCount(204, { timeout: 60_000 })
  await page.evaluate(() => {
    const written = Object.assign(window, { written: [] as string[] })
    new MutationObserver((changes) => {
      for (const { target, type } of changes) {
        const one = target instanceof Element ? target.closest('.space-title[data-task], .space-mark') : undefined
        if (one) written.written.push(`${type} ${(one as HTMLElement).dataset.task ?? 'a mark'}`)
      }
    }).observe(document.querySelector('.space-titles')!, { subtree: true, childList: true, characterData: true, attributeFilter: ['hidden'] })
  })
  rows.push(row('Piece 4', 'waiting'))
  rows[3]!.label = 'Another name'
  company.move('store')
  await expect(pieces(page).filter({ hasText: 'Another name' })).toHaveCount(1, { timeout: 60_000 })
  await expect(pieces(page)).toHaveCount(205)
  const written = await page.evaluate(() => (window as unknown as { written: string[] }).written)
  expect(written.filter((one) => one !== 'childList T-0001/Piece 4')).toEqual(['childList T-0001/Old 3'])
})

// Breaks, each in turn, in room.js: leave `dispose` out, and the card draws the first 1,024 worlds alone; never double.
test('of more worlds and lights than there was room for at first, each is drawn', async ({ company, page }) => {
  await company.open()
  const seen = await page.evaluate(async () => {
    const files = ['/space/look/dead.js', '/space/look/far.js', '/three/three.js']
    const [{ balls }, { far }, T] = await Promise.all(files.map((file) => import(file)))
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
    renderer.setSize(120, 120)
    const gl = renderer.getContext()
    const drawn: number[] = []
    for (const [name, at] of [['drawElementsInstanced', 4], ['drawArrays', 2]] as const) {
      const draw = gl[name].bind(gl)
      gl[name] = (...all: number[]) => { drawn.push(all[at]!); draw(...all) }
    }
    const eye = new T.PerspectiveCamera(32, 1, 1, 40_000)
    eye.position.set(1000, 0, 200)
    eye.updateMatrixWorld()
    const paper = new OffscreenCanvas(120, 120).getContext('2d')!
    /** How bright the picture's middle is. */
    const middle = () => {
      paper.clearRect(0, 0, 120, 120)
      paper.drawImage(renderer.domElement, 0, 0)
      const { data } = paper.getImageData(50, 50, 20, 20)
      return Math.max(...data.filter((_, i) => i % 4 === 0))
    }
    /** Only the last one of `many` stands before the eye. */
    const some = (many: number) => Array.from({ length: many }, (_, i) => ({ at: { x: i === 2999 ? 1000 : -1000, y: 0, z: 0 }, size: 40, px: 1, least: 5, tone: '#ffffff', light: 1 }))
    const found = [balls(), far()].map((all) => {
      const scene = new T.Scene().add(all.object)
      const lit = [10, 3000].map((many) => {
        drawn.length = 0
        if ('instanceCount' in all.object.geometry) all.frame(some(many), renderer, () => {})
        else all.frame(some(many), eye, 120, 0)
        renderer.render(scene, eye)
        return { drawn: [...drawn], lit: middle() > 60 }
      })
      all.close()
      return lit
    })
    const error = gl.getError()
    renderer.dispose()
    return { found, error }
  })
  const each = [{ drawn: [10], lit: false }, { drawn: [3000], lit: true }]
  expect(seen).toEqual({ found: [each, each], error: 0 })
})
