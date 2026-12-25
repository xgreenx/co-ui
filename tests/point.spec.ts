// What the pointer means in the space: hover and press ask the same question.

import { expect, test } from './open.js'

/**
 * Two planets close to each other on the screen: a large one in front, a small one just right of it. Returns what the
 * hover lit and what the press opened, by name, at each point.
 */
async function meant(page: import('@playwright/test').Page, points: { x: number, y: number }[]) {
  return page.evaluate(async (points) => {
    const file = '/space/hands.js'
    const { hands } = await import(file)
    const sky = document.body.appendChild(document.createElement('div'))
    sky.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:300px;z-index:99'
    const thing = (name: string, x: number, y: number, px: number) => ({ name, x, y, px, seen: true, title: undefined as HTMLElement | undefined })
    const things = [thing('large', 100, 100, 30), thing('small', 130, 100, 10)]
    const seen: { lit: string[], opened: string[] } = { lit: [], opened: [] }
    const nothing = () => {}
    const carry = { under: () => undefined, busy: () => false, hover: nothing, move: nothing, take: nothing, end: async () => {}, drop: nothing, leave: nothing }
    const pull = { can: () => false, take: nothing, move: () => true, end: nothing, drop: nothing }
    const does = {
      things: () => things,
      point: (one: { name: string } | null) => { if (one) seen.lit.push(one.name) },
      press: (one: { name: string }) => seen.opened.push(one.name),
      fly: nothing, toward: nothing, home: nothing, back: nothing, moved: nothing, carry, pull,
    }
    // The large one's name lies over the small one: a press on a name opens its own task, as in space.js.
    const title = sky.appendChild(document.createElement('button'))
    title.style.cssText = 'position:absolute;left:126px;top:110px;width:40px;height:16px'
    title.addEventListener('click', () => seen.opened.push('large'))
    things[0]!.title = title
    const V = { stop: nothing }
    hands(sky, V, does, () => 100, new AbortController().signal)
    Object.assign(window, { seen })
    return points
  }, points)
}

// Breaks: let the hover take the planet in front among those within reach, as it did in space.js; or let `at` leave the
// names out, and the name over the small one lights the small one.
test('two planets close to each other: the one the hover lights is the one a press opens', async ({ company, page }) => {
  await company.open()
  // Nearer the small one's middle, though inside the large one's reach; deep inside the large one; on the large one's
  // name, which lies over the small one.
  const points = [{ x: 122, y: 100 }, { x: 104, y: 100 }, { x: 130, y: 116 }]
  await meant(page, points)
  const found = []
  for (const { x, y } of points) {
    await page.evaluate(() => Object.assign((window as unknown as { seen: { lit: string[], opened: string[] } }).seen, { lit: [], opened: [] }))
    // WebKit drops a single move now and then; a hand's pointer sends many.
    await expect(async () => {
      await page.mouse.move(x, y - 1)
      await page.mouse.move(x, y)
      expect(await page.evaluate(() => (window as unknown as { seen: { lit: string[] } }).seen.lit.length)).toBeGreaterThan(0)
    }).toPass()
    await page.mouse.down()
    await page.mouse.up()
    found.push(await page.evaluate(() => {
      const { lit, opened } = (window as unknown as { seen: { lit: string[], opened: string[] } }).seen
      return { lit: lit[0], opened: opened[0] }
    }))
  }
  expect(found).toEqual([{ lit: 'small', opened: 'small' }, { lit: 'large', opened: 'large' }, { lit: 'large', opened: 'large' }])
})
