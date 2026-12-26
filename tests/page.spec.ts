import { MOST, opening } from '../size.js'
import { expect, test } from './open.js'

const garden = /^Garden shop/

// Breaks: load the lists only by their own tabs; or offer the window of the space without one.
test('without 3D the first view has what waits and every task as lists', async ({ company, page }, info) => {
  await company.open()
  await expect(page.locator('#count')).toHaveText('5things wait for you')
  await expect(page.locator('#shape')).toHaveText('This browser draws no 3D, so what waits for you and the tasks stand here as lists; a task’s card has its chat.')
  await expect(page.locator('#waits').getByText('Offer delivery on Sundays?').first()).toBeVisible()
  await expect(page.locator('#priorities .name')).toHaveText(['Garden shop', 'Bus times', 'Recipe book', 'Old maps', 'Choir plan'])
  await expect(page.locator('#eye')).toBeHidden()
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
  await page.screenshot({ path: info.outputPath('tasks.png'), fullPage: true })
})

test('the card opens by a press, tells the task, and closes by "back"', async ({ company, page }, info) => {
  await page.clock.setFixedTime('2026-05-04T12:00:00Z')
  company.answers['page.deploys']!.deploys = []
  await company.open()
  await page.getByRole('button', { name: garden }).click()
  const card = page.getByRole('dialog', { name: 'Garden shop' })
  await expect(card).toContainText('18 of 25 pieces done')
  await expect(card.locator('.needs')).toContainText('Offer delivery on Sundays?')
  await expect(card.locator('.status')).toContainText('In work')
  await expect(card.locator('.status li')).toHaveText(['Days without deliverydev-1'])
  await page.screenshot({ path: info.outputPath('card.png') })
  await card.getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  await expect(card.locator('.page .mates li')).toHaveText([/^developer, dev-1Days without deliverysince [\d:]+, Calendar2 h 25 min$/, /^reviewer, rev-1Waits for a test runsince [\d:]+, has Seeds by weight, Basket1 h 52 min$/, 'developer, dev-2Freehas Seeds by weight, Basket'])
  await card.getByRole('button', { name: 'Back' }).click()
  await card.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await expect(card.locator('.prs').getByRole('link').first()).toHaveAttribute('href', 'https://github.com/acme/site/pull/12')
  await page.goBack()
  await expect(card.locator('.page')).toBeHidden()
  await page.goBack()
  await expect(card).toBeHidden()
  await expect(page).toHaveURL('http://page.test/')
})

test('the card opens and closes by the keyboard and gives the focus back', async ({ company, page }) => {
  await company.open()
  const task = page.getByRole('button', { name: garden })
  await task.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(task).toBeFocused()
})

test('an address with a task opens its card, and closing it stays on the page', async ({ company, page }) => {
  await company.open('/#task/T-0002')
  const card = page.getByRole('dialog', { name: 'Bus times' })
  await card.getByRole('button', { name: 'Close' }).click()
  await expect(card).toBeHidden()
  await expect(page).toHaveURL('http://page.test/')
})

test('markup in a text shows as text', async ({ company, page }) => {
  const title = '<img src=x onerror=alert(1)><b>Shop</b>'
  company.answers['page.tasks']!.tasks[0].title = title
  await company.open('/#task/T-0001')
  await expect(page.getByRole('dialog').getByRole('heading', { level: 2 })).toHaveText(title)
  await expect(page.locator('img')).toHaveCount(0)
})

test('a change reads only its part, and the open card and focus stay', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  const close = page.getByRole('dialog').getByRole('button', { name: 'Close' })
  await close.focus()
  await expect(page.locator('#read')).toContainText('Read at')
  company.reads()
  company.answers['page.tasks']!.tasks[0].filled = { done: 19, all: 25 }
  company.move('prs')
  await expect(page.getByRole('dialog')).toContainText('19 of 25 pieces done')
  await expect(close).toBeFocused()
  expect(company.reads()).toEqual(['page.tasks'])
})

test('nothing read before stays once what is hidden has changed', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  await expect(page.getByRole('dialog')).toBeVisible()
  company.answers = {}
  company.move('unnamed')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByText('Garden shop')).toHaveCount(0)
  await expect(page.locator('#priorities').getByText('The tasks can’t be read right now.')).toBeVisible()
})

test('a part without an answer says so and leaves the others', async ({ company, page }) => {
  delete company.answers['page.waits']
  await company.open()
  await expect(page.locator('#needs')).toBeHidden()
  await expect(page.locator('#count')).toHaveText('What waits for you can’t be read right now')
  await expect(page.getByRole('button', { name: garden })).toBeVisible()
})

test.describe('before the space is there', () => {
  test.use({ deep: true })

  // Break: leave the first view empty where the space's script does not come.
  test('a space that does not load leaves the lists and a way to load it again', async ({ company, page }) => {
    test.slow()
    company.missing = { file: 'space/systems.js', told: true }
    await company.open()
    await expect(page.locator('#shape')).toContainText('The space did not load', { timeout: 30_000 })
    await expect(page.locator('#priorities .name')).toHaveCount(5)
    company.missing = null
    await page.getByRole('button', { name: 'Load the page again' }).click()
    await expect(page.locator('.space-sky canvas')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('#priorities')).toBeHidden()
  })

  test('the page is small', async ({ company, page }) => {
    company.missing = { file: 'space/systems.js', told: false }
    await company.open()
    await expect(page.locator('#read')).toContainText('Read at')
    expect(company.bytes).toBeLessThan(MOST)
    expect(company.bytes, 'the count without a browser').toBe(await opening())
  })
})

test('a view loads its script when it is opened', async ({ company, page }) => {
  await company.open()
  await page.getByRole('button', { name: garden }).waitFor()
  const before = company.bytes
  await expect(page.locator('#ring > *')).toHaveCount(0)
  await page.getByRole('link', { name: 'Interactions' }).click()
  await page.locator('#ring aside').waitFor()
  expect(company.bytes).toBeGreaterThan(before)
})

for (const [name, file] of [['ring', 'ring/ring.js'], ['notes', 'notes.js']])
  test(`a view whose ${file} does not load says so, and the page can be loaded again`, async ({ company, page }) => {
    await company.open()
    await expect(page.locator('#read')).toContainText('Read at')
    await page.route(`**/${file}`, (route) => route.abort())
    await page.evaluate((name) => { location.hash = name }, name)
    const view = page.locator(`#${name}`)
    await expect(view).toContainText('This view did not load.')
    await expect(page.locator('#read')).toContainText('Read at')
    await page.unroute(`**/${file}`)
    await view.getByRole('button', { name: 'Load the page again' }).click()
    await expect(view.locator('h2, aside').first()).toBeVisible()
    await expect(view).not.toContainText('did not load')
  })

/** Break: draw the card without waiting for its buttons and forms. */
for (const file of ['card.js', 'press.js', 'say/ways.js'])
  test(`a card whose ${file} does not load says so on a ground of its own, and the page can be loaded again`, async ({ company, page }, info) => {
    // Its first view would load them for its own lists.
    await company.open('/#versions')
    await expect(page.locator('#read')).toContainText('Read at')
    await page.route(`**/${file}`, (route) => route.abort())
    await page.evaluate(() => { location.hash = 'task/T-0001' })
    const card = page.getByRole('dialog')
    await expect(card).toContainText('The card did not load.')
    await page.screenshot({ path: info.outputPath('failed.png') })
    const [ground, height, whole] = await card.locator('.failed').evaluate((it) => [getComputedStyle(it).backgroundColor, it.clientHeight, it.parentElement!.clientHeight])
    expect(ground).not.toBe('rgba(0, 0, 0, 0)')
    expect(height).toBe(whole)
    await page.unroute(`**/${file}`)
    await card.getByRole('button', { name: 'Load the page again' }).click()
    await expect(card).toContainText('18 of 25 pieces done')
  })

/** Break: let the steps in `page/card.css` take the press, and it opens nothing. */
test('a press on a step opens its tile', async ({ company, page }) => {
  const [task] = company.answers['page.tasks']!.tasks
  Object.assign(task, { orbit: 'now', paused: null, rows: [] })
  await company.open('/#task/T-0001')
  const card = page.locator('#card')
  await card.locator('.status .road .goes').click({ force: true })
  await expect(card.getByRole('button', { name: 'Pause it' })).toBeVisible()
})

test('the tasks are read at once for a first change, and together for what follows', async ({ company, page }) => {
  await page.clock.install()
  await company.open('/#waits')
  await expect(page.locator('#read')).toContainText('Read at')
  await page.evaluate(() => { location.hash = '#task/T-0001' })
  const card = page.getByRole('dialog')
  await card.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  const { prs } = company.answers['page.tasks']!.tasks[0]
  const read = () => company.reads().filter((name) => name === 'page.tasks').length
  read()
  prs[0].move = 'author'
  company.move('prs')
  await expect(card).toContainText('its author works on it')
  expect(read()).toBe(1)
  prs[0].move = 'merge'
  for (const who of ['1', '2', '3']) {
    company.answers['page.waits']!.items[0].what = `Question ${who}`
    company.move('store')
    await expect(page.locator('#waits')).toContainText(`Question ${who}`)
  }
  await expect(card).toContainText('its author works on it')
  expect(read()).toBe(0)
  await page.clock.runFor(10_000)
  await expect(card).toContainText('ready to merge')
  expect(read()).toBe(1)
})

test('behind another window the tasks wait longer, and end the wait when it comes to the front', async ({ company, page }) => {
  await page.clock.install()
  await page.addInitScript(() => { document.hasFocus = () => false })
  await company.open('/#task/T-0001')
  await expect(page.locator('#read')).toContainText('Read at')
  const card = page.getByRole('dialog')
  await card.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  const { prs } = company.answers['page.tasks']!.tasks[0]
  prs[0].move = 'author'
  company.move('prs')
  await expect(card).toContainText('its author works on it')
  prs[0].move = 'merge'
  company.reads()
  company.move('store')
  await expect.poll(() => company.reads()).toContain('page.waits')
  await page.clock.runFor(30_000)
  company.move('mail')
  const read: string[] = []
  await expect.poll(() => (read.push(...company.reads()), read)).toContain('msg.traffic')
  expect(read).not.toContain('page.tasks')
  await page.evaluate(() => {
    document.hasFocus = () => true
    dispatchEvent(new Event('focus'))
  })
  await expect(card).toContainText('ready to merge')
})

test('a move on a pull request reaches the card', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await card.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await expect(card).toContainText('ready to merge')
  company.answers['page.tasks']!.tasks[0].prs[0].move = 'author'
  company.move('prs')
  await expect(card).toContainText('its author works on it')
})

test('a new blocker to the owner is counted, though his list stands', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  const { blockers } = company.answers['page.waits']!
  blockers.push({ ...blockers[0], blocker: { task: 'T-0002', id: 'B2' } })
  company.move('store')
  await expect(page.locator('#count b')).toHaveText('6')
})

test('the finished pieces are read once their line is opened, and again when one more is done', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  await page.getByRole('button', { name: 'Open Pieces' }).click({ position: { x: 20, y: 12 } })
  const done = page.locator('#card .page details').filter({ has: page.locator('summary', { hasText: /^\d+ done$/ }) })
  await expect(done.locator('summary')).toHaveText('18 done')
  company.reads()
  await done.locator('summary').click()
  await expect(done.locator('li')).toHaveText(Array.from({ length: 18 }, (_, i) => `Part${i + 1}`))
  expect(company.queries['page.rows']).toBe('?task=T-0001')

  company.answers['page.tasks']!.tasks.find((task) => task.id === 'T-0001')!.filled!.done = 19
  company.answers['page.rows']!.rows[18].state = 'done'
  company.move('store')
  await expect(done.locator('summary')).toHaveText('19 done')
  await expect(done.locator('li').last()).toHaveText('Days without delivery')
})

test('a task shows its open pieces, and its id where the title may not be shown', async ({ company, page }) => {
  const [, , , maps] = company.answers['page.tasks']!.tasks
  maps.title = null
  maps.rows.push({ id: null, label: null, says: null, owners: [], taken: null, written: null, free_for: null, on_hold: 'the museum' })
  await company.open('/#task/T-0004')
  const card = page.getByRole('dialog', { name: 'T-0004' })
  await card.getByRole('button', { name: 'Open Pieces' }).click({ position: { x: 20, y: 12 } })
  await expect(card.locator('.pieces li')).toHaveText([
    'Sorted by yearfree for a developer',
    'Namesfree for a developer',
    'Paperfree for a developer',
    'A piece hidden on this pageon hold: the museum',
  ])
  await expect(page.locator('#unread')).toHaveText('1 task can’t be read whole: T-0006')
})

// Breaks: say only how many; name all of them.
test('what can’t be read whole has its name, and opens where it is on the list', async ({ company, page, isMobile }) => {
  Object.assign(company.answers['page.tasks']!, { unread: 2, unread_in: ['T-0077', 'T-0001'] })
  await company.open('/#merges')
  await expect(page.locator('#unread')).toHaveText('2 tasks can’t be read whole: T-0077, Garden shop')
  Object.assign(company.answers['page.tasks']!, { unread: 4, unread_in: ['T-0001', 'T-0002', 'T-0003', 'T-0004'] })
  company.move('unnamed')
  await expect(page.locator('#unread')).toHaveText('4 tasks can’t be read whole')
  Object.assign(company.answers['page.tasks']!, { unread: 1, unread_in: ['T-0001'] })
  company.move('unnamed')
  await expect(page.locator('#unread')).toHaveText('1 task can’t be read whole: Garden shop')
  if (isMobile) await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.locator('#unread').getByRole('link', { name: 'Garden shop' }).click()
  await expect(page.getByRole('dialog', { name: 'Garden shop' })).toBeVisible()
  await expect(page.locator('#under')).toBeHidden()
})

// Breaks: show the plan's text beside the name; draw the pieces anew closed; or let the deck scroll (`overflow: hidden`).
test('a piece shows its name and a sentence, and all that the plan says behind a press', async ({ company, page }, info) => {
  const [shop] = company.answers['page.tasks']!.tasks
  Object.assign(shop!.rows[0]!, { label: 'The cart keeps its goods', says: 'It reads the list first.' })
  const all = 'D8 The cart keeps its goods (for a week). It reads the list first. Then the till counts them, one after the other.'
  company.answers['page.rows']!.rows.find((row) => row.id === shop!.rows[0]!.id)!.text = all
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await card.getByRole('button', { name: 'Open Pieces' }).click({ position: { x: 20, y: 12 } })
  const piece = card.locator('.rows .pieces li').first()
  await expect(piece.locator('summary')).toHaveText('The cart keeps its goodsIt reads the list first.')
  await expect(piece.locator('p')).toBeHidden()
  await piece.locator('summary').click()
  await expect(piece.locator('p')).toHaveText(all)
  // Pressed while the page still opens, it moved the whole page off its place.
  expect(await card.locator('.deck').evaluate(({ scrollLeft, scrollTop }) => [scrollLeft, scrollTop])).toEqual([0, 0])
  await page.screenshot({ path: info.outputPath('piece.png') })
  shop!.rows[1]!.on_hold = 'the museum'
  company.move('store')
  await expect(card.locator('.rows .pieces')).toContainText('on hold: the museum')
  await expect(piece.locator('p')).toBeVisible()
})

// Break: open the status with the task's goal.
test('the status opens with how far the task is and whom it waits for', async ({ company, page }, info) => {
  const task = company.answers['page.tasks']!.tasks[3]!
  company.answers['page.deploys']!.deploys = []
  Object.assign(task, { goal: 'discovery only.', step: 'discovery', last: new Date().toISOString() })
  task.blockers = [{ id: 'B1', by: 'dev-1', what: 'The list of maps', to: 'dev-2', since: '2026-05-04T10:35:00Z' }]
  await company.open('/#task/T-0004')
  const card = page.getByRole('dialog')
  await expect(card.locator('.status .aim')).toHaveText('Being looked into, waits for dev-2')
  await page.screenshot({ path: info.outputPath('status.png') })
  await card.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await expect(card.locator('.page .goal')).toHaveText('discovery only.')
})

// Breaks, each in turn: let `quietSince` in page/card/status.js name the day from the first hour, or its date alone; leave `task.paused` or `working` out in page/card/status.js.
test('the card of a task in which nothing happened for a day says since when', async ({ company, page }) => {
  // A Thursday.
  await page.clock.setFixedTime('2026-05-07T12:00:00Z')
  const [task] = company.answers['page.tasks']!.tasks
  company.answers['page.deploys']!.deploys = []
  const { members } = company.answers['page.members']!
  const says = async (last: string, paused: string | null = null, state: (typeof members)[number]['state'] = 'idle') => {
    Object.assign(task!, { last, paused })
    for (const member of members) member.state = state
    await page.goto('about:blank')
    await company.open('/#task/T-0001')
    const aim = page.locator('#card .status .aim')
    await expect(aim).toContainText('Being built')
    if (state === 'working') await expect(page.locator('#card .status')).toContainText('In work')
    return aim.textContent()
  }
  expect(await says('2026-05-06T12:00:01Z')).toBe('Being built')
  expect(await says('2026-05-05T12:00:00Z')).toBe('Being built, quiet since Tuesday')
  expect(await says('2026-04-20T12:00:00Z')).toBe('Being built, quiet since 20 Apr')
  expect(await says('2026-05-05T12:00:00Z', '2026-05-05T12:00:00Z')).toBe('Being built')
  expect(await says('2026-05-05T12:00:00Z', null, 'working')).toBe('Being built')
})

test('a blocker stands on the card once, whoever it waits for', async ({ company, page }) => {
  const [, buses] = company.answers['page.tasks']!.tasks
  buses.blockers.push({ id: null, by: null, what: null, to: null, since: '2026-05-04T10:35:00Z' })
  buses.blockers.push({ id: 'B2', by: 'rev-1', what: 'The list of stops', to: 'dev-2', since: '2026-05-04T10:40:00Z' })
  await company.open('/#task/T-0002')
  const card = page.getByRole('dialog', { name: 'Bus times' })
  await expect(card.locator('.needs')).toContainText('Which town comes second?')
  await card.getByRole('button', { name: 'Open Status' }).click({ position: { x: 20, y: 12 } })
  await expect(card.locator('.page .pieces')).toHaveText('Hidden on this pageThe list of stopswaits for dev-2')
})

test('a page that is read further down stays there when an answer comes', async ({ company, page }) => {
  await page.setViewportSize({ width: 360, height: 320 })
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await expect(page.locator('#read')).toContainText('Read at')
  await card.getByRole('button', { name: 'Open Pieces' }).click({ position: { x: 20, y: 12 } })
  const inside = card.locator('.page .inside')
  await expect.poll(() => inside.evaluate((pieces) => { pieces.scrollTo(0, 100); return pieces.scrollTop })).toBe(100)
  company.answers['page.tasks']!.tasks[0].filled = { done: 19, all: 25 }
  company.move('store')
  await expect(card).toContainText('19 of 25 pieces done')
  expect(await inside.evaluate((pieces) => pieces.scrollTop)).toBe(100)
})

test('a page of the card goes back to its tile, and the next Escape closes the card', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  const opener = card.getByRole('button', { name: 'Open Your decisions' })
  // Each page takes one Escape, however many were open before it.
  for (const name of ['Status', 'Waits for you', 'Pieces']) {
    await card.getByRole('button', { name: `Open ${name}` }).press('Enter')
    await expect(card.locator('.page')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card.locator('.page')).toBeHidden()
  }
  await expect(card).toBeVisible()
  await opener.press('Enter')
  await expect(card.locator('.page')).toContainText('The shop opens in one country first.')
  await expect(card.getByRole('button', { name: 'Back' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(card.locator('.page')).toBeHidden()
  await expect(opener).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
})

// Breaks, in stage.js: open a page without a step; or let a `cancel` that cannot be stopped close the card.
test('back closes the open page of the card first, each time, and forward opens it again', async ({ company, page }) => {
  await company.open('/')
  await page.evaluate(() => history.pushState({ card: true }, '', '#task/T-0001'))
  await page.reload()
  const card = page.locator('#card')
  const opened = card.locator('.page')
  for (const name of ['Status', 'Pieces']) {
    await card.getByRole('button', { name: `Open ${name}` }).click()
    await expect(opened).toContainText(name)
    await page.goBack()
    await expect(opened).toBeHidden()
    await expect(card).toBeVisible()
  }
  await page.goForward()
  await expect(opened).toContainText('Pieces')
  await page.reload()
  await expect(opened).toContainText('Pieces')
  // Chrome on Android lets a page stop only the first `cancel`: from the second one on the window closes by itself.
  await card.evaluate((dialog: HTMLDialogElement) => {
    dialog.dispatchEvent(new Event('cancel', { cancelable: false }))
    dialog.close()
  })
  await expect(opened).toBeHidden()
  await expect(card).toBeVisible()
  await page.goBack()
  await expect(card).toBeHidden()
  await expect(page).toHaveURL(/\/$/)
})

// Break: push a step for each page in stage.js.
test('the chat opened from a page takes its place, and one step back shows the card', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  const card = page.locator('#card')
  await card.getByRole('button', { name: 'Open Status' }).click()
  await expect(card.locator('.page')).toContainText('Status')
  await card.getByRole('button', { name: /^Chat/ }).click()
  await expect(card.locator('.talk')).toBeVisible()
  await page.goBack()
  await expect(card.locator('.page')).toBeHidden()
  await expect(card).toBeVisible()
})

// Break: leave `leaving` out of what hears `cancel` in stage.js.
test('two quick steps back close the page and the card', async ({ company, page }) => {
  await company.open('/')
  await page.evaluate(() => history.pushState({ card: true }, '', '#task/T-0001'))
  await page.reload()
  const card = page.locator('#card')
  await card.getByRole('button', { name: 'Open Status' }).click()
  await expect(card.locator('.page')).toContainText('Status')
  // The second comes before the browser has gone the first one.
  await card.evaluate((dialog) => { for (let i = 0; i < 2; i++) dialog.dispatchEvent(new Event('cancel', { cancelable: true })) })
  await expect(card).toBeHidden()
  await expect(page).toHaveURL(/\/$/)
})

for (const [width, height] of [[390, 664], [360, 560], [1280, 800]]) {
  test(`the card is one screen at ${width} by ${height}, however long its texts are`, async ({ company, page }, info) => {
    await page.setViewportSize({ width, height })
    const [task] = company.answers['page.tasks']!.tasks
    const long = 'Seeds are sold by weight in every shop, and the bill names the day, the weight and the town they go to. '
    Object.assign(task, { title: long, goal: long })
    task.rows.forEach((row) => Object.assign(row, { label: long, owners: ['dev-1'] }))
    task.decisions = Array.from({ length: 9 }, (_, i) => ({ id: `P-000${i}`, day: '2026-05-04', text: long }))
    task.spec = { done: 100, building: 100, missing: 100 }
    const { items } = company.answers['page.waits']!
    const [, merge] = items
    company.answers['page.waits']!.items = [merge, ...items.filter((item) => item !== merge)]
    merge.what = long
    if (merge.stand?.is === 'ready') Object.assign(merge.stand.shown, { notes: [long, long, long] })
    await company.open('/#task/T-0001')
    const card = page.getByRole('dialog')
    // Where the letters are too wide for the whole question, the button that opens it stands in place of the merge.
    const press = card.locator('.needs :is(.press, .read)').filter({ visible: true })
    await expect(press).toHaveCount(1)
    await page.screenshot({ path: info.outputPath('long.png') })
    const outside = await card.evaluate((dialog) => {
      const whole = dialog.getBoundingClientRect()
      return [...dialog.querySelectorAll('.home > *, .needs :is(.press, .read)')]
        .filter((one) => one.checkVisibility())
        .filter((one) => {
          const { top, bottom, left, right } = one.getBoundingClientRect()
          return top < whole.top || bottom > whole.bottom || left < whole.left || right > whole.right
        })
        .map((one) => one.className)
    })
    expect(outside).toEqual([])
    const [button, tile] = await Promise.all([press.boundingBox(), card.locator('.needs').boundingBox()])
    expect(button!.y + button!.height).toBeLessThanOrEqual(tile!.y + tile!.height)
  })
}

for (const view of ['/', '/#waits', '/#roles']) {
  test(`on a phone the head is one row at ${view}, and its button unfolds the rest`, async ({ company, page, isMobile }) => {
    test.skip(!isMobile, 'a laptop has room for all of it')
    await company.open(view)
    await expect(page.locator('#count b')).toHaveText('5')
    const middles = await page.locator(':is(header > .switch, #count, #more):visible').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ top, height }) => Math.round(top + height / 2)))
    expect(middles).toHaveLength(3)
    expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(2)
    const stop = page.getByRole('button', { name: 'Stop all work' })
    await expect(stop).toBeHidden()
    await company.unfold()
    await expect(stop).toBeVisible()
    await expect(page.locator('#read')).toBeVisible()
  })
}

/** Breaks: say nothing while the pieces are read; put the note on a line of its own; let a fold be higher than a plain piece. */
test('the pieces say that more comes, and none moves when it is there', async ({ company, page }) => {
  let come = () => {}
  company.held['page.rows'] = new Promise((done) => { come = done })
  const task = company.answers['page.tasks']!.tasks[0]!
  // One piece alone says more than its name.
  for (const row of company.answers['page.rows']!.rows) row.text = row.label
  company.answers['page.rows']!.rows.find((row) => row.id === task.rows[0]!.id)!.text = 'All that the plan says of this piece, which is far more than its name.'
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await card.getByRole('button', { name: 'Open Pieces' }).click({ position: { x: 20, y: 12 } })
  const note = card.getByText('Reading what each one says…')
  await expect(note).toBeVisible()
  const lines = card.locator('.rows .pieces li')
  const places = () => lines.evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)))
  // While the page grows into its place, all in it is measured smaller.
  await card.locator('.page').evaluate((one) => Promise.all(one.getAnimations().map((each) => each.finished)))
  const before = await places()
  come()
  await expect(lines.first().locator('details')).toBeVisible()
  await expect(note).toBeHidden()
  expect(await places()).toEqual(before)
})

/** Break: leave the note away where no answer came. */
test('the pieces say when nobody told what each one says', async ({ company, page }) => {
  delete company.answers['page.rows']
  await company.open('/#task/T-0001')
  const card = page.getByRole('dialog')
  await card.getByRole('button', { name: 'Open Pieces' }).click({ position: { x: 20, y: 12 } })
  await expect(card).toContainText('What each one says can’t be read right now.')
})

/** Break: open the card only once its task is there. */
test('a card by its address says at once that it comes', async ({ company, page }) => {
  let come = () => {}
  company.held['page.tasks'] = new Promise((done) => { come = done })
  await company.open('/#task/T-0001')
  await expect(page.getByRole('dialog')).toContainText('Reading the task…')
  come()
  await expect(page.getByRole('dialog', { name: 'Garden shop' })).toBeVisible()
  await expect(page.getByText('Reading the task…')).toHaveCount(0)
})

/** Break: leave the card of a task that is not there open. */
test('an address of a task that is not there ends at the first view', async ({ company, page }) => {
  await company.open('/#task/T-9999')
  await expect(page.locator('#priorities .name').first()).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
})

/** Break: let the link stand as text in the red tile. */
test('the link that ends a question is as high as a finger, with its words on one line', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { items } = company.answers['page.waits']!
  items.splice(0, 1)
  // Nothing on the page does it, so the tile leads to GitHub.
  items[0]!.stand = null
  await company.open('/#task/T-0001')
  const link = page.locator('#card .needs .go')
  await expect(link).toBeVisible()
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  const beside = page.locator('#card .needs .go + .quiet')
  expect((await beside.boundingBox())!.height).toBeLessThan(30)
  await page.screenshot({ path: info.outputPath('go.png') })
})

/** Break: take the step of the page back while what waits is still read. */
test('after a reload the page of what waits stands again, however late the questions come', async ({ company, page }) => {
  await company.open('/#task/T-0001')
  const card = page.locator('#card')
  await card.getByRole('button', { name: 'Open Waits for you' }).click({ position: { x: 20, y: 12 } })
  await expect(card.getByRole('heading', { name: 'Waits for you' })).toBeVisible()
  let come = () => {}
  company.held['page.waits'] = new Promise<void>((done) => (come = done))
  await page.reload()
  await expect(card.getByRole('heading', { name: 'Garden shop' })).toBeVisible()
  come()
  await expect(card.getByRole('heading', { name: 'Waits for you' })).toBeVisible()
  await page.goBack()
  await expect(card.getByRole('heading', { name: 'Waits for you' })).toBeHidden()
  await expect(card.getByRole('heading', { name: 'Garden shop' })).toBeVisible()
})
