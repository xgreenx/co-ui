import type { Page } from '@playwright/test'
import type { SignInStart } from '../page/answers.js'
import { type Company, drawNothing, expect, rest as still, test } from './open.js'

const LONG = { title: 150, goal: 300, label: 120, says: 180, what: 200, why: 500, text: 260, recommend: 90, on_hold: 120, sentence: 120 } as Record<string, number>
const WORDS = ' for each town the shop sells to, with every holiday and the days without delivery, as crates/calendar/src/holidays/regional_rules.rs has it,'
/** Each text as long as such a text gets. */
function long(one: unknown): void {
  if (Array.isArray(one)) return one.forEach(long)
  if (!one || typeof one !== 'object') return
  for (const [key, value] of Object.entries(one)) {
    const most = LONG[key]
    if (most && typeof value === 'string' && value) (one as Record<string, unknown>)[key] = (value + WORDS.repeat(5)).slice(0, Math.max(most, value.length))
    else long(value)
  }
}

const DOOR: SignInStart = { challenge: 'AQID', providers: [{ provider: 'mail', name: 'Mail' }, { provider: 'chat', name: 'Chat' }] }

type Place = [name: string, address: string, go?: (page: Page, company: Company) => Promise<unknown>]
const button = (name: string | RegExp) => (page: Page) => page.getByRole('button', { name }).first().click()
const PLACES: Place[] = [
  ['first', ''],
  ['menu', '', (page) => page.locator('#more').click()],
  ['waits', '#waits'],
  ['waits open', '#waits', (page) => page.locator('#waits summary').first().click()],
  ['answer', '#waits/1', (page) => page.locator('#waits details[open]').getByRole('button', { name: /answer/i }).last().click()],
  ['missed', '#missed'], ['priorities', '#priorities'], ['merges', '#merges'], ['runs', '#runs'], ['wishes', '#wishes'],
  ['versions', '#versions'], ['notes', '#notes'], ['roles', '#roles'], ['disk', '#disk'], ['ring', '#ring'],
  ['card', '#task/T-0001'],
  ['card chat', '#task/T-0001', button(/^Chat/)],
  ['card status', '#task/T-0001', button('Open Status')],
  ['card needs', '#task/T-0001', button('Open Waits for you')],
  ['card decisions', '#task/T-0001', button('Open Your decisions')],
  ['card pieces', '#task/T-0001', button('Open Pieces')],
  ['card team', '#task/T-0001', button('Open Team')],
  ['card rest', '#task/rest'],
  ['new task', '', async (page, company) => { await company.unfold(); await page.getByRole('button', { name: 'New task' }).click() }],
  ['door', ''],
]

/** What is cut off, scrolls sideways or lies under something else. Runs in the page. */
const faults = () => {
  const found: string[] = []
  const shows = (one: Element) => one.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  const tell = (one: Element) => `${one.localName}${one.id && `#${one.id}`}.${String(one.getAttribute('class') ?? '').replace(/ /g, '.')} "${(one.textContent ?? '').trim().slice(0, 30)}"`
  /** Words for a reader's ears alone. */
  const hides = (one: Element | null): boolean => !!one && (getComputedStyle(one).clipPath === 'inset(50%)' || one.clientWidth === 1 || hides(one.parentElement))
  const root = document.documentElement
  if (root.scrollWidth > root.clientWidth) found.push(`the page is ${root.scrollWidth} wide in ${root.clientWidth}`)
  const top = document.querySelector('dialog[open], :popover-open') ?? document.body
  for (const one of top.querySelectorAll<HTMLElement>('*')) {
    if (!shows(one) || one.closest('svg, canvas, .space, [aria-hidden=true]') || hides(one)) continue
    const box = one.getBoundingClientRect()
    if (box.width < 2 || box.height < 2) continue
    const style = getComputedStyle(one)
    // The row of tabs scrolls by a finger; the menu names all of them.
    const scrolls = ['auto', 'scroll'].includes(style.overflowX) && !one.matches('.switch')
    if (scrolls && one.scrollWidth > one.clientWidth + 1) found.push(`scrolls sideways, ${one.scrollWidth} in ${one.clientWidth}: ${tell(one)}`)
    const text = [...one.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
    if (!text) continue
    const range = document.createRange()
    range.selectNodeContents(one)
    const words = range.getBoundingClientRect()
    if (words.right > innerWidth + 1 || words.left < -1) found.push(`past the edge, ${Math.round(words.left)} to ${Math.round(words.right)}: ${tell(one)}`)
    const letter = parseFloat(style.fontSize)
    if (words.width < 4 * letter && words.height > 5 * letter) found.push(`a column of ${(words.width / letter).toFixed(1)} letters' width: ${tell(one)}`)
    for (let up: HTMLElement | null = one; up && up !== top; up = up.parentElement) {
      const how = getComputedStyle(up)
      if (how.display === 'inline' || how.overflowX === 'visible') continue
      const edge = up.getBoundingClientRect()
      const place = `in ${tell(up).slice(0, 40)}: ${tell(one)}`
      if (words.right > edge.right + 1 && how.textOverflow !== 'ellipsis') {
        found.push(`cut at the side by ${Math.round(words.right - edge.right)} ${place}`)
        break
      }
      if (['hidden', 'clip'].includes(how.overflowY) && words.bottom > edge.bottom + 2 && how.webkitLineClamp === 'none') {
        found.push(`cut below by ${Math.round(words.bottom - edge.bottom)} ${place}`)
        break
      }
      if (['auto', 'scroll'].includes(how.overflowY)) break
    }
  }
  for (const one of top.querySelectorAll<HTMLElement>('button:enabled, select, a[href], summary, textarea')) {
    if (!shows(one) || one.closest('[inert], .space') || one.getBoundingClientRect().width < 2) continue
    /** What lies over its middle, wherever it was scrolled to. */
    const covers = (['center', 'start', 'end'] as const).map((block) => {
      one.scrollIntoView({ block, behavior: 'instant' })
      const box = one.getClientRects()[0]!
      const over = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return over && one.contains(over) ? '' : over ? tell(over) : 'nothing'
    })
    if (covers.every(Boolean)) found.push(`covered by ${covers[0]}: ${tell(one)}`)
  }
  return found
}

// Breaks: take `flex-wrap` from `.waits-line` in ask.css; `@container deck (max-width: 15rem)` out of card.css;
// `min-width: 0` of the menu out of menu.css.
for (const [width, height, letters] of [[320, 568, 100], [360, 640, 100], [390, 844, 200]] as const)
  test(`at ${width} px with letters of ${letters} % every view shows its words whole and each button is in reach`, async ({ company, page }, info) => {
    test.setTimeout(240_000)
    const { 'page.roles': _short, ...rest } = company.answers
    long(rest)
    company.door = () => DOOR
    await page.addInitScript(drawNothing)
    await page.setViewportSize({ width, height })
    if (letters !== 100) company.styled = (css) => css.replace(':root { color-scheme: light dark; }', `:root { color-scheme: light dark; font-size: ${letters}%; }`)
    for (const [name, address, go] of PLACES) {
      company.inside = name !== 'door'
      await page.goto('about:blank')
      await company.open(`/${address}`)
      await go?.(page, company)
      await still(page)
      await page.screenshot({ path: info.outputPath(`${name.replace(' ', '-')}.png`) })
      expect.soft(await page.evaluate(faults), name).toEqual([])
    }
  })

// Break: leave `seen` out of stage.js.
test('a long question has its room as the card opens, also where the browser tells of no size', async ({ company, page }) => {
  await page.addInitScript(drawNothing)
  await page.addInitScript(() => { ResizeObserver.prototype.observe = () => {} })
  await page.setViewportSize({ width: 320, height: 568 })
  long(company.answers)
  await company.open('/#task/T-0001')
  const body = page.locator('.home .needs .body')
  await expect(body.locator('.say')).toBeVisible()
  expect(await body.evaluate((one) => one.scrollHeight - one.clientHeight)).toBeLessThanOrEqual(1)
})

// Break: take the `ResizeObserver` out of views.js.
test('the open view keeps its whole name in the row when a number comes late', async ({ company, page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const free = Promise.withResolvers<void>()
  company.held['disk.look'] = free.promise
  await company.open('/#notes')
  const row = page.locator('.switch')
  const open = row.locator('[aria-current]')
  await expect(open).toContainText('What we know')
  await expect(open).toBeInViewport({ ratio: 1 })
  free.resolve()
  await expect(row).toContainText('61 GB')
  await still(page)
  const [bar, tab] = [(await row.boundingBox())!, (await open.boundingBox())!]
  expect(tab.x).toBeGreaterThanOrEqual(bar.x)
  expect(tab.x + tab.width).toBeLessThanOrEqual(bar.x + bar.width)
})
