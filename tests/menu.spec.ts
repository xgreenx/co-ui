import type { Locator, Page } from '@playwright/test'
import { type Company, expect, rest, test } from './open.js'

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Views' }).getByRole('link')
const more = (page: Page) => page.getByRole('button', { name: 'More', exact: true })
const panel = (page: Page) => page.locator('#under')
const press = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true }).click()

const FIRST = ['Table', 'Tasks', 'Waits for you', 'Missed', 'Priorities', 'Merges', 'Test runs', 'Interactions', 'Disk']
const ALL = [...FIRST.slice(0, -1), 'What you asked for', 'What we know', 'What cost time', 'Roles', 'Disk']
/** A view's name alone: the disk's has the room left behind it. */
const names = (page: Page) => tabs(page).filter({ visible: true }).locator('span').evaluateAll((all) => all.map((one) => one.firstChild!.textContent))
const shows = (page: Page, wanted: string[]) => expect.poll(() => names(page)).toEqual(wanted)

// Breaks: keep no choice, or not its order; let a change wait for "Done"; run over the window's edge; or leave the room left out of the first ones.
test('the owner chooses the views in the menu and their order, and gets the first ones back', async ({ company, page }, info) => {
  await company.open()
  await shows(page, FIRST)
  if (info.project.name !== 'android') {
    const { width, height } = page.viewportSize()!
    // From the narrowest window that has the row.
    for (const narrow of [601, width]) {
      await page.setViewportSize({ width: narrow, height })
      await expect(page.locator('#room')).toHaveText(/^\d+ GB$/)
      for (const tab of await tabs(page).filter({ visible: true }).all()) await expect(tab).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(narrow)
    }
  }
  await more(page).click()
  await expect(panel(page).getByRole('listitem')).toContainText(ALL)
  await press(page, 'Change the menu')
  await expect(panel(page).getByRole('button', { name: 'Put it back' })).toHaveCount(0)
  await press(page, 'Take Priorities out')
  await press(page, 'Move Disk up')
  await expect(panel(page).getByRole('button', { name: 'Move Disk up' })).toBeFocused()
  await expect(panel(page).getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: info.outputPath('menu.png') })
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  const mine = ['Table', 'Tasks', 'Waits for you', 'Missed', 'Merges', 'Test runs', 'Disk', 'Interactions']
  await shows(page, mine)
  await expect.poll(() => page.evaluate(() => history.state?.window)).toBeUndefined()
  await page.reload()
  await shows(page, mine)
  await more(page).click()
  await press(page, 'Change the menu')
  await press(page, 'Put it back as it was')
  await shows(page, FIRST)
  await page.mouse.click(5, page.viewportSize()!.height - 5)
  await expect(panel(page)).toBeHidden()
  // Its step is on the way out, which breaks off a load that begins meanwhile.
  await expect.poll(() => page.evaluate(() => history.state?.window)).toBeUndefined()
  await page.reload()
  await shows(page, FIRST)
})

// Break: scroll to the tab of the open view before it is shown.
test('a view opened from "More" has its tab in sight', async ({ company, page }) => {
  await company.open()
  await more(page).click()
  await panel(page).getByRole('link', { name: 'Roles' }).click()
  await expect(tabs(page).filter({ hasText: 'Roles' })).toBeInViewport({ ratio: 1 })
})

// Break: follow the open tab also once the owner scrolled the row.
test('a row of tabs he scrolled stays when a tab grows', async ({ company, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await company.open('/#merges')
  const row = page.getByRole('navigation', { name: 'Views' })
  await expect(page.locator('#to-merges')).toBeInViewport({ ratio: 1 })
  await row.hover()
  await page.mouse.wheel(-2000, 0)
  await expect.poll(() => row.evaluate((one) => one.scrollLeft)).toBe(0)
  await page.locator('#to-table').evaluate((tab) => {
    tab.style.paddingLeft = '4rem'
  })
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect(await row.evaluate((one) => one.scrollLeft)).toBe(0)
})

// Break: show no tab, or no line under "More", for a view that the kept choice does not name.
test('a view that a later version brings stands under "More", and one that is gone nowhere', async ({ company, page }) => {
  await page.addInitScript(() => localStorage.setItem('menu', '["runs","gone","shape"]'))
  await company.open()
  await shows(page, ['Table', 'Test runs', 'Tasks'])
  await more(page).click()
  await expect(panel(page).getByRole('listitem')).toContainText(ALL)
})

// Breaks: open nothing for a view that is not in the menu, keep its tab once it is left, or hide the number with its view.
test('what is not in the menu opens by its link, and the number of what waits stays', async ({ company, page }) => {
  await page.addInitScript(() => localStorage.setItem('menu', '["shape","runs"]'))
  await company.open('/#disk')
  await expect(page.getByRole('region', { name: 'Disk' })).toBeVisible()
  await shows(page, ['Table', 'Tasks', 'Test runs', 'Disk'])
  await expect(page.locator('#count b').filter({ hasText: /^5$/, visible: true })).toHaveCount(1)
  await more(page).click()
  await panel(page).getByRole('link', { name: 'Waits for you' }).click()
  await expect(panel(page)).toBeHidden()
  await expect(page.getByRole('region', { name: 'Waits for you' })).toBeVisible()
  await shows(page, ['Table', 'Tasks', 'Test runs', 'Waits for you'])
})

// Breaks: add no table to a choice made before it came; add it again once taken out.
test('a choice made before the table gets it in front, once', async ({ company, page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('begun')) { sessionStorage.setItem('begun', '1'); localStorage.setItem('menu', '["runs","shape"]') } })
  await company.open()
  await shows(page, ['Table', 'Test runs', 'Tasks'])
  await more(page).click()
  await press(page, 'Change the menu')
  await press(page, 'Take Table out')
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await shows(page, ['Test runs', 'Tasks'])
  // Its step is on the way out, which breaks off a load that begins meanwhile.
  await expect.poll(() => page.evaluate(() => history.state?.window)).toBeUndefined()
  await page.reload()
  await shows(page, ['Test runs', 'Tasks'])
})

// Break: take a kept text for a choice that is none.
test('a kept text that is no choice changes nothing', async ({ company, page }) => {
  await page.addInitScript(() => localStorage.setItem('menu', '{"shape":1}'))
  await company.open()
  await shows(page, FIRST)
})

/** Long lists of what waits and of the merges. */
function long(company: Company) {
  const waits = company.answers.waits!
  const [first] = waits.items
  waits.items = Array.from({ length: 24 }, (_, i) => ({ ...structuredClone(first!), n: 11 + i, mark: `${i % 10}`.repeat(64), what: `Offer delivery in town ${11 + i}?` }))
  const merges = company.answers.merges!
  const [hold] = merges.holds
  merges.holds = Array.from({ length: 24 }, (_, i) => ({ ...structuredClone(hold!), pr: { ...hold!.pr, number: 400 + i }, reason: `Waits for town ${11 + i}.` }))
}

/** Brings `item` to the middle, and then says whether it stands there, to `by` pixels. */
async function reads(page: Page, item: Locator, by = 2) {
  await expect(item).toBeAttached()
  await rest(page)
  await item.evaluate((one) => one.scrollIntoView({ block: 'center' }))
  await rest(page)
  const top = () => item.evaluate((one) => one.getBoundingClientRect().top)
  const was = await top()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(300)
  return async () => {
    await page.waitForTimeout(800)
    expect(Math.abs((await top()) - was)).toBeLessThan(by)
  }
}

const LISTS = { waits: '#waits .waits-line', merges: '#merges li' }

// Break: leave out `scrollRestoration` of main.js, and the browser goes to the view that the address names.
for (const [view, lines] of Object.entries(LISTS))
  for (const by of ['a key', '"back"'])
    test(`the list of ${view} stays where he reads it as a window over it closes by ${by}`, async ({ company, page }) => {
      long(company)
      await company.open(`/#${view}`)
      const stands = await reads(page, page.locator(lines).filter({ hasText: 'town 28' }))
      await page.locator('#more').evaluate((more: HTMLElement) => more.click())
      const under = page.locator('#under')
      await expect(under).toBeVisible()
      await page.waitForFunction(() => history.state?.window)
      await (by === 'a key' ? page.keyboard.press('Escape') : page.goBack())
      await expect(under).toBeHidden()
      await stands()
    })

// The same break.
test('a question far down the list stays where it is as he answers it', async ({ company, page }) => {
  company.press = ({ send }) => (send === 'ask' ? { ask: { sentence: 'An answer', mark: 'c4' } } : { said: { id: 'W-0001', sentence: 'An answer', undoable: false } })
  long(company)
  await company.open('/#waits')
  const line = page.locator(LISTS.waits).filter({ hasText: 'town 28?' })
  // The line grows by what was said, and the button that he pressed keeps its place.
  const stands = await reads(page, line, 40)
  await line.locator('.quick').getByRole('button', { name: 'no' }).click()
  await expect.poll(() => company.sent.map(({ send }) => send).filter((send) => send !== 'seen')).toEqual(['ask', 'word'])
  await stands()
})

test('a step back to another view shows its top', async ({ company, page }) => {
  long(company)
  await company.open('/#merges')
  await expect(page.locator(LISTS.merges).first()).toBeVisible()
  await page.evaluate(() => { location.hash = '#waits' })
  await reads(page, page.locator(LISTS.waits).filter({ hasText: 'town 28?' }))
  await page.goBack()
  await expect(page.locator(LISTS.merges).first()).toBeVisible()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
})

test('the list stays where he reads it as a card over it closes', async ({ company, page }) => {
  long(company)
  await company.open('/#waits')
  const stands = await reads(page, page.locator(LISTS.waits).filter({ hasText: 'town 28?' }))
  await page.evaluate(() => { location.hash = '#task/T-0001' })
  const card = page.locator('#card')
  await expect(card).toBeVisible()
  await page.waitForTimeout(800)
  await page.goBack()
  await expect(card).toBeHidden()
  await stands()
})

// Break: leave out `pagehide` of main.js, or tell the browser "manual" before `pageshow`.
test('the list stays where he reads it as the page is loaded anew', async ({ company, page, browserName }) => {
  test.skip(browserName !== 'firefox', 'The others bring the place back before the list is read.')
  long(company)
  await company.open('/#waits')
  const stands = await reads(page, page.locator(LISTS.waits).filter({ hasText: 'town 28?' }))
  await page.reload()
  await expect(page.locator(LISTS.waits).last()).toBeVisible()
  await stands()
})
