// The longest frame of the space at a phone's size, timed: before a tap, on the way into a big task, inside it and back.
import { expect, test } from './open.js'

test.use({ deep: true, viewport: { width: 734, height: 343 }, hasTouch: true, isMobile: false })

test('a walk into a big task and back, its longest frames', async ({ company, page, browserName }) => {
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined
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
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false }) }
  await page.touchscreen.tap(...at)
  await page.waitForFunction((s) => document.querySelector<HTMLElement>('.space-sun')?.innerText !== s, sun)
  await span('entering', 4000)
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop')
    const { result } = await cdp.send('Profiler.takePreciseCoverage')
    console.log('CALLS', JSON.stringify(result.filter(({ url }) => /space\/(seats|cards|space)\.js$/.test(url)).flatMap(({ url, functions }) => functions.filter(({ functionName }) => ['cards', 'give', 'measure', 'widen', 'space'].includes(functionName)).map(({ functionName, ranges }) => `${url.split('/').pop()} ${functionName} ${ranges[0]!.count}`))))
    const self = new Map<string, number>(), by = new Map(profile.nodes.map((n) => [n.id, n]))
    const dt = profile.timeDeltas ?? []
    profile.samples?.forEach((id, i) => { const f = by.get(id)!.callFrame; const k = `${f.functionName || '(anon)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0) / 1000) })
    console.log('SELF', JSON.stringify([...self].filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => [k, Math.round(v)])))
    console.log('SELF idle', JSON.stringify([...self].filter(([k]) => /^\((idle|program|garbage collector)\)/.test(k)).map(([k, v]) => [k, Math.round(v)])))
  }
  await span('inside', 6000)
  await page.evaluate(() => history.back())
  await span('back', 3000)
})
