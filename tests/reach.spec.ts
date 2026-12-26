// What shines behind the planets, and the planets that wait on nobody, reached by the keys alone.

import type { Page } from '@playwright/test'
import type { LiveNote, OwnerSaid } from '../page/answers.js'
import { type Company, drawNothing, expect as soon, names, test } from './open.js'

test.use({ deep: true })
test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, 'a phone has no keys')
  test.slow()
})
const expect = soon.configure({ timeout: 30_000 })

const said = (id: number): OwnerSaid => ({ id: `P-${id}`, day: '2026-05-02', task: null, words: `Words ${id}.`, settles: null, replaced_by: null })
const note = (id: number): LiveNote => ({
  id: `N-${id}`, text: `Note ${id}.`, by: 'dev-1', since: '2026-05-01T15:00:00+00:00', repositories: [], roles: [], event: null, question: null, program: null,
  learned_in: null, source: null,
  shown: { times: 0, members: 0, last: null },
})

const words = (page: Page) => page.locator('.space-said')
const heard = (page: Page) => page.locator('.space-sky [role="status"]')

async function enter(company: Company, page: Page, stars: number, notes: number) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  company.answers['page.decisions'] = { decisions: Array.from({ length: stars }, (_, i) => said(i + 1)), next: null, unread: 0 }
  company.answers['page.notes'] = { ...company.answers['page.notes']!, notes: Array.from({ length: notes }, (_, i) => note(i + 1)) }
  await company.open()
  await page.evaluate(drawNothing)
  await names(page)
  await expect(page.locator('.space-title[data-task="T-0001"]:not(.space-unseen)')).toBeVisible()
  await page.keyboard.up('v')
}

// Breaks: make each crystal a stop of its own; leave the belt out; or go on from the first star at each press.
test('N goes round the stars in sight and once to the notes, and Enter opens them', async ({ company, page }) => {
  await enter(company, page, 10, 24)
  const stops = async (key: string) => {
    const came: string[] = []
    // Twice round at the least: as many stars as there may be, and the notes.
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press(key)
      came.push((await heard(page).textContent())!)
    }
    return came
  }
  const on = await stops('n')
  const round = on.indexOf(on[0]!, 1)
  expect(round).toBeGreaterThan(2)
  expect(on).toEqual(on.map((_, i) => on[i % round]))
  const notes = on.slice(0, round).filter((one) => one.startsWith('The notes'))
  expect(notes).toHaveLength(1)
  expect(new Set(on.slice(0, round)).size).toBe(round)
  while (!(await heard(page).textContent())!.startsWith('The notes')) await page.keyboard.press('n')
  await expect(words(page)).toBeHidden()
  await page.keyboard.press('Shift+N')
  await expect(words(page)).toContainText(/Words \d+\./)
  expect(await heard(page).textContent()).toBe(on[round - 2])
  await page.keyboard.press('n')
  await expect(words(page)).toBeHidden()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#notes$/)
})

// Break: leave `pressed.letGo()` out of steer.js.
test('Escape puts a star away first and leaves him where he is', async ({ company, page }) => {
  await enter(company, page, 10, 0)
  await page.keyboard.press('Tab')
  const marked = page.locator('.space-title[data-task]:not(.space-unseen)')
  await expect(marked).toHaveCount(1)
  await page.keyboard.press('z')
  await expect(marked).toHaveCount(0)
  await page.keyboard.press('n')
  await expect(words(page)).toBeVisible()
  // The space has the focus from its start; Safari leaves it with the page.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  const sun = () => page.locator('.space-sun').boundingBox()
  const before = await sun()
  await page.keyboard.press('Escape')
  await expect(words(page)).toBeHidden()
  await expect(heard(page)).toHaveText('')
  expect(await sun()).toEqual(before)
})

// Breaks: give P the tasks that wait alone, or let Enter open only those.
test('P reaches a planet that waits on nobody, and Enter opens it', async ({ company, page }) => {
  const { tasks } = company.answers['page.tasks']!
  // A big one would be flown into.
  for (const task of tasks) task.filled = null
  await enter(company, page, 0, 0)
  const marked = page.locator('.space-title[data-task]:not(.space-unseen)')
  /** The planet that the key comes to. The card of the one before stands until the next picture. */
  const next = async (key: string, before?: string) => {
    await page.keyboard.press(key)
    let stand: string[] = []
    await expect.poll(async () => {
      stand = await marked.evaluateAll((cards) => cards.map((one) => (one as HTMLElement).dataset.task!))
      return stand.length === 1 && stand[0] !== before
    }).toBe(true)
    return stand[0]!
  }
  const came: string[] = []
  while (came.length < tasks.length) came.push(await next('p', came.at(-1)))
  expect(came.toSorted()).toEqual(tasks.map(({ id }) => id).sort())
  const at = await next('p', await next('Tab', came.at(-1)))
  await page.keyboard.press('Enter')
  await expect(page.locator('dialog.card')).toBeVisible()
  expect(page.url()).toContain(at)
})

// Break: ask for the key before `hasKeys`.
test('a letter typed in a field moves nothing in the space', async ({ company, page }) => {
  await enter(company, page, 10, 24)
  await page.evaluate(() => {
    const field = document.body.appendChild(document.createElement('input'))
    field.id = 'typed'
    field.focus()
  })
  await page.keyboard.type('npcNPC')
  await expect(page.locator('#typed')).toHaveValue('npcNPC')
  await expect(words(page)).toBeHidden()
  await expect(heard(page)).toHaveText('')
  await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).toHaveCount(0)
})
