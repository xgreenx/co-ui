import type { Page } from '@playwright/test'
import { expect, test } from './open.js'

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Views' }).getByRole('link')
const more = (page: Page) => page.getByRole('button', { name: 'More', exact: true })
const panel = (page: Page) => page.locator('#under')
const press = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true }).click()

const FIRST = ['Table', 'Tasks', 'Waits for you', 'Missed', 'Priorities', 'Merges', 'Test runs', 'Interactions', 'Disk']
const ALL = [...FIRST.slice(0, -1), 'What you asked for', 'Versions', 'What we know', 'What cost time', 'Roles', 'Disk']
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
