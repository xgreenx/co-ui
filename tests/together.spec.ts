import type { Page } from '@playwright/test'
import type { PressedList, Ready, Stand } from '../page/answers.js'
import { type Company, expect, rest, test } from './open.js'

const AT = '2026-05-04T11:00:00Z'
const RUN = 'https://github.com/acme/site/actions/runs/7'

/** A version of the shop to start on a network. */
const start = (network: string, mark: string): Ready => ({
  mark,
  shown: {
    words: 'Start the workflow',
    facts: [
      { name: 'Network', text: network },
      { name: 'Version', text: '1.4.0' },
    ],
    notes: [],
    passkey: false,
  },
})
const READY: Record<number, Ready> = { 1: start('staging', 'aa'), 2: start('production', 'bb'), 3: start('backup', 'cc') }

/** Three items that can be pressed. */
function three(company: Company) {
  const { items } = company.answers.waits!
  for (const item of items) item.stand = { is: 'ready', ...READY[item.n] }
}

const pressed = (stand: PressedList['stand'], ...stands: Stand[]): PressedList => ({
  list: 4,
  at: AT,
  stand,
  items: stands.map((stand, i) => ({ item: i + 1, words: 'Start the workflow', stand })),
})
const listed: Stand = { is: 'listed', list: 4 }
const done: Stand = { is: 'done', at: AT, link: RUN }

const several = (page: Page) => page.locator('.several')
const lists = (company: Company, ...now: PressedList[]) => {
  company.answers.waits!.lists = now
  company.move('waits')
}

/** Break: keep the line of each that ended, also where he did not see it. */
test('one that ended while he was elsewhere is no choice when he comes back', async ({ company, page }) => {
  three(company)
  await company.open('/#waits')
  await expect(several(page).locator('label')).toHaveCount(4)
  await page.evaluate(() => { location.hash = 'priorities' })
  await expect(several(page)).toBeHidden()
  const waits = company.answers.waits!
  waits.items = waits.items.slice(1)
  company.move('waits')
  await expect(several(page).locator('label')).toHaveCount(3)
  await page.evaluate(() => { location.hash = 'waits' })
  await expect(several(page)).toBeVisible()
  await expect(several(page)).not.toContainText('it no longer waits for you')
})

test('all are chosen at once, stand there in full, and one press sends them', async ({ company, page }, info) => {
  three(company)
  company.press = () => pressed({ is: 'runs' }, { is: 'pressed', at: AT, link: RUN }, listed, listed)
  await company.open('/#waits')
  await expect(several(page).getByRole('button')).toBeDisabled()
  await expect(several(page).locator('dl')).toHaveCount(0)
  await several(page).getByLabel('All of them').check()
  await expect(several(page).locator('.chosen')).toHaveText([
    /^ Offer delivery on Sundays\?.*Networkstaging/,
    /^ Merge the calendar.*Networkproduction.*Version1\.4\.0/,
    /^ Order new paper.*Networkbackup/,
  ])
  await page.screenshot({ path: info.outputPath('choice.png'), fullPage: true })
  await rest(page)
  await several(page).getByRole('button', { name: 'Do all 3' }).dblclick()
  await expect(several(page)).toContainText('0 of 3 done, it is running')
  expect(company.sent).toEqual([
    {
      send: 'press_list',
      items: [
        { item: 1, mark: 'aa' },
        { item: 2, mark: 'bb' },
        { item: 3, mark: 'cc' },
      ],
    },
  ])
  lists(company, pressed({ is: 'runs' }, done, { is: 'pressed', at: AT, link: RUN }, listed))
  await expect(several(page)).toContainText('1 of 3 done, it is running')
  await page.screenshot({ path: info.outputPath('runs.png') })
})

/** Break: note what a tick changed with the next look instead of at once. */
test('a button that a tick names anew takes the press at once, however late the page is drawn', async ({ company, page }) => {
  three(company)
  company.press = () => pressed({ is: 'runs' }, listed, listed, listed)
  await company.open('/#waits')
  await expect(several(page).getByRole('button')).toBeDisabled()
  await rest(page)
  await page.evaluate(() => {
    const [box] = [...document.querySelectorAll('label')].filter((label) => label.textContent?.includes('All of them'))
    box!.click()
    // The browser draws nothing before this has ended.
    const until = performance.now() + 300
    while (performance.now() < until);
  })
  await several(page).getByRole('button', { name: 'Do all 3' }).click()
  await expect.poll(() => company.sent.length).toBe(1)
})

/** Break: let a tick free each button that stands here, not only those it names anew. */
test('a tick does not free a merge that a read brought a moment before', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T08:15:00Z' })
  three(company)
  const item = company.answers.waits!.items.find(({ n }) => n === 3)!
  item.stand = { is: 'listed', list: 1 }
  await company.open('/#waits/3')
  const merge = page.locator('#waits details[open]').getByRole('button', { name: 'Start the workflow', exact: true })
  await expect(several(page).getByLabel('All of them')).toBeVisible()
  await expect(merge).toHaveCount(0)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  item.stand = { is: 'ready', ...READY[3]! }
  company.move('waits')
  await expect.poll(async () => {
    await page.clock.runFor(20)
    return merge.count()
  }, { intervals: [20] }).toBe(1)
  await several(page).getByLabel('All of them').check()
  await merge.scrollIntoViewIfNeeded()
  const { x, y, width, height } = (await merge.boundingBox())!
  await page.mouse.click(x + width / 2, y + height / 2)
  await page.clock.runFor(50)
  expect(company.sent).toEqual([])
  await page.clock.runFor(600)
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect.poll(() => company.sent.length).toBe(1)
})

test('a read that changes nothing here leaves the boxes and buttons in place', async ({ company, page }) => {
  three(company)
  await company.open('/#waits')
  await several(page).getByLabel('Order new paper').check()
  const press = await several(page).getByRole('button', { name: 'Do it' }).elementHandle()
  company.answers.waits!.hidden = 7
  company.move('waits')
  await expect(page.locator('#waits')).toContainText('7 more wait, hidden on this page.')
  expect(await press!.evaluate((button) => button.isConnected)).toBe(true)
})

test('a read between a press and its answer leaves no word of a change', async ({ company, page }) => {
  three(company)
  const answer = Promise.withResolvers<PressedList>()
  company.press = () => {
    for (const item of company.answers.waits!.items) item.stand = listed
    company.move('waits')
    return answer.promise
  }
  await company.open('/#waits/1')
  await several(page).getByLabel('All of them').check()
  await several(page).getByRole('button', { name: 'Do all 3' }).click()
  await expect(page.locator('#waits details[open]')).toContainText('It waits for its turn.')
  await expect(several(page)).not.toContainText('no longer chosen')
  answer.resolve(pressed({ is: 'runs' }, listed, listed, listed))
  await expect(several(page)).toContainText('0 of 3 done, it is running')
  await expect(several(page)).not.toContainText('no longer chosen')
})

test('an item on its way in a list takes no press of its own, though it changes meanwhile', async ({ company, page }) => {
  three(company)
  const answer = Promise.withResolvers<PressedList>()
  company.press = () => answer.promise
  await company.open('/#waits/1')
  const item = page.locator('#waits details[open]')
  await expect(item.locator('.press')).toHaveText('Start the workflow')
  await several(page).getByLabel('All of them').check()
  await several(page).getByRole('button', { name: 'Do all 3' }).click()
  await expect(item).toContainText('Sent. Waiting for the answer…')
  company.answers.waits!.items[0].stand = { is: 'ready', ...start('devnet', 'dd') }
  company.move('waits')
  await expect(item).toContainText('Networkdevnet')
  await expect(item).toContainText('Sent. Waiting for the answer…')
  await expect(item.locator('.press')).toHaveCount(0)
  await expect(several(page).getByRole('button', { name: 'Do all 3' })).toBeDisabled()
  answer.resolve(pressed({ is: 'runs' }, listed, listed, listed))
  await expect(several(page)).toContainText('0 of 3 done, it is running')
  expect(company.sent).toHaveLength(1)
})

test('what is pressed alone goes into no list until its answer is there', async ({ company, page }) => {
  three(company)
  const answer = Promise.withResolvers<Stand>()
  company.press = () => answer.promise
  await company.open('/#waits/1')
  await several(page).getByLabel('All of them').check()
  const read = several(page).getByRole('button', { name: 'Do all 3' })
  await expect(read).toBeEnabled()
  await rest(page)
  await page.locator('#waits details[open] .press').click()
  await expect(read).toBeDisabled()
  answer.resolve(done)
  await expect(page.locator('#waits details[open]').getByRole('heading', { name: /^Done, / })).toBeVisible()
  await expect(several(page).getByRole('button', { name: 'Do all 2' })).toBeEnabled()
  // Its line stays, so that the button does not come up under the hand.
  await expect(several(page).getByRole('checkbox', { disabled: false })).toHaveCount(3)
  await expect(several(page).getByRole('checkbox', { disabled: true })).toHaveCount(1)
  expect(company.sent).toHaveLength(1)
})

test('a key held down on the button for several sends them once', async ({ company, page }) => {
  three(company)
  company.press = () => pressed({ is: 'runs' }, listed, listed, listed)
  await company.open('/#waits')
  await several(page).getByLabel('All of them').check()
  await several(page).getByRole('button', { name: 'Do all 3' }).focus()
  for (let press = 0; press < 4; press++) await page.keyboard.down('Enter')
  await expect(several(page)).toContainText('0 of 3 done, it is running')
  for (let press = 0; press < 4; press++) await page.keyboard.down('Enter')
  expect(company.sent).toHaveLength(1)
})
test('some are chosen, in the order of the list; one that changes is chosen no longer', async ({ company, page }) => {
  three(company)
  await company.open('/#waits')
  await several(page).getByLabel('Order new paper').check()
  await several(page).getByLabel('Offer delivery on Sundays?').check()
  await expect(several(page).locator('.chosen')).toHaveText([/^ Offer delivery/, /^ Order new paper/])
  company.answers.waits!.items[0].stand = { is: 'ready', ...start('staging', 'dd') }
  company.move('waits')
  await expect(several(page)).toContainText('Offer delivery on Sundays?: changed, and no longer chosen.')
  await expect(several(page).getByLabel('Offer delivery on Sundays?')).not.toBeChecked()
  await expect(several(page).getByLabel('Order new paper')).toBeChecked()
  expect(company.sent).toEqual([])
  company.press = () => pressed({ is: 'runs' }, listed, listed)
  await several(page).getByLabel('Offer delivery on Sundays?').check()
  await several(page).getByRole('button', { name: 'Do all 2' }).click()
  await expect(several(page)).toContainText('0 of 2 done, it is running')
  const items = [
    { item: 1, mark: 'dd' },
    { item: 3, mark: 'cc' },
  ]
  expect(company.sent).toEqual([{ send: 'press_list', items }])
})

/** Break: leave the marks of the chosen ones off the button for them. */
test('the button for several takes no press that was meant for others than it stands for now', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  three(company)
  company.press = () => pressed({ is: 'runs' }, listed, listed)
  await company.open('/#waits')
  const box = (what: string) => several(page).getByLabel(what)
  await box('Offer delivery on Sundays?').check()
  const [, second] = company.answers.waits!.items
  await box(second!.what).check()
  const all = several(page).getByRole('button', { name: 'Do all 2' })
  await all.scrollIntoViewIfNeeded()
  await rest(page)
  const over = async () => {
    const { x, y, width, height } = (await all.boundingBox())!
    await page.mouse.move(x + width / 2, y + height / 2, { steps: 4 })
  }
  await over()
  company.answers.waits!.items[0]!.stand = { is: 'ready', ...start('staging', 'dd') }
  company.move('waits')
  await expect(box('Offer delivery on Sundays?')).not.toBeChecked()
  await box('Order new paper').press('Space')
  await expect(all).toBeVisible()
  await rest(page)
  // The same words stand under the pointer, for other items.
  expect(await all.evaluate((one) => one.matches(':hover'))).toBe(true)
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.getByText('Nothing was sent: another button came here by itself.')).toBeVisible()
  expect(company.sent).toEqual([])
  await page.mouse.move(1, 1, { steps: 4 })
  await over()
  await page.mouse.down()
  await page.mouse.up()
  const items = [{ item: 2, mark: 'bb' }, { item: 3, mark: 'cc' }]
  await expect.poll(() => company.sent).toEqual([{ send: 'press_list', items }])
})

test('a list that stopped offers what its item allows, each way names the item, and none takes a press at once', async ({ company, page }, info) => {
  await page.clock.install({ time: new Date(AT) })
  three(company)
  await company.open('/#waits')
  const stopped = { is: 'stopped' as const, at: AT, item: 2 }
  const ways = several(page).locator('.here').getByRole('button')
  await expect(page.locator('#read')).toContainText('Read at')
  await page.clock.pauseAt(new Date('2026-05-04T11:01:00Z'))
  lists(company, pressed(stopped, done, { is: 'unanswered', at: AT, link: RUN }, listed))
  await expect(ways).toHaveText(['Skip this one, do the rest', 'Stop here, do none of the rest'])
  lists(company, pressed(stopped, done, { is: 'failed', at: AT, why: 'A check is red.', link: RUN, next: READY[2] }, listed))
  await expect(ways).toHaveText(['Try this one again', 'Skip this one, do the rest', 'Stop here, do none of the rest'])
  await expect(several(page).locator('.here')).toContainText('A check is red.')
  await expect(several(page).locator('.here')).toContainText('Networkproduction')
  await page.screenshot({ path: info.outputPath('stopped.png') })
  company.press = ({ send }) => pressed(send === 'end' ? { is: 'ended', at: AT } : { is: 'runs' }, done, listed, listed)
  await ways.first().click()
  expect(company.sent).toEqual([])
  await page.clock.runFor(500)
  await ways.first().dblclick()
  await expect(several(page)).toContainText('it is running')
  await page.clock.runFor(500)
  await several(page).getByRole('button', { name: 'Stop after this one' }).click()
  await expect(several(page)).toContainText('it has ended')
  lists(company, pressed({ is: 'stopped', at: '2026-05-04T11:30:00Z', item: 2 }, done, { is: 'unanswered', at: AT, link: RUN }, listed))
  await ways.first().click()
  await expect(several(page)).toContainText('it stopped')
  await page.clock.runFor(500)
  await ways.first().click()
  await expect(several(page)).toContainText('it is running')
  expect(company.sent).toEqual([
    { send: 'go_on', list: 4, press: { item: 2, mark: 'bb' } },
    { send: 'end', list: 4 },
    { send: 'skip', list: 4, item: 2 },
  ])
})

test('the focus on a way to go on never passes to one for something else', async ({ company, page }) => {
  await page.clock.install({ time: new Date(AT) })
  three(company)
  company.press = () => pressed({ is: 'runs' }, done, listed, listed)
  await company.open('/#waits')
  const failed = (next: Ready): Stand => ({ is: 'failed', at: AT, why: 'A check is red.', link: RUN, next })
  lists(company, pressed({ is: 'stopped', at: AT, item: 1 }, failed(READY[1]), listed, listed))
  const on = several(page).getByRole('button', { name: 'Try this one again' })
  await on.focus()
  lists(company, pressed({ is: 'stopped', at: AT, item: 3 }, done, done, failed(READY[3])))
  await expect(several(page).locator('.here')).toContainText('Networkbackup')
  await expect(on).not.toBeFocused()
  await page.keyboard.press('Space')
  expect(company.sent).toEqual([])
  await page.clock.fastForward(500)
  await on.click()
  await expect(several(page)).toContainText('it is running')
  expect(company.sent).toEqual([{ send: 'go_on', list: 4, press: { item: 3, mark: 'cc' } }])
})

test('without an answer the items say what started, and only what did not is offered again', async ({ company, page }) => {
  three(company)
  await company.open('/#waits')
  await several(page).getByLabel('All of them').check()
  const press = several(page).getByRole('button', { name: 'Do all 3' })
  await rest(page)
  await press.click()
  await expect(several(page)).toContainText('No answer came. What started stands here.')
  company.press = () => {
    company.answers.waits!.lists = [pressed({ is: 'runs' }, listed, listed, listed)]
    for (const item of company.answers.waits!.items) item.stand = listed
    return undefined
  }
  await rest(page)
  await press.click()
  await expect(several(page)).toContainText('0 of 3 done, it is running')
  await expect(several(page).getByRole('checkbox')).toHaveCount(0)
  expect(company.sent).toHaveLength(2)
})

test('what failed before says so where several are chosen', async ({ company, page }) => {
  three(company)
  const again = start('staging', 'dd')
  again.shown.failed = AT
  company.answers.waits!.items[0].stand = { is: 'ready', ...again }
  await company.open('/#waits')
  await several(page).getByLabel('All of them').check()
  await expect(several(page).locator('.chosen').filter({ hasText: 'The last try failed, ' })).toHaveCount(1)
  await expect(several(page).locator('.chosen').first()).toContainText('The last try failed, ')
})

test('a refused list says why, and what changed is chosen no longer', async ({ company, page }) => {
  three(company)
  company.press = () => {
    company.answers.waits!.items[1].stand = { is: 'ready', ...start('production', 'dd') }
    return { refused: 'item 2 has changed since it was read' }
  }
  await company.open('/#waits')
  await several(page).getByLabel('All of them').check()
  await several(page).getByRole('button', { name: 'Do all 3' }).click()
  await expect(several(page)).toContainText('Nothing was pressed: “Merge the calendar” has changed since it was read.')
  await expect(several(page).getByLabel('Merge the calendar')).not.toBeChecked()
  await expect(several(page).getByRole('button', { name: 'Do all 2' })).toBeEnabled()
  expect(company.sent).toHaveLength(1)
})

// Break: leave `.several` out of `SENDS` in main.js.
test('what is chosen stays when one answer fails, and is not sent from the old list', async ({ company, page }) => {
  three(company)
  await company.open('/#waits')
  await several(page).getByLabel('Order new paper').check()
  const answer = company.answers.waits
  delete company.answers.waits
  company.move('waits')
  await expect(page.locator('#lost')).toContainText('You see the last state.')
  await expect(several(page).getByLabel('Order new paper')).toBeChecked()
  // The old list sends nothing.
  const all = several(page).getByRole('button', { name: /^Do / })
  await expect(all).toHaveCSS('opacity', '0.35')
  await all.click()
  await all.press('Enter')
  await page.waitForTimeout(300)
  expect(company.sent).toEqual([])
  company.answers.waits = answer
  company.move('waits')
  await expect(several(page).getByLabel('Order new paper')).toBeChecked()
  await expect(several(page).getByRole('checkbox', { checked: true })).toHaveCount(1)
})

test('a long word in what is chosen stays inside a phone', async ({ company, page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  three(company)
  company.answers.waits!.items[1].what = 'Publish .github/workflows/publish_release_to_production.yml?'
  await company.open('/#waits')
  await several(page).getByLabel('All of them').check()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})
