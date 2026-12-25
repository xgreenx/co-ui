// The longest frame of the space at a phone's size, timed: before a tap, on the way into a big task, inside it and back.
import { expect, test } from './open.js'

test.skip(({ browserName }) => browserName !== 'webkit', 'WebKit alone stood still')
test.use({ deep: true, viewport: { width: 734, height: 343 }, hasTouch: true, isMobile: false })

test('a walk into a big task and back, its longest frames', async ({ company, page }) => {
  test.setTimeout(180_000)
  const { tasks } = company.answers['page.tasks']!
  const few = tasks.length
  while (tasks.length < 40) tasks.push({ ...structuredClone(tasks[tasks.length % few]!), id: `T-1${tasks.length}` })
  const { rows } = company.answers['page.rows']!
  const some = rows.length
  while (rows.length < 163) rows.push({ ...structuredClone(rows[rows.length % some]!), id: `Part${rows.length + 1}`, label: `Part${rows.length + 1}`, text: `Part${rows.length + 1}` })
  await page.addInitScript(() => {
    const w = window as unknown as { gaps: number[] }
    w.gaps = []
    let last = performance.now()
    const frame = () => { const now = performance.now(); w.gaps.push(now - last); last = now; requestAnimationFrame(frame) }
    requestAnimationFrame(frame)
  })
  const t0 = Date.now()
  await company.open()
  await expect(page.locator('.space-title[data-task]').first()).toBeVisible({ timeout: 60_000 })
  const span = async (name: string, ms: number) => {
    await page.evaluate(() => void ((window as unknown as { gaps: number[] }).gaps.length = 0))
    await page.waitForTimeout(ms)
    const gaps = await page.evaluate(() => [...(window as unknown as { gaps: number[] }).gaps].sort((a, b) => a - b))
    console.log('SPAN', name, JSON.stringify({ frames: gaps.length, median: Math.round(gaps[gaps.length >> 1] ?? 0), worst: Math.round(gaps.at(-1) ?? 0) }))
  }
  const opened = await page.evaluate(() => [...(window as unknown as { gaps: number[] }).gaps].sort((a, b) => b - a).slice(0, 3).map(Math.round))
  console.log('SPAN open', JSON.stringify({ ms: Date.now() - t0, worst: opened }))
  await span('space', 5000)
  const sun = await page.locator('.space-sun').innerText()
  const at = await page.evaluate(() => {
    const free = (r: DOMRect) => r.width && r.x > 65 && r.x < innerWidth - 65 && r.y > 80 && r.y < innerHeight - 70
    const all = [...document.querySelectorAll('.space-mark.space-asks'), ...document.querySelectorAll('.space-title[data-task]')]
    const r = all.map((e) => e.getBoundingClientRect()).find(free)!
    return [r.x + r.width / 2, r.y + r.height / 2] as const
  })
  await page.touchscreen.tap(...at)
  await page.waitForFunction((s) => document.querySelector<HTMLElement>('.space-sun')?.innerText !== s, sun)
  await span('entering', 4000)
  await span('inside', 6000)
  await page.evaluate(() => history.back())
  await span('back', 3000)
})
