import { expect, test } from './open.js'

test('the versions of both networks stand side by side', async ({ company, page }, info) => {
  await company.open()
  await company.see('Versions')
  const view = page.getByRole('region', { name: 'Versions' })
  await expect(view.getByRole('heading')).toHaveText('2 of 4 need a look, 1 not known')
  await expect(view.locator('thead th')).toHaveText(['Image', 'Testnet', 'Mainnet'])
  await expect(view.locator('tbody tr')).toHaveText([
    'shop1.4.01.4.0',
    /^timetabletestnet is ahead by 2 releasesmay stay so until 1 Jun: the new stops open in June, dev-2 acme\/site\/pull\/92\.2\.02\.0\.0$/,
    'scannernot on mainnet0.1.0none',
    'databaseversion can’t be readnot knownnot known',
  ])
  await expect(view).toContainText('acme/site/actions/runs/7')
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
  await page.screenshot({ path: info.outputPath('versions.png'), fullPage: true })
})

test('the places stand under the names that the report gives them', async ({ company, page }) => {
  const { report } = company.answers['versions.read']!
  report!.places = ['staging', 'production']
  report!.images.push({ ...report!.images[0]!, name: 'gate', state: 'mainnet_ahead', testnet: '1.0.0', mainnet: '1.1.0' })
  await company.open('/#versions')
  const view = page.locator('#versions')
  await expect(view.locator('thead th')).toHaveText(['Image', 'Staging', 'Production'])
  await expect(view.locator('tbody th small:first-of-type')).toHaveText([
    'staging is ahead by 2 releases',
    'not on production',
    'version can’t be read',
    'production is ahead',
  ])
  await expect(view).not.toContainText(/testnet|mainnet/i)
})

// Break: leave them out of what each minute asks for.
test('versions are read when their view opens, and each minute while it is open', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-05T10:20:00Z' })
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  expect(company.reads()).not.toContain('versions.read')
  await company.see('Versions')
  await expect(page.locator('#versions table')).toBeVisible()
  expect(company.reads()).toEqual(['versions.read'])
  company.answers['versions.read']!.failed = { why: '/usr/bin/gh run list: no such run' }
  await page.clock.runFor(60_000)
  await expect(page.locator('#versions')).toContainText('The versions can’t be read right now. These are from 4 May, ')
  await expect(page.locator('#versions')).not.toContainText('gh run')
  await expect(page.locator('#versions table')).toBeVisible()
})

test('one version on both networks is no difference', async ({ company, page }) => {
  const { report } = company.answers['versions.read']!
  report!.images = report!.images.filter(({ state }) => state === 'same')
  await company.open('/#versions')
  await expect(page.locator('#versions h2')).toHaveText('1 shown is the same')
})

test('versions without a report or an answer say so', async ({ company, page }) => {
  company.answers['versions.read'] = { report: null, failed: null }
  await company.open('/#versions')
  await expect(page.locator('#versions')).toHaveText('No report yet.')
  delete company.answers['versions.read']
  await page.reload()
  await expect(page.locator('#versions')).toHaveText('The versions can’t be read right now.')
})

test.describe('far in the west', () => {
  test.use({ timezoneId: 'America/New_York' })
  test('the last day of a leave is the same day', async ({ company, page }) => {
    await company.open('/#versions')
    await expect(page.locator('#versions')).toContainText('may stay so until 1 Jun')
  })
})

test('versions that take long hold nothing else up, and do not come after the list has changed', async ({ company, page }) => {
  const slow = Promise.withResolvers<void>()
  company.held['versions.read'] = slow.promise
  await company.open('/#versions')
  await expect(page.locator('#read')).toContainText('Read at')
  await expect(page.locator('#versions')).toHaveText('Reading the versions…')
  company.answers['page.waits']!.items.shift()
  company.move('waits')
  await expect(page.locator('#count b')).toHaveText('4')

  const { report } = company.answers['versions.read']!
  report!.images = report!.images.filter(({ name }) => name !== 'scanner')
  company.held = {}
  company.move('unnamed')
  await expect(page.locator('#versions tbody tr')).toHaveCount(3)
  slow.resolve()
  await page.getByRole('link', { name: 'Tasks' }).click()
  await expect(page.locator('#versions tbody tr')).toHaveCount(3)
})
