// The features of a task on its card: the counts on their tile, and each under its area on their page.

import { expect, test } from './open.js'

const spec = [
  { area: 'Order', name: 'day', feature: 'A customer chooses the day on which the seeds come.', state: 'done' as const },
  { area: 'Order', name: 'weight', feature: 'Seeds are sold by weight.', state: 'building' as const },
  { area: 'Bill', name: 'town', feature: 'The bill names the town.', state: 'missing' as const },
  { area: 'Order', name: 'basket', feature: null, state: 'done' as const },
]

// Breaks, each in turn: count every feature in each state, or put all under one area, in page/card/spec.js.
test('the tile counts the features by their state, and its page has each under its area', async ({ company, page }) => {
  company.answers['page.rows']!.spec = spec
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await expect(card.locator('.tile.spec')).toContainText('2 done, 1 being built, 1 missing')
  await page.screenshot({ path: test.info().outputPath('tile.png') })
  await card.getByRole('button', { name: 'Open Features' }).click()
  const areas = card.locator('.features section')
  await expect(areas.getByRole('heading')).toHaveText(['Order', 'Bill'])
  await expect(areas.first().getByRole('listitem')).toHaveText([/chooses the day.*done$/, /by weight\.being built$/, /^Hidden on this page.*done$/])
  await expect(areas.last().getByRole('listitem')).toHaveText([/names the town\.missing$/])
  await page.screenshot({ path: test.info().outputPath('page.png') })
})

// Break: show the tile whatever the answer holds in page/card/spec.js.
for (const none of [undefined, null, []])
  test(`a task whose specification is ${JSON.stringify(none)} has no such tile`, async ({ company, page }) => {
    company.answers['page.rows']!.spec = none
    await company.open('/#task/T-0001')
    await expect(page.locator('#card .tile.decisions')).toBeVisible()
    await expect(page.locator('#card .tile.spec')).toBeHidden()
  })

// Break: take 'unread' for no specification in page/card/spec.js.
test('a specification that can’t be read says so', async ({ company, page }) => {
  company.answers['page.rows']!.spec = 'unread'
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await expect(card.locator('.tile.spec')).toContainText('can’t be read right now')
  await card.getByRole('button', { name: 'Open Features' }).click()
  await expect(card.locator('.page')).toContainText('The features can’t be read right now.')
})
