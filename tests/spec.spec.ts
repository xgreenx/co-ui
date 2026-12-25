// The features of a task on its card: the counts on their tile, and each under its area on their page.

import { expect, test } from './open.js'

const spec = [
  { area: 'Order', name: 'day', feature: 'A customer chooses the day on which the seeds come.', state: 'done' as const },
  { area: 'Order', name: 'weight', feature: 'Seeds are sold by weight.', state: 'building' as const },
  { area: 'Bill', name: 'town', feature: 'The bill names the town.', state: 'missing' as const },
  { area: 'Order', name: 'basket', feature: null, state: 'done' as const },
]

// Breaks, each in turn: count each state as the first one, or put all under one area, in page/card/spec.js.
test('the tile counts the features by their state, and its page has each under its area', async ({ company, page }, info) => {
  company.answers['page.tasks']!.tasks[0]!.spec = { done: 2, building: 1, missing: 1 }
  company.answers['page.rows']!.spec = spec
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await expect(card.locator('.tile.spec')).toContainText('2 done, 1 being built, 1 missing')
  await page.screenshot({ path: info.outputPath('tile.png') })
  await card.getByRole('button', { name: 'Open Features' }).click()
  const areas = card.locator('.features section')
  await expect(areas.getByRole('heading')).toHaveText(['Order', 'Bill'])
  await expect(areas.first().getByRole('listitem')).toHaveText([/chooses the day.*done$/, /by weight\.being built$/, /^Hidden on this page.*done$/])
  await expect(areas.last().getByRole('listitem')).toHaveText([/names the town\.missing$/])
  await page.screenshot({ path: info.outputPath('page.png') })
})

// Break: hide the tile until the plan is read, in page/card/spec.js.
test('the tile stands before the plan is read, whose page then says that it comes', async ({ company, page }) => {
  let come = () => {}
  company.held['page.rows'] = new Promise((done) => { come = done })
  company.answers['page.tasks']!.tasks[0]!.spec = { done: 2, building: 1, missing: 1 }
  company.answers['page.rows']!.spec = spec
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await expect(card.locator('.tile.spec')).toContainText('2 done, 1 being built, 1 missing')
  await card.getByRole('button', { name: 'Open Features' }).click()
  await expect(card.locator('.page')).toContainText('Reading the features…')
  come()
  await expect(card.locator('.features section')).toHaveCount(2)
})

// Break: show the tile whatever the answer holds in page/card/spec.js.
for (const none of [undefined, null])
  test(`a task whose specification is ${none} has no such tile`, async ({ company, page }) => {
    company.answers['page.tasks']!.tasks[0]!.spec = none
    await company.open('/#task/T-0001')
    await expect(page.locator('#card .tile.decisions')).toBeVisible()
    await expect(page.locator('#card .tile.spec')).toBeHidden()
  })

// Breaks, each in turn: take 'unread' for no specification in `show`, or say nothing in `lost`, in page/card/spec.js.
for (const lost of ['the specification', 'the plan'])
  test(`where ${lost} can’t be read, the features' page says so`, async ({ company, page }) => {
    company.answers['page.tasks']!.tasks[0]!.spec = lost === 'the plan' ? { done: 2, building: 0, missing: 0 } : 'unread'
    if (lost === 'the plan') delete company.answers['page.rows']
    else company.answers['page.rows']!.spec = 'unread'
    await company.open('/#task/T-0001')
    const card = page.getByRole('dialog')
    await expect(card.locator('.tile.spec')).toContainText(lost === 'the plan' ? '2 done' : 'can’t be read right now')
    await card.getByRole('button', { name: 'Open Features' }).click()
    await expect(card.locator('.page')).toContainText('The features can’t be read right now.', { timeout: 15_000 })
  })
