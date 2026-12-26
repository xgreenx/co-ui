import { expect, test } from './open.js'

// Breaks: leave the order of the answer; take one that is being mended for one that is over; or add those that are over
// to the time in the heading.
test('what cost time stands with its words, who named it and what becomes of it', async ({ company, page }, info) => {
  await company.open()
  await company.see('What cost time')
  const view = page.getByRole('region', { name: 'What cost time' })
  await expect(view.getByRole('heading')).toHaveText('2 things that cost the members time: 2 h 5 min')
  await expect(view.getByRole('listitem').filter({ visible: true })).toHaveText([
    'Labels are typed twice, once for the till and once for the shelf1 h 25 min lost · named 3 times by dev-1, dev-2, and rev-1Nobody mends it yet.',
    'The label printer stops after ten labels40 min lost · named 2 times by dev-1 and dev-2Being mended by Printer, in Garden shop',
  ])
  await view.getByText('3 things that are over').click()
  await expect(view.getByRole('listitem').filter({ visible: true })).toHaveText([
    /^Labels/,
    /^The label printer/,
    'The paper for the labels ran out on a Saturday30 min lost · named once by dev-2Mended by Paper, in Garden shop',
    'Two members count the same shelf15 min lost · named once by rev-1Settled by the decision P-0002.',
    'The till is slow in the morningnamed once by dev-1Nothing is done about it: The till is due for a new one in June.',
  ])
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({ path: info.outputPath('gripes.png'), fullPage: true })
})

// Break: fold the list anew with each answer, and what he opened closes under his eyes.
test('a press on the task opens its card, and what he opened stays open', async ({ company, page }) => {
  await company.open('/#gripes')
  const view = page.locator('#gripes')
  await view.getByText('3 things that are over').click()
  company.answers['page.gripes']!.gripes[4]!.stands = { is: 'no', reason: 'A new till came.' }
  company.move('store')
  await expect(view.getByText('A new till came.')).toBeVisible()
  await view.getByRole('link', { name: 'Garden shop' }).first().click()
  await expect(page).toHaveURL(/#task\/T-0001$/)
})

// Break: draw an empty list where the answer did not come, and he reads that nothing holds the members up.
test('a list without an entry says so, and one that did not come says that', async ({ company, page }) => {
  company.answers['page.gripes'] = { gripes: [] }
  await company.open('/#gripes')
  const view = page.locator('#gripes')
  await expect(view.getByText('Nothing holds them up.')).toBeVisible()
  delete company.answers['page.gripes']
  await page.reload()
  await expect(view.getByRole('heading')).toHaveText('What cost time can’t be read right now.')
  await expect(view.getByText('Nothing holds them up.')).toBeHidden()
})
