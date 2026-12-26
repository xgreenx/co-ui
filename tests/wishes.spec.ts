import type { Page } from '@playwright/test'
import { expect, test } from './open.js'

/** Opens the wishes from "More", where they stand until the owner chooses them. */
async function wishes(page: Page) {
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.locator('#under').getByRole('link', { name: 'What you asked for' }).click()
}

test('each wish stands under its heading with how far it is', async ({ company, page }, info) => {
  await company.open()
  await wishes(page)
  const view = page.getByRole('region', { name: 'What you asked for' })
  await expect(view.getByRole('heading')).toHaveText(['7 things you asked for', 'Waits for you', 'What you do on the page', 'The shop'])
  await expect(view.getByRole('button')).toHaveText(['1 waits for you', '2 in work', '1 built', '1 live', '1 dropped'])
  await expect(view.getByRole('listitem')).toHaveText([
    'waits for you3. A second colourIts part Colour is missing from the plan of Garden shop.',
    'live1. Close a day 2 MayThe calendar shows it grey at once.Pull request 12 of site, Pull request 14 of site',
    'in work1. A calendar of the days without delivery 1 May, 10:001 of 2 pieces done. Our list still says: planned.',
    'in work2. Stops by the sea1 of 1 piece done. It is built, but not confirmed live.',
    'dropped: nobody asked for one4. A paper catalogue',
    'built: the till takes them from Monday on5. Gift cards',
    'hangs since 2 May, 21:30, and rings6. A bell at the door',
  ])
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
  await page.screenshot({ path: info.outputPath('wishes.png'), fullPage: true })
})

// Break: leave `only` out of `shown`, and a press changes nothing.
test('a press on a number shows those wishes alone, and a second one shows all', async ({ company, page }) => {
  await company.open('/#wishes')
  const wishes = page.locator('#wishes').getByRole('listitem')
  const his = page.getByRole('button', { name: '1 waits for you' })
  await his.press('Enter')
  await expect(wishes).toHaveText([/A second colour/])
  await expect(his).toHaveAttribute('aria-pressed', 'true')
  await expect(his).toBeFocused()
  // The list goes on without that state: all of it stands again.
  company.answers['page.wishes']!.wishes[3].state = 'planned'
  company.move('store')
  await expect(wishes).toHaveCount(7)
  const works = page.getByRole('button', { name: '2 in work' })
  await works.click()
  await expect(wishes).toHaveCount(2)
  await works.click()
  await expect(wishes).toHaveCount(7)
})

// Break, in WebKit: let the sheet in `style` of dom.js count while it is on its way.
test('a button pressed as a style is on its way keeps the keyboard once the style is there', async ({ company, page }) => {
  // It comes once he has pressed, with the browser still to lay out the page.
  await page.addInitScript(() => {
    new MutationObserver((_, watch) => {
      const his = [...document.querySelectorAll<HTMLElement>('#wishes .kinds button')].find((one) => one.textContent === '1 waits for you')
      if (!his || !document.querySelector('link[href$="ask.css"]')) return
      watch.disconnect()
      his.focus()
      his.click()
      Object.assign(window, { pressed: document.activeElement?.textContent })
    }).observe(document, { childList: true, subtree: true })
  })
  await company.open('/#wishes')
  // The forms' window comes once their styles are there.
  await page.waitForFunction(() => document.querySelector('dialog.say'))
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn, 100))))
  expect(await page.evaluate(() => [(window as unknown as { pressed: string }).pressed, document.activeElement?.textContent])).toEqual(['1 waits for you', '1 waits for you'])
})

// Break: take `sentence` away, and the count runs on in the words before it.
test('what a wish does ends before its count, right under its name however long its state is', async ({ company, page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const wish = company.answers['page.wishes']!.wishes[1]
  wish.what = 'The calendar shows it grey'
  wish.state = 'in work: the shop waits for the new printer, which comes from the harbour with the ferry on Monday'
  await company.open('/#wishes')
  const line = page.locator('#wishes li', { hasText: 'A calendar of the days' })
  await expect(line).toContainText('The calendar shows it grey. 1 of 2 pieces done.')
  // Both at once: a list drawn anew in between takes one of them away.
  const between = await line.evaluate((one) => one.querySelector('p')!.getBoundingClientRect().top - one.querySelector('strong')!.getBoundingClientRect().bottom)
  expect(between).toBeLessThan(8)
})

for (const width of [390, 768]) test(`the tabs stay on one row inside a window ${width} wide, with the open one in sight`, async ({ company, page }) => {
  await page.setViewportSize({ width, height: 800 })
  await company.open('/#wishes')
  const tab = page.getByRole('link', { name: 'What you asked for' })
  await expect(tab).toBeInViewport({ ratio: 1 })
  const tops = await page.locator('.switch a:visible').evaluateAll((tabs) => tabs.map((one) => one.getBoundingClientRect().top))
  expect(new Set(tops).size).toBe(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
})

test('wishes are read while their view is open, and a link keeps the focus', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  expect(company.reads()).not.toContain('page.wishes')
  await wishes(page)
  const link = page.locator('#wishes').getByRole('link').first()
  await link.focus()
  company.answers['page.waits']!.hidden = 7
  company.move('waits')
  await expect(page.locator('#count')).toContainText('11things wait for you')
  await expect(link).toBeFocused()
  company.answers['page.wishes']!.unread = 1
  company.move('store')
  await expect(page.locator('#wishes')).toContainText('1 plan can’t be read: what stands in it is shown as last written.')
})

test('an empty list and one without an answer say so', async ({ company, page }) => {
  company.answers['page.wishes'] = { wishes: [], unread: 0 }
  await company.open('/#wishes')
  await expect(page.locator('#wishes')).toHaveText('Nothing is on the list.')
  delete company.answers['page.wishes']
  await page.reload()
  await expect(page.locator('#wishes')).toHaveText('What you asked for can’t be read right now.')
})
