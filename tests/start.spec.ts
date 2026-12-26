// A server that starts anew reads all of it again, and nothing that stands on the page goes or moves meanwhile.

import type { Locator, Page } from '@playwright/test'
import { type Company, drawNothing, expect as soon, names, rest, test } from './open.js'
import { answering, said } from './talk.js'

test.use({ viewport: { width: 900, height: 600 } })
const expect = soon.configure({ timeout: 15_000 })

/** Marks what stands now. */
const marked = (all: Locator) => all.evaluateAll((all) => all.forEach((one) => { (one as HTMLElement).dataset.before = '' }))
const top = (one: Locator) => one.evaluate((it) => it.getBoundingClientRect().top)

/** A minute goes by without a touch, then the server starts anew; ends once all was read and drawn. */
async function starts(company: Company, page: Page) {
  await page.clock.fastForward(60_000)
  company.reads()
  const read: string[] = []
  company.starts()
  await expect.poll(() => {
    read.push(...company.reads())
    return ['page.waits', 'msg.traffic', 'page.switches', 'page.look'].filter((one) => !read.includes(one))
  }).toEqual([])
  await page.waitForTimeout(600)
  return read
}

test.describe('in a big task', () => {
  test.use({ deep: true })
  test.beforeEach(() => test.slow())

  // Break: drop what was read where `started` changes too.
  test('its card, its chat and the pieces under it stand as they stood', async ({ company, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(drawNothing)
    await page.clock.install({ time: '2026-05-04T12:00:00Z' })
    const [task] = company.answers['page.tasks']!.tasks
    task!.filled = { done: 0, all: 30 }
    company.answers['page.talk'] = { entries: Array.from({ length: 60 }, (_, i) => said(60 - i)), next: null, hidden: 0 }
    const pieces = page.locator(`.space-title[data-task^="${task!.id}/"]`)
    await company.open()
    await names(page)
    await page.locator(`.space-title[data-task="${task!.id}"]`).press('Enter')
    await expect(pieces.first()).toBeAttached()
    await page.evaluate((id) => { location.hash = `#task/${id}` }, task!.id)
    const card = page.locator('#card')
    await card.getByRole('button', { name: /^Chat/ }).click()
    const log = card.locator('.log')
    await expect(log.getByText('Sentence 60', { exact: true })).toBeAttached()
    const line = log.getByText('Sentence 30', { exact: true })
    await line.evaluate((it) => it.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(600)
    const all = page.locator(`#card .deck, #card .log > ul > li, .space-title[data-task^="${task!.id}/"]`)
    await marked(all)
    const [many, was] = [await all.count(), await top(line)]
    const read = await starts(company, page)
    expect(read).toContain('page.talk')
    await expect(page.locator('[data-before]')).toHaveCount(many)
    expect(Math.abs((await top(line)) - was)).toBeLessThan(1)
  })
})

// Breaks: drop what was read where `started` changes too; compare the counts of two servers.
test('a long list stands where he reads it, and shows what the new server says', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  const waits = company.answers['page.waits']!
  const [one] = waits.items
  waits.items = Array.from({ length: 40 }, (_, i) => ({ ...structuredClone(one!), n: i + 1, mark: `m${i}`, what: `Question ${i + 1}?` }))
  await company.open('/#waits')
  const line = page.locator('.waits-line').filter({ hasText: 'Question 25?' })
  await line.evaluate((it) => it.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(400)
  const lines = page.locator('#waits .waits-line')
  await marked(lines)
  const [many, was] = [await lines.count(), await top(line)]
  waits.items[30]!.what = 'Another question?'
  await starts(company, page)
  await expect(page.locator('#waits')).toContainText('Another question?')
  await expect(page.locator('.waits-line[data-before]')).toHaveCount(many)
  expect(Math.abs((await top(line)) - was)).toBeLessThan(1)
})

// Breaks: put `null` in place of a list whose read got no answer; leave the click in main.js alone; leave `.quick` out of `SENDS`.
test('a list whose read got no answer stands as it stood, and takes no press until the next answer', async ({ company, page }) => {
  const waits = company.answers['page.waits']!
  const [one] = waits.items
  waits.items = Array.from({ length: 40 }, (_, i) => ({ ...structuredClone(one!), n: i + 1, mark: `m${i}`, what: `Question ${i + 1}?` }))
  await company.open('/#waits')
  const lines = page.locator('#waits .waits-line')
  const line = lines.filter({ hasText: 'Question 25?' })
  await line.evaluate((it) => it.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(400)
  await marked(lines)
  const was = await top(line)
  delete company.answers['page.waits']
  company.move('waits')
  await expect(page.locator('#lost')).toHaveText('What waits for you can’t be updated right now. You see the last state.')
  await expect(page.locator('.waits-line[data-before]')).toHaveCount(await lines.count())
  expect(Math.abs((await top(line)) - was)).toBeLessThan(1)
  const yes = line.locator('.quick').getByRole('button', { name: 'yes' })
  await expect(yes).toHaveCSS('opacity', '0.35')
  await yes.click()
  await yes.press('Enter')
  await page.waitForTimeout(300)
  expect(company.sent).toEqual([])
  // What he reads still opens.
  await line.locator('summary').first().click()
  await expect(line.locator('details').first()).toHaveAttribute('open')
  await line.locator('summary').first().click()
  company.answers['page.waits'] = waits
  company.move('waits')
  await expect(page.locator('#lost')).toBeEmpty()
  await expect(yes).toHaveCSS('opacity', '1')
  await rest(page)
  await yes.click()
  await expect.poll(() => company.sent.length).toBeGreaterThan(0)
})

// Break: leave `:not(.calm)` out of `SENDS`.
test('a new task goes out while the list of what waits is an old one', async ({ company, page }) => {
  answering(company)
  await company.open('/#waits')
  await expect(page.locator('.waits-line').first()).toBeVisible()
  delete company.answers['page.waits']
  company.move('waits')
  await expect(page.locator('#lost')).toHaveText('What waits for you can’t be updated right now. You see the last state.')
  await company.unfold()
  await page.getByRole('button', { name: 'New task' }).click()
  const form = page.locator('dialog.say')
  await form.getByRole('textbox').fill('Seeds on the train')
  const send = form.getByRole('button', { name: 'Send', exact: true })
  await expect(send).toHaveCSS('opacity', '1')
  await send.click()
  await expect(form.locator('.goes')).toBeVisible()
  expect(company.sent.filter((sent) => sent.send === 'word')).toHaveLength(1)
})

// Break: make "Not now" of a form like the button that sends.
test('a form about what waits closes while the list is an old one, and sends nothing', async ({ company, page }) => {
  await company.open('/#waits')
  const line = page.locator('#waits .waits-line').first()
  await line.locator('summary').first().click()
  await rest(page)
  await line.getByRole('button', { name: 'Another answer' }).click()
  const form = page.locator('dialog.say')
  await form.getByRole('textbox').fill('After the harvest')
  delete company.answers['page.waits']
  company.move('waits')
  await expect(page.locator('#lost')).toHaveText('What waits for you can’t be updated right now. You see the last state.')
  await expect(form.getByRole('button', { name: 'Send', exact: true })).toHaveCSS('opacity', '0.35')
  const leaves = form.getByRole('button', { name: 'Not now' })
  await expect(leaves).toHaveCSS('opacity', '1')
  await leaves.click()
  await expect(form).toBeHidden()
  expect(company.sent).toEqual([])
})
