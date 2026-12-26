import type { Page } from '@playwright/test'
import { type Company, expect, test } from './open.js'

const stop = (page: Page) => page.getByRole('button', { name: 'Stop all work' })
const said = (company: Company) => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))

/** Whether the hold runs at this moment. */
const held = (page: Page) => stop(page).evaluate((it) => it.classList.contains('held'))

/** A daemon that writes down each word, with a clock that stands until the test moves it. */
async function open(company: Company, page: Page) {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'Stop all work.', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'Stop all work.', undoable: false } }
  }
  await page.clock.install()
  await company.open()
  await company.unfold()
  await expect(stop(page)).toBeVisible()
}

// Breaks: act on the press itself, or let the end of the press leave the clock running.
test('all work stops after a hold of one second, and a short press says so', async ({ company, page }, info) => {
  await open(company, page)
  await stop(page).hover()
  await page.mouse.down()
  await page.clock.runFor(900)
  await page.mouse.up()
  await expect(page.getByText('Hold for one second', { exact: true })).toBeVisible()
  await page.clock.runFor(2000)
  expect(company.sent).toEqual([])
  await page.screenshot({ path: info.outputPath('short.png') })
  await page.mouse.down()
  await page.clock.runFor(1100)
  await expect(page.locator('dialog.say .goes')).toBeVisible()
  await page.mouse.up()
  expect(said(company)).toEqual([{ says: 'stop' }])
})

// Breaks: leave out `pointerleave`, or `keyup`; count from a key that repeats.
test('a pointer that slides off and a key that is let go stop nothing, a key held does', async ({ company, page }) => {
  await open(company, page)
  await stop(page).hover()
  await page.mouse.down()
  expect(await held(page)).toBe(true)
  await page.mouse.move(5, page.viewportSize()!.height - 5)
  expect(await held(page)).toBe(false)
  await page.clock.runFor(2000)
  await page.mouse.up()
  await stop(page).focus()
  await page.keyboard.down('Enter')
  await page.clock.runFor(500)
  await page.keyboard.up('Enter')
  expect(await held(page)).toBe(false)
  await page.clock.runFor(2000)
  expect(company.sent).toEqual([])
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.clock.runFor(1100)
  await expect(page.locator('dialog.say .goes')).toBeVisible()
  await page.keyboard.up('Enter')
  expect(said(company)).toEqual([{ says: 'stop' }])
})

// Break: take a script's press for one of the owner's.
test('a press that a script makes stops nothing', async ({ company, page }) => {
  await open(company, page)
  for (const [name, init] of [['pointerdown', { button: 0, pointerId: 1 }], ['keydown', { key: 'Enter' }], ['click', {}]] as const) {
    await stop(page).dispatchEvent(name, init)
    expect(await held(page)).toBe(false)
  }
  await page.clock.runFor(2000)
  expect(company.sent).toEqual([])
})

// Breaks: read the disk only when its view opens; or ask for it before the sign-in.
test("the disk's icon shows the room left, and once more after a minute", async ({ company, page }) => {
  company.answers['disk.look']!.free = 52.4e9
  // The disk stands under "More" until the owner chooses it for the menu.
  await page.addInitScript(() => localStorage.setItem('menu', '["shape","disk"]'))
  await page.clock.install()
  await company.open()
  const disk = page.locator('.switch').getByRole('link', { name: 'Disk' })
  await expect(disk).toHaveAccessibleName('Disk, 52 GB free')
  await expect(disk.locator('b')).toHaveText('52 GB')
  company.answers['disk.look']!.free = 47e9
  await page.clock.runFor(61_000)
  await expect(disk).toHaveAccessibleName('Disk, 47 GB free')
})

// Breaks: leave the look on its way when what is hidden changes; or ask no new one then.
test("the room left is asked for anew once what is hidden has changed, and the old answer doesn't come in", async ({ company, page }) => {
  company.answers['disk.look']!.free = 52.4e9
  await page.addInitScript(() => localStorage.setItem('menu', '["shape","disk"]'))
  const first = Promise.withResolvers<void>()
  company.held['disk.look'] = first.promise
  await page.clock.install()
  await company.open()
  await expect(page.getByRole('button', { name: /Garden shop/ }).first()).toBeVisible()
  delete company.held['disk.look']
  company.answers['disk.look']!.free = 47e9
  company.move('unnamed')
  const disk = page.locator('.switch').getByRole('link', { name: 'Disk' })
  await expect(disk).toHaveAccessibleName('Disk, 47 GB free')
  first.resolve()
  await page.clock.runFor(5_000)
  await expect(disk).toHaveAccessibleName('Disk, 47 GB free')
})

// Breaks: list under "More" only what is not in the menu, or leave the icon out there; or copy the room left too.
test('each view is an icon with a name for a screen reader, and "More" shows both', async ({ company, page }, info) => {
  await company.open()
  const tabs = page.locator('.switch').getByRole('link')
  for (const tab of await tabs.all()) {
    await expect(tab.locator('svg')).toBeVisible()
    await expect(tab).toHaveAccessibleName(/\w/)
  }
  await expect(page.locator('#free')).toHaveText(/GB/)
  await page.screenshot({ path: info.outputPath('bar.png') })
  if (info.project.name !== 'android') {
    await tabs.filter({ hasText: 'Merges' }).hover()
    await expect(tabs.filter({ hasText: 'Merges' }).locator('span')).toHaveCSS('opacity', '1')
    await page.screenshot({ path: info.outputPath('name.png') })
  }
  await page.locator('#more').click()
  const listed = page.locator('#views').getByRole('link')
  await expect(listed).toHaveCount(14)
  await expect(page.locator('#free')).toHaveCount(1)
  for (const one of await listed.all()) {
    await expect(one.locator('svg')).toBeVisible()
    await expect(one.locator('span')).toBeVisible()
  }
  await page.waitForTimeout(300)
  await page.screenshot({ path: info.outputPath('more.png') })
})

test.describe('over the space', () => {
  test.use({ deep: true })

  // Breaks: leave out what puts the window under its button in main.js; or let the name of an open one's button stand.
  test('the window of the view opens under its button, and an icon has its name under a pointer', async ({ company, page }, info) => {
    test.skip(info.project.name === 'android', 'a finger points at nothing')
    await company.open()
    const eye = page.locator('#eye')
    const name = eye.locator('span')
    await expect(name).toHaveCSS('opacity', '0')
    await eye.hover()
    await expect(name).toHaveCSS('opacity', '1')
    await eye.click()
    await expect(name).toHaveCSS('opacity', '0')
    const [button, sight] = [(await eye.boundingBox())!, (await page.locator('#sight').boundingBox())!]
    expect(sight.y).toBeGreaterThanOrEqual(button.y + button.height)
    expect(sight.y).toBeLessThan(button.y + button.height + 20)
    expect(sight.x).toBeLessThan(button.x)
    expect(sight.x + sight.width).toBeGreaterThan(button.x + button.width / 2)
    expect(sight.x + sight.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  })
})
