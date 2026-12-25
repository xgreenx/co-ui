import type { Page } from '@playwright/test'
import { type Company, expect, test } from './open.js'

const line = (page: Page, what: string) => page.locator('#waits .waits-line').filter({ hasText: what })
const quick = (page: Page, what: string) => line(page, what).locator('.quick')
const words = (company: Company) => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))

/** Writes down each answer. */
function writes(company: Company) {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'An answer', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0001', sentence: 'An answer', undoable: false } }
  }
}

// Breaks: open the first by itself; or leave the buttons out of the line.
test('each that waits is one line with its yes and no, which unfolds at a press', async ({ company, page }, info) => {
  await company.open('/#waits')
  await expect(page.locator('#waits .waits-line')).toHaveCount(4)
  await expect(page.locator('#waits .waits-line > [open]')).toHaveCount(0)
  await expect(quick(page, 'Offer delivery').getByRole('button')).toHaveText(['yes', 'no'])
  await page.screenshot({ path: info.outputPath('lines.png') })
  await line(page, 'Offer delivery').locator('summary').click()
  await expect(line(page, 'Offer delivery')).toContainText('One in five orders asks for a Sunday.')
  await expect(quick(page, 'Offer delivery')).toBeHidden()
})

// Break: open the line at a press on its button, or leave what he said off it.
test('"no" on the line is written down, and the line says so', async ({ company, page }) => {
  writes(company)
  await company.open('/#waits')
  await quick(page, 'Offer delivery').getByRole('button', { name: 'no' }).click()
  await expect(quick(page, 'Offer delivery')).toHaveText('You answered: no')
  expect(words(company)).toMatchObject([{ says: 'answer', item: 1, text: 'no' }])
  await expect(page.locator('#waits .waits-line > [open]')).toHaveCount(0)
})

// Breaks: offer on the line an answer that ends a decision; or a button whose notes nobody has read.
test('what has to be read first is not on the line', async ({ company, page }) => {
  const [first, second] = company.answers['page.waits']!.items
  first!.details!.choices[0]!.ends = 'earlier'
  const stand = second!.stand
  if (stand?.is !== 'ready') throw new Error('it has a button')
  stand.shown.notes = ['A check has failed.']
  await company.open('/#waits')
  await expect(quick(page, 'Offer delivery').getByRole('button')).toHaveText(['no'])
  await expect(quick(page, 'Merge the calendar').locator('.press')).toHaveCount(0)
  await line(page, 'Merge the calendar').locator('summary').click()
  await expect(line(page, 'Merge the calendar')).toContainText('A check has failed.')
  await expect(line(page, 'Merge the calendar').locator('.press')).toBeVisible()
})

// Breaks: keep the button of a line whose commit changed; or leave it out also once its item was unfolded.
test('a commit that changed while the list stands open takes the button off its line until the item is unfolded', async ({ company, page }) => {
  const { items } = company.answers['page.waits']!
  const second = items[1]!
  if (second.stand?.is !== 'ready') throw new Error('it has a button')
  await company.open('/#waits')
  const press = quick(page, 'Merge the calendar').locator('.press')
  await expect(press).toBeVisible()
  second.stand = { ...structuredClone(second.stand), mark: 'a902' }
  company.move('waits')
  await expect(press).toHaveCount(0)
  await line(page, 'Merge the calendar').locator('summary').click()
  await expect(line(page, 'Merge the calendar').locator('.ask .press')).toHaveAttribute('data-mark', 'a902')
  await line(page, 'Merge the calendar').locator('summary').click()
  await expect(press).toHaveAttribute('data-mark', 'a902')
  expect(company.sent).toEqual([])
})

// Break: take a press at once after the line moved.
test('a tap on a line that has just moved away sends nothing for the one that took its place', async ({ company, page }) => {
  writes(company)
  await page.clock.install({ time: '2026-05-04T08:15:00Z' })
  const waits = company.answers['page.waits']!
  const [first] = waits.items
  waits.items = [first!, { ...structuredClone(first!), n: 7, mark: 'e7', what: 'Paint the door blue?' }]
  // Told as the page sends: what the server has heard by then says less.
  await page.addInitScript(() => {
    const sent: string[] = []
    const fetch = window.fetch
    window.fetch = (to, how) => {
      if (how?.method === 'POST') sent.push(`${how.body}`)
      return fetch(to, how)
    }
    Object.assign(window, { sent })
  })
  await company.open('/#waits')
  const no = quick(page, 'Offer delivery').getByRole('button', { name: 'no' })
  await expect(no).toBeVisible()
  const box = (await no.boundingBox())!
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  waits.items = waits.items.slice(1)
  company.move('waits')
  await expect.poll(async () => {
    await page.clock.runFor(20)
    return page.locator('#waits .waits-line').first().textContent()
  }, { intervals: [20] }).toContain('Paint the door blue?')
  const point = [box.x + box.width / 2, box.y + box.height / 2] as const
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent, point)).toBe('no')
  await page.mouse.click(...point)
  await page.clock.runFor(200)
  expect(await page.evaluate(() => (window as unknown as { sent: string[] }).sent)).toEqual([])
  await page.clock.runFor(600)
  await page.mouse.click(...point)
  await expect.poll(() => words(company)).toMatchObject([{ item: 7, text: 'no' }])
})

// Break: draw each link to one address.
test('one address has one link, the button before the words', async ({ company, page }) => {
  const second = company.answers['page.waits']!.items[1]!
  second.stand = null
  await company.open('/#waits')
  await line(page, 'Merge the calendar').locator('summary').click()
  const links = line(page, 'Merge the calendar').getByRole('link')
  await expect(links).toHaveText(['Merge acme/site/pull/12'])
  await expect(line(page, 'Merge the calendar').locator('ol')).toContainText('acme/site/pull/12')
})

// Break: draw each link to one address on the card.
test('on the card too, one address has one link', async ({ company, page }) => {
  const second = company.answers['page.waits']!.items[1]!
  second.stand = null
  await company.open(`/#task/${second.details!.task}/needs`)
  const item = page.locator('#card section.ask').filter({ hasText: second.what })
  await item.locator('summary').click()
  await expect(item).toContainText(second.details!.undo)
  await expect(item.locator('a[href="https://github.com/acme/site/pull/12"]')).toHaveText(['Merge acme/site/pull/12'])
  await expect(item.locator('details')).toContainText('acme/site/pull/12')
})
