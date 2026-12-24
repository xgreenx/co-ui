import type { Company } from './open.js'
import { expect, test } from './open.js'

/** The steps of the sample's deployment go from 08:00 to 08:21. */
const deployment = (company: Company) => company.answers['page.deploys']!.deploys[0]!

/** Safari counts a part of a pixel at an edge as cut. */
const WHOLE = 0.95

test.beforeEach(({ page }) => page.clock.install({ time: '2026-05-04T08:15:00Z' }))

// Breaks: say what is left once it is past; count the time from the start of the run; or draw no place for a step to come.
test('the card shows each step of a deployment with its time, and what is left', async ({ company, page }, info) => {
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .status')
  await expect(tile.locator('.now')).toHaveText('The site')
  await page.clock.pauseAt('2026-05-04T08:15:30Z')
  await expect(tile.locator('.road li')).toHaveText(['Build7 min', 'Try it5 min', 'Roll outabout 4 min left', 'to come'])
  await expect(tile).toContainText('Step 3 of 4')
  await expect(tile.locator('em')).toContainText('about')
  await page.screenshot({ path: info.outputPath('steps.png') })
  // It takes longer than those before it: nobody can tell any more.
  await page.clock.fastForward('10:00')
  await expect(tile.locator('.road li')).toHaveText(['Build7 min', 'Try it5 min', 'Roll out', 'to come'])
  await expect(tile.locator('em')).toHaveText('Step 3 of 4')
})

// Break: read the deployments when the card opens alone.
test('the card follows a deployment to its end', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .status')
  const deploy = deployment(company)
  await expect(tile.locator('.now')).toHaveText('The site')
  deploy.steps.push({ name: 'Look at it', stands: { kind: 'waits' }, started: '2026-05-04T08:15:00Z', ended: null, ends: null })
  deploy.stands = { kind: 'waits', step: 'Look at it' }
  company.move('deploys')
  await expect(tile.locator('.road li').last()).toHaveText('Look at itwaits for a yes')
  Object.assign(deploy, { stands: { kind: 'ended', how: 'success', at: '2026-05-04T08:15:20Z' }, ends: null, of: null, steps: [] })
  company.move('deploys')
  await expect(tile.locator('.road')).toHaveCount(0)
  await tile.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  const all = page.locator('#card .deploy')
  await expect(all).toHaveCount(2)
  await expect(all.first()).toContainText('Done, ')
  await expect(all.last()).toContainText('Failed, 3 May')
  await expect(all.first().getByRole('link')).toHaveAttribute('href', 'https://github.com/acme/site/actions/runs/12')
})

// Breaks: call a step that was stopped or left out a failed one; or give a step the page's class `failed`, which is a box.
test('a step that ended says how, and keeps the row whole', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 390, height: 664 })
  company.answers['page.waits']!.items = []
  const deploy = deployment(company)
  const [first] = deploy.steps
  const ended = (how: string) => ({ ...structuredClone(first!), stands: { kind: 'ended' as const, how } })
  deploy.steps = [...['failure', 'cancelled', 'skipped', 'neutral'].map(ended), { name: 'Look at it', stands: { kind: 'waits' }, started: '2026-05-04T08:15:00Z', ended: null, ends: null }]
  Object.assign(deploy, { of: 5, stands: { kind: 'waits', step: 'Look at it' } })
  await company.open('/#task/T-0001')
  const steps = page.locator('#card .status .road li')
  await expect(steps.locator('small')).toHaveText(['failed after 7 min', 'stopped after 7 min', 'left out', '7 min', 'waits for a yes'])
  await expect(steps.locator('svg')).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('ended.png') })
  const tile = (await page.locator('#card .status').boundingBox())!
  for (const small of await steps.locator('small').all()) {
    const box = (await small.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(tile.x + tile.width - 8)
    await expect(small).toBeInViewport({ ratio: WHOLE })
  }
  const heights = await steps.evaluateAll((all) => all.map((one) => one.querySelector('i')!.getBoundingClientRect().top))
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1)
})

// Breaks: give the rail's tile the height of one without steps; or keep the steps where the answers have no room.
for (const [width, height, line] of [[390, 844, '.road small'], [390, 664, '.aim'], [360, 560, '.now']] as const) {
  test(`beside a question a phone of ${width} by ${height} shows ${{ '.road small': 'the steps', '.aim': 'the step that goes on', '.now': 'what is deployed' }[line]} whole`, async ({ company, page }) => {
    await page.setViewportSize({ width, height })
    await company.open('/#task/T-0001')
    const card = page.locator('#card')
    await expect(card.locator('.status').locator(line).first()).toBeInViewport({ ratio: WHOLE })
    const answers = card.locator('.needs')
    await expect(answers.getByRole('button', { name: 'Later' })).toBeInViewport({ ratio: WHOLE })
    if (height < 600) await answers.getByRole('button', { name: 'Another answer' }).scrollIntoViewIfNeeded()
    await expect(answers.getByRole('button', { name: 'Another answer' })).toBeInViewport({ ratio: WHOLE })
  })
}

// Break: leave the steps on the first screen beside many answers.
test('many answers are all in reach on a phone while a deployment runs', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 390, height: 664 })
  const [item] = company.answers['page.waits']!.items
  item.details!.choices = ['yes, in every town from the first of June', 'yes, but in Berlin alone', 'no', 'ask me again in July'].map((say) => ({ say, then: 'It is done.' }))
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .needs')
  await expect(page.locator('#card .status .now')).toHaveText('The site')
  await expect(page.locator('#card .status .steps')).toBeHidden()
  await tile.getByRole('button', { name: 'Another answer' }).scrollIntoViewIfNeeded()
  for (const name of ['Another answer', 'Later']) await expect(tile.getByRole('button', { name })).toBeInViewport({ ratio: WHOLE })
  await page.screenshot({ path: info.outputPath('answers.png') })
})
