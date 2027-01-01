import { sample } from './answers.js'
import type { Company } from './open.js'
import { expect, rest, test } from './open.js'
import { SIGILS } from '../page/sigils.js'

const NOW = '2026-05-04T12:00:00Z'

test.beforeEach(({ page }) => page.clock.install({ time: NOW }))

/** Three on one task: one at work for 22 minutes, one that waits for it, one at rest. */
function three(company: Company) {
  const { answers } = company
  const [task, ...others] = answers.tasks!.tasks
  for (const other of others) other.rows = []
  answers['page.deploys']!.deploys = []
  answers.members!.members = [
    { name: 'dev-1', role: 'developer', state: 'working', since: '2026-05-04T11:30:00Z' },
    { name: 'dev-2', role: 'developer', state: 'idle', since: '2026-05-04T11:30:00Z' },
    { name: 'rev-1', role: 'reviewer', state: 'idle', since: '2026-05-04T11:30:00Z' },
  ]
  const owned = [['Calendar', 'dev-1'], ['Basket', 'dev-1'], ['Mail', 'dev-2'], ['Look', 'rev-1']] as const
  task.rows = owned.map(([id, name]) => ({ id, label: `${id}: a piece`, owners: [name], says: null, taken: null, written: null, free_for: null, on_hold: null }))
  const taken = { Calendar: '2026-05-04T09:00:00Z', Basket: '2026-05-04T11:38:00Z', Mail: null, Look: null }
  answers['page.rows']!.rows = owned.map(([id, name]) => ({ id, label: null, text: null, owners: [name], taken: taken[id], state: 'waiting', after: [], elsewhere: [], words: [] }))
  answers.asks = [{ id: 'M-0001', since: '2026-05-04T11:49:00Z', from: 'dev-2', to: 'dev-1', read: null, review: false, state: 'waiting', task: task.id }]
}

// Breaks: take the row that comes first for the one in hand; or leave who waits in the order of the plan.
test('the team is an emblem and a number for each kind, and its page says who has what and since when', async ({ company, page }, info) => {
  three(company)
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .team')
  await expect(tile.getByRole('img', { name: '2 developers, 1 reviewer' })).toHaveText('21')
  await expect(tile.locator('.what em')).toHaveText('3')
  await expect(tile.locator('.sigil')).toHaveCount(2)
  await page.screenshot({ path: info.outputPath('tile.png') })
  await tile.getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  const all = page.locator('#card .mates li')
  await expect(all).toHaveCount(3)
  await expect(all.nth(0)).toContainText('developer, dev-1Basket: a piece')
  await expect(all.nth(0)).toContainText('22 min')
  await page.clock.fastForward('02:00')
  await expect(all.nth(0)).toContainText('24 min')
  await expect(all.nth(1)).toHaveClass(/under/)
  await expect(all.nth(1)).toContainText('Waits for dev-1')
  await expect(all.nth(1)).toContainText('has Mail: a piece')
  await expect(all.nth(1)).toContainText('13 min')
  await expect(all.nth(2)).toContainText('reviewer, rev-1At rest')
  await page.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map((each) => each.finished)))
  await page.screenshot({ path: info.outputPath('team.png') })
})

// Break: say whom they wait for in place of the question, or since when they asked.
test('a member whom a question in their window holds up says so on the task, whomever they wait for', async ({ company, page }, info) => {
  three(company)
  company.answers.members!.members[1]!.state = 'stuck'
  await company.open('/#task/T-0001')
  await page.locator('#card .team').getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  const held = page.locator('#card .mates li').nth(1)
  await expect(held).toHaveText(/^developer, dev-2Waits for an answer in its own windowsince [\d:]+, has Mail: a piece30 min$/)
  await expect(held).not.toHaveClass(/under/)
  await page.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map((each) => each.finished)))
  await page.screenshot({ path: info.outputPath('stuck.png') })
})

// Breaks: sort who can't work before who is free; or draw the two alike.
test('on a task who waits, who is free and who can’t work are told apart, with what for and why', async ({ company, page }, info) => {
  three(company)
  const [ann, bo, rev] = company.answers.members!.members
  Object.assign(ann!, { state: 'idle', stands: { is: 'unable', why: 'off' } })
  Object.assign(bo!, { state: 'idle', stands: null })
  Object.assign(rev!, { state: 'idle', stands: { is: 'waits', for: 'merge', task: 'T-0001', row: null, whom: [], since: rev!.since } })
  await company.open('/#task/T-0001')
  await page.locator('#card .team').getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  const all = page.locator('#card .mates li')
  await expect(all.locator('b')).toHaveText(['Waits for a merge', 'Free', 'Switched off'])
  expect(await all.evaluateAll((some) => some.map((one) => one.className))).toEqual(['waits', 'rests', 'unable'])
  const [, free, unable] = await all.locator('.sigil').evaluateAll((some) => some.map((one) => Number(getComputedStyle(one).opacity)))
  expect(unable).toBeLessThan(free!)
  await page.locator('#card .page').evaluate((one) => Promise.all(one.getAnimations().map((each) => each.finished)))
  await page.screenshot({ path: info.outputPath('apart.png') })
})

// Breaks: draw a part before the names are due, keep the keys where the names come later, look an emblem up by a role's
// name, or send that name back.
test('a role reads as the company calls it, and what is sent keeps its key', async ({ company, page }) => {
  three(company)
  const { answers } = company
  answers.members!.members[1] = { name: 'manager', role: 'manager', state: 'idle', since: '2026-05-04T11:30:00Z' }
  for (const row of [...answers.tasks!.tasks[0]!.rows, ...answers['page.rows']!.rows]) row.owners = row.owners.map((name) => (name === 'dev-2' ? 'manager' : name))
  answers.asks![0]!.from = 'manager'
  Object.assign(answers['page.look']!, { names: { developer: 'cook', manager: 'chef' }, sigils: { developer: 'code', manager: 'crown' } })
  const look = Promise.withResolvers<void>()
  company.held['page.look'] = look.promise
  const roles = page.waitForResponse(/page\.stream\?.*roles/)
  await page.clock.install()
  await company.open('/#roles/developer')
  await roles
  // After one more answer the page has drawn what it draws of the first.
  await page.evaluate(() => fetch('/answers/page.decisions').then((answer) => answer.text()))
  const title = page.locator('#roles article h2').first()
  await expect(title).toHaveCount(0, { timeout: 1 })
  await page.clock.runFor(2_000)
  await expect(title).toHaveText('Developer')
  look.resolve()
  await expect(title).toHaveText('cook')
  await expect(page.getByRole('navigation', { name: 'Roles' }).getByRole('link').filter({ hasText: 'cook' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Add one cook' }).click()
  const form = page.locator('dialog.say')
  await expect(form.getByRole('heading')).toHaveText('cook')
  await expect(form).toContainText('The chef does it.')
  await form.getByRole('button', { name: 'Close' }).click()

  await company.open('/#task/T-0001')
  const tile = page.locator('#card .team')
  await expect(tile.getByRole('img', { name: '1 chef, 1 cook, 1 reviewer' })).toBeVisible()
  await expect(tile.locator('.sigil')).toHaveCount(2)
  await tile.getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  const all = page.locator('#card .mates li')
  await expect(all.nth(0)).toContainText('cook, dev-1')
  await expect(all.nth(1)).toContainText('chef, chefWaits for dev-1')

  await company.open('/#ring')
  const ring = page.getByRole('region', { name: 'Interactions' })
  await ring.getByRole('button', { name: 'chef' }).click()
  await expect(ring.locator('.told')).toContainText('chef chef')

  await company.open('/#task/T-0001')
  await page.locator('#card').getByRole('button', { name: 'Open Status' }).click()
  await page.locator('#card').getByRole('button', { name: 'Write to a member' }).click()
  await expect(form).toContainText('The chef gets a copy.')
  await form.getByRole('combobox').selectOption({ label: 'chef' })
  await form.getByLabel('Your line').fill('Bring the menu')
  await form.getByRole('button', { name: 'Send' }).click()
  await expect.poll(() => company.sent.map((sent) => (sent.send === 'ask' ? sent.word : null))).toContainEqual({ says: 'line', to: 'manager', text: 'Bring the menu' })
})

// Break: read the plan when the card opens alone.
test('a row that is taken while the card is open counts from then', async ({ company, page }) => {
  three(company)
  await company.open('/#task/T-0001')
  await page.locator('#card .team').getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  const first = page.locator('#card .mates li').first()
  await expect(first).toContainText('22 min')
  company.answers['page.rows']!.rows[0]!.taken = '2026-05-04T11:57:00Z'
  company.move('store')
  await expect(first).toContainText('Calendar: a piece')
  await expect(first).toContainText('3 min')
})

// Break: keep the times of the task that was shown before.
test('a piece has no time of another task whose piece has its name', async ({ company, page }) => {
  three(company)
  const [task, other] = company.answers.tasks!.tasks
  task.rows = task.rows.filter(({ id }) => id !== 'Mail')
  other!.rows = [{ id: 'Basket', label: 'Stops: a piece', owners: ['dev-2'], says: null, taken: null, written: null, free_for: null, on_hold: null }]
  company.answers.members!.members[1]!.state = 'working'
  await company.open('/#task/T-0001')
  const open = page.locator('#card .team').getByRole('button', { name: 'Open Team' })
  await open.click({ position: { x: 20, y: 12 } })
  const first = page.locator('#card .mates li').first()
  await expect(first).toContainText('22 min')
  company.answers['page.rows'] = undefined
  await page.evaluate(() => { location.hash = '#task/T-0002' })
  await open.click({ position: { x: 20, y: 12 } })
  await expect(first).toContainText('Stops: a piece')
  await expect(first).not.toContainText('min')
})

// Breaks: name the piece all the same; or say days in hours.
test('one with pieces of two tasks is at work on nobody knows which, and a long time is said in days', async ({ company, page }) => {
  three(company)
  const { answers } = company
  const [, other] = answers.tasks!.tasks
  other!.rows = [{ id: 'Stops', label: null, owners: ['dev-1'], says: null, taken: null, written: null, free_for: null, on_hold: null }]
  answers.asks = []
  answers.members!.members[1]!.state = 'working'
  answers['page.rows']!.rows[2]!.taken = '2026-04-27T05:00:00Z'
  await company.open('/#task/T-0001')
  await page.locator('#card .team').getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  const all = page.locator('#card .mates li')
  await expect(all.nth(0)).toContainText(/Mail: a piece.*7 days$/)
  await expect(all.nth(1)).toHaveText('developer, dev-1At workhas Basket: a piece')
})

test('a kind without an emblem has its name, and so have those that nobody knows', async ({ company, page }) => {
  three(company)
  company.answers['page.look']!.sigils = {}
  company.answers.members!.members.pop()
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .team')
  await expect(tile.getByRole('img', { name: '2 developers, 1 not known here' })).toHaveText('developer2not known1')
  await expect(tile.locator('.sigil')).toHaveCount(0)
})

// Break: leave each emblem as large as beside few.
test('eleven kinds stand whole on the smallest phone', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 360, height: 560 })
  const { answers } = company
  const roles = Object.keys(SIGILS)
  answers['page.look']!.sigils = Object.fromEntries(roles.map((name) => [name, name]))
  answers.members!.members = roles.flatMap((role, i) => Array.from({ length: i ? 1 : 12 }, (_, n) => ({ name: `${role}-${n}`, role, state: 'idle' as const, since: NOW })))
  answers.tasks!.tasks[0].rows = answers.members!.members.map(({ name }) => ({ id: name, label: null, owners: [name], says: null, taken: null, written: null, free_for: null, on_hold: null }))
  await company.open('/#task/T-0001')
  const tile = page.locator('#card .team')
  await expect(tile.locator('.sigil')).toHaveCount(11)
  await page.screenshot({ path: info.outputPath('eleven.png') })
  for (const one of await tile.locator('.kinds > span').all()) await expect(one).toBeInViewport({ ratio: 0.95 })
})

// Breaks: take the rows' one height away, or let what they stand in be as high as the tile.
for (const [width, height, named] of [[360, 560, 0], [393, 659, 4]] as const) {
  test(`at ${width} by ${height} no line of the team is cut, with and without emblems`, async ({ company, page }, info) => {
    await page.setViewportSize({ width, height })
    const { answers } = company
    const roles = Object.keys(SIGILS)
    answers.members!.members = roles.map((role) => ({ name: `${role}-1`, role, state: 'idle' as const, since: NOW }))
    for (const emblems of [true, false]) {
      answers['page.look']!.sigils = emblems ? Object.fromEntries(roles.map((name) => [name, name])) : {}
      for (const many of [1, 2, 3, 4, 5, 6, 11]) {
        answers.tasks!.tasks[0].rows = roles.slice(0, many).map((role) => ({ id: role, label: null, owners: [`${role}-1`], says: null, taken: null, written: null, free_for: null, on_hold: null }))
        await page.goto('about:blank')
        await company.open('/#task/T-0001')
        const kinds = page.locator('#card .team .kinds')
        await expect(kinds.locator('> span')).toHaveCount(many)
        const [whole, cut] = await kinds.evaluate((all) => {
          const bottom = Math.min(all.getBoundingClientRect().bottom, all.closest('.body')!.getBoundingClientRect().bottom)
          const lines = [...all.children].map((one) => one.getBoundingClientRect())
          const whole = lines.filter((line) => line.bottom <= bottom + 1).length
          return [whole, lines.filter((line) => line.top < bottom - 1).length - whole]
        })
        expect(cut, `${many} kinds`).toBe(0)
        expect(whole, `${many} kinds`).toBeGreaterThanOrEqual(emblems ? many : Math.max(1, Math.min(many, named)))
        if (many === 4) await page.screenshot({ path: info.outputPath(`team-${emblems}.png`) })
      }
    }
  })
}

// Break: take `calm` off the card only after `draw` in first.js.
test('the team keeps its lines from the first moment that a question stands on an open card', async ({ company, page }) => {
  await page.setViewportSize({ width: 360, height: 560 })
  const { answers } = company
  const roles = Object.keys(SIGILS).slice(0, 6)
  answers['page.look']!.sigils = Object.fromEntries(roles.map((name) => [name, name]))
  answers.members!.members = roles.map((role) => ({ name: `${role}-1`, role, state: 'idle' as const, since: NOW }))
  answers.tasks!.tasks[0].rows = roles.map((role) => ({ id: role, label: null, owners: [`${role}-1`], says: null, taken: null, written: null, free_for: null, on_hold: null }))
  const { promise, resolve } = Promise.withResolvers<void>()
  company.held.waits = promise
  await company.open('/#task/T-0001')
  const team = page.locator('#card .team')
  await expect(team.locator('.kinds > span')).toHaveCount(6)
  const needs = page.locator('#card .needs')
  await expect(needs).toBeHidden()
  // It hears of the change before the browser measures or draws it.
  const first = await team.evaluateHandle((tile) => {
    const seen = { high: 0 }
    const needs = document.querySelector<HTMLElement>('#card .needs')!
    new MutationObserver((_, all) => {
      if (needs.hidden) return
      seen.high = tile.getBoundingClientRect().height
      all.disconnect()
    }).observe(needs, { attributes: true })
    return seen
  })
  resolve()
  await expect(needs).toBeVisible()
  await rest(page)
  const high = (await team.boundingBox())!.height
  expect(high).toBeGreaterThan(60)
  expect(await first.evaluate(({ high }) => high)).toBeCloseTo(high, 0)
})

// Break: give the last row of the wide card one height, whatever it holds.
for (const width of [1280, 700]) {
  test(`eight kinds and what is done stand whole at ${width} by 800`, async ({ company, page }, info) => {
    await page.setViewportSize({ width, height: 800 })
    const { answers } = company
    const roles = Object.keys(SIGILS).slice(0, 8)
    answers['page.look']!.sigils = Object.fromEntries(roles.map((name) => [name, name]))
    answers.members!.members = roles.flatMap((role, i) => Array.from({ length: i ? 2 : 12 }, (_, n) => ({ name: `${role}-${n}`, role, state: 'idle' as const, since: NOW })))
    answers.tasks!.tasks[0].rows = answers.members!.members.map(({ name }) => ({ id: name, label: null, owners: [name], says: null, taken: null, written: null, free_for: null, on_hold: null }))
    await company.open('/#task/T-0001')
    await expect(page.locator('#card .team .sigil')).toHaveCount(8)
    await page.screenshot({ path: info.outputPath('eight.png') })
    for (const one of await page.locator('#card .team .kinds > span, #card .parts .body > *').all()) await expect(one).toBeInViewport({ ratio: 0.95 })
  })
}

// Breaks: go by the turn alone; leave out for what a member waits; say "Free" of who has a piece; or leave out who reviews.
test('a task that somebody has is in work between two turns too, with who has it and what they wait for', async ({ company, page }, info) => {
  three(company)
  const { answers } = company
  const [task] = answers.tasks!.tasks
  const [dev, two, rev] = answers.members!.members
  const since = '2026-05-04T11:30:00Z'
  const status = page.locator('#card .status')
  const people = page.locator('#card .mates li')
  const says = async (now: string, lines: string[]) => {
    await page.goto('about:blank')
    await company.open('/#task/T-0001')
    await expect(status.locator('.now')).toHaveText(now)
    await expect(status.locator('.some li')).toHaveText(lines)
  }
  answers.asks = []
  Object.assign(answers.waits!, { items: [], blockers: [] })
  for (const one of [dev!, two!, rev!]) Object.assign(one, { state: 'idle', stands: null, holds: null })
  task.rows = task.rows.filter(({ id }) => id !== 'Look')
  await says('Nobody works on it now', [])

  dev!.holds = { action: 'Basket', task: task.id, row: 'Basket', waits: null }
  await says('In work', ['Basket: a piecedev-1'])
  dev!.stands = { is: 'waits', for: 'run', task: task.id, row: 'Basket', whom: [], since }
  await says('In work', ['Basket: a piecedev-1, waits for a test run'])
  await page.screenshot({ path: info.outputPath('waits.png') })
  const { items } = structuredClone(sample().waits!)
  answers.waits!.items = items.slice(0, 1)
  await says('Waits for you', ['Basket: a piecedev-1, waits for a test run'])
  answers.waits!.items = []
  // What they took before is theirs still.
  task.rows.find(({ id }) => id === 'Calendar')!.taken = since
  Object.assign(dev!, { stands: null, holds: { ...dev!.holds, waits: 'its review' } })
  await says('In work', ['Calendar: a piecedev-1, has something else in hand', 'Basket: a piecedev-1, waits for its review'])
  dev!.stands = { is: 'unable', why: 'limit' }
  await says('In work', ['Calendar: a piecedev-1, out of usage', 'Basket: a piecedev-1, out of usage'])

  // What one piece waits for is not told of another.
  for (const id of ['Calendar', 'Basket']) task.rows.find((row) => row.id === id)!.taken = since
  Object.assign(dev!, { holds: null, stands: { is: 'waits', for: 'review', task: task.id, row: 'Calendar', whom: [], since } })
  await says('In work', ['Calendar: a piecedev-1, waits for a review', 'Basket: a piecedev-1, waits for a review for Calendar'])
  const light = status.locator(':scope > .runs')
  await expect(light).toBeHidden()
  // At work on another task, they leave what waits for the owner in its place, and the team says the same.
  Object.assign(dev!, { state: 'working', stands: null, holds: { action: 'Stops', task: 'T-0002', row: 'Stops', waits: null } })
  answers.waits!.items = items.slice(0, 1)
  await says('Waits for you', ['Calendar: a piecedev-1, has something else in hand', 'Basket: a piecedev-1, has something else in hand'])
  await expect(light).toBeHidden()
  await page.locator('#card .team').getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  await expect(people.first().locator('b')).toHaveText('Has something else in hand')
  dev!.holds = { action: 'Basket', task: task.id, row: 'Basket', waits: null }
  await says('In work', ['Calendar: a piecedev-1, has something else in hand', 'Basket: a piecedev-1'])
  await expect(light).toBeVisible()
  answers.waits!.items = []
  // Of an owner who is not among the members nothing is known but that they have it.
  answers.members!.members = [two!, rev!]
  await says('In work', ['Calendar: a piecedev-1, not known here', 'Basket: a piecedev-1, not known here'])
  await expect(light).toBeHidden()
  answers.members!.members = [dev!, two!, rev!]
  // A piece on hold is nobody's work.
  Object.assign(dev!, { state: 'idle', holds: null })
  for (const row of task.rows) Object.assign(row, { on_hold: row.taken && 'until spring' })
  await says('Nobody works on it now', [])

  for (const row of task.rows) Object.assign(row, { on_hold: null, taken: null })
  Object.assign(dev!, { stands: null, holds: null })
  rev!.holds = { action: 'review of site#12', task: task.id, row: null, waits: null }
  await says('In work', ['review of site#12rev-1'])
  await expect(page.locator('#card .team').getByRole('img', { name: '2 developers, 1 reviewer' })).toBeVisible()
  await page.locator('#card .team').getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  await expect(people.first()).toHaveText('reviewer, rev-1review of site#12')
  // At work on another task, they are not at work on this one.
  rev!.holds = null
  Object.assign(dev!, { state: 'working', holds: { action: 'Stops', task: 'T-0002', row: 'Stops', waits: null } })
  await says('Nobody works on it now', [])
})

// Break: go by when each piece was taken, whatever the chat holds.
test('of one with several pieces a task names the one in their chat', async ({ company, page }) => {
  three(company)
  const [task] = company.answers.tasks!.tasks
  company.answers.members!.members[0]!.holds = { action: 'Calendar', task: task.id, row: 'Calendar', waits: null }
  await company.open('/#task/T-0001')
  await page.locator('#card .team').getByRole('button', { name: 'Open Team' }).click({ position: { x: 20, y: 12 } })
  await expect(page.locator('#card .mates li').nth(0)).toContainText('developer, dev-1Calendar: a piece')
})
