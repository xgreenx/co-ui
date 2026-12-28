// What stands on the page stays there while its words do: a press that begins on a button must end on the same one.

import type { ElementHandle, Page } from '@playwright/test'
import { type Company, expect, test } from './open.js'

// A minute that turns changes the words.
test.beforeEach(({ page }) => page.clock.setFixedTime('2026-05-04T12:00:00Z'))

const VIEWS = ['waits', 'priorities', 'ring', 'missed', 'notes', 'gripes', 'roles', 'wishes', 'disk']

/** Waits until the page has drawn what it asked for: the answer of `route`, else what waits for him. */
async function read(page: Page, starts: () => Promise<unknown> | void, route?: string) {
  const came = page.waitForResponse((response) => (route ? new URL(response.url()).pathname === `/answers/${route}` : response.url().includes('topics=waits')))
  await starts()
  await (await came).finished()
  await expect(page.locator('#read')).toContainText('Read at')
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))))
}

/** Has every part answer once more with what it said before. */
async function again(company: Company, page: Page) {
  await page.locator('#read').evaluate((it) => { it.textContent = '' })
  // A co that began anew tells all it told before once more.
  await read(page, () => company.starts())
}

/** All in `place` that can be pressed or read, once there is any: a view's script may come after its answer. */
async function drawn(page: Page, place: string, which = ':is(button, a, summary, select, li, p)') {
  const all = page.locator(`${place} ${which}`)
  await expect(all).not.toHaveCount(0)
  return all.elementHandles()
}

/** The words of those that left the page. */
async function gone(all: ElementHandle<Node>[]) {
  const left = await Promise.all(all.map((one) => one.evaluate((it) => (it.isConnected ? null : it.textContent))))
  return left.filter((words) => words !== null)
}

// Break: compare the holder too in `swap`, or draw an equal answer of the disk anew.
for (const view of VIEWS) test(`the same answer leaves all that stands in ${view}`, async ({ company, page }) => {
  await read(page, () => company.open(`/#${view}`))
  const all = await drawn(page, `#${view}`)
  await again(company, page)
  expect(await gone(all)).toEqual([])
})

test('the same answer leaves all that stands on a card', async ({ company, page }) => {
  await read(page, () => company.open('/#task/T-0001'))
  await expect(page.locator('#card .tile.needs').getByRole('button', { name: /^yes/ })).toBeVisible()
  const all = await drawn(page, '#card')
  await again(company, page)
  expect(await gone(all)).toEqual([])
})

test('a press during which the same answer comes counts', async ({ company, page }) => {
  await read(page, () => company.open('/#task/T-0001'))
  await page.locator('#card .tile.needs').getByRole('button', { name: /^yes/ }).hover()
  await page.mouse.down()
  await read(page, () => company.move('waits'), 'page.follow')
  await page.mouse.up()
  await expect.poll(() => company.sent).toContainEqual(expect.objectContaining({ word: expect.objectContaining({ says: 'answer', text: 'yes' }) }))
})

// Break: draw the heading of the wishes with their lines.
test('a name that comes later leaves the buttons over the wishes', async ({ company, page }) => {
  const [task] = company.answers.tasks!.tasks
  await read(page, () => company.open('/#wishes'))
  const all = await drawn(page, '#wishes', '.kinds button')
  task.title = 'Garden shop by the sea'
  await again(company, page)
  await expect(page.locator('#wishes')).toContainText('Garden shop by the sea')
  expect(await gone(all)).toEqual([])
})
