import type { Locator } from '@playwright/test'
import { expect, test } from './open.js'

test('all that waits stands on one page, and one opens in full', async ({ company, page }, info) => {
  await company.open()
  await page.getByRole('link', { name: 'Waits for you' }).click()
  const list = page.getByRole('region', { name: 'Waits for you' })
  await expect(list.locator('summary')).toHaveText([
    'Offer delivery on Sundays?Garden shop',
    'Merge the calendarGarden shop',
    'Order new paper',
    'Which town comes second?Bus times',
  ])
  const open = list.locator('details[open]')
  await list.getByText('Offer delivery on Sundays?').click()
  await expect(open).toHaveCount(1)
  for (const text of [
    'One in five orders asks for a Sunday.',
    'It costs one more driver and brings more than that.',
    'The calendar opens Sundays from June.',
    'Sunday stays grey in the calendar.',
    'Close Sundays again; orders already placed are still driven.',
    'Garden shop, dev-1.',
    'Asked by lead-1 on',
    'We need it before June',
  ])
    await expect(open).toContainText(text)
  await expect(list).toContainText('1 more waits, hidden on this page.')
  await page.screenshot({ path: info.outputPath('waits.png'), fullPage: true })
  await page.goBack()
  await expect(page.getByRole('region', { name: 'Tasks' })).toBeVisible()
  await expect(page).toHaveURL('http://page.test/')
})

/** Break: hand `held` no items. */
test('a question that another one waits for names it', async ({ company, page }) => {
  const [asked, other] = company.answers.waits!.items
  asked.details!.holds = [{ wait: other.n }, { wait: 99 }]
  await company.open('/#waits/1')
  await expect(page.locator('#waits details[open]')).toContainText(`What waits for your answer“${other.what}”, another question.`)
})

/** Break: leave out what the answer ends, or what that decision kept for the owner. */
test('an answer that ends a decision says which', async ({ company, page }) => {
  const [asked] = company.answers.waits!.items
  const [first, second] = asked.details!.choices
  first.ends = { decision: { id: 'P-0007', settles: 'No delivery on Sundays.', keeps: 'each new delivery day' } }
  second.ends = 'earlier'
  await company.open('/#waits/1')
  const open = page.locator('#waits details[open]')
  await expect(open).toContainText('This ends a decision of yours: No delivery on Sundays. P-0007')
  await expect(open).toContainText('This ends an earlier decision.')
  await expect(open.getByText('This ends')).toHaveCount(2)
  await expect(open.getByText('no longer keeps')).toHaveText(['That decision then no longer keeps this for you: each new delivery day'])
})

/** Break: leave out why it came to the owner. */
test('a question that is the owner\'s to decide says why', async ({ company, page }) => {
  const [first, second] = company.answers.waits!.items.filter(({ details }) => details)
  first.details!.his = { decision: { id: 'P-0007', keeps: 'each new delivery day' } }
  second.details!.his = { topic: 'deploy' }
  await company.open('/#waits/1')
  const list = page.getByRole('region', { name: 'Waits for you' })
  await expect(list.getByText('A decision of yours keeps this for you: each new delivery day')).toBeVisible()
  await list.getByText(second.what).click()
  await expect(list.getByText('You decide on deploy.')).toBeVisible()
})

/** Breaks: leave out whose act it is; or say so before a whole sentence too. */
test('an act that is the owner\'s to do says what it is', async ({ company, page }) => {
  const [first, second] = company.answers.waits!.items.filter(({ details }) => details)
  first.details!.his = { act: 'merge a change of the contracts' }
  second.details!.his = { act: 'It changes src/pay.rs. That always needs your yes.' }
  await company.open('/#waits/1')
  const list = page.getByRole('region', { name: 'Waits for you' })
  await expect(list.getByText('This is yours to do: merge a change of the contracts')).toBeVisible()
  await list.getByText(second.what).click()
  await expect(list.getByText('It changes src/pay.rs. That always needs your yes.', { exact: true })).toBeVisible()
})

/** Break: put what is answered last. */
test('what is answered keeps its words and its place, and waits no more', async ({ company, page }, info) => {
  const [asked] = company.answers.waits!.items
  asked.answered = { at: '2026-05-04T10:00:00Z', words: 'Yes, from June.' }
  // The first answer to a question of a task ends it; this one can be changed.
  delete asked.question
  await company.open()
  await expect(page.locator('#count')).toHaveText(/^4things? wait/)
  await page.getByRole('link', { name: 'Waits for you' }).click()
  const list = page.getByRole('region', { name: 'Waits for you' })
  await expect(list.locator('details.ask > summary').first()).toHaveText('You said Yes, from June: Offer delivery on Sundays?Garden shop · answered')
  await list.getByText('Offer delivery on Sundays?').click()
  await expect(list.locator('details[open]')).toContainText('“Yes, from June.”')
  await expect(list.locator('details[open]').getByRole('button', { name: 'Change it' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('answered.png'), fullPage: true })
  // Written anew, it waits again.
  delete asked.answered
  await page.reload()
  await expect(page.locator('#count')).toHaveText(/^5/)
})

test('what could not be read is said, and a question without advice says so', async ({ company, page }) => {
  const waits = company.answers.waits!
  waits.unread = 2
  waits.blockers[0].recommend = null
  await company.open('/#waits/T-0002-B1')
  const list = page.getByRole('region', { name: 'Waits for you' })
  await expect(list).toContainText('1 more waits, hidden on this page. 2 tasks can’t be read, so more may wait.')
  await expect(list.locator('details[open]')).toContainText('We have no advice here')
  await expect(list.locator('details[open]')).toContainText('Asked by dev-1 on')
})

test('one opens at a time, and its steps link to GitHub alone', async ({ company, page }) => {
  company.answers.waits!.items[1].stand = null
  company.answers.waits!.items[1].details!.act.push('Not https://github.com.evil.example/acme')
  await company.open('/#waits')
  await page.getByText('Offer delivery on Sundays?').click()
  await page.getByText('Merge the calendar').click()
  const open = page.locator('#waits details[open]')
  await expect(open).toHaveCount(1)
  // The request's own line, then the button.
  await expect(open.getByRole('link')).toHaveText(['https://github.com/acme/site/pull/12', 'Merge acme/site/pull/12'])
  for (const link of await open.getByRole('link').all())
    await expect(link).toHaveAttribute('href', 'https://github.com/acme/site/pull/12')
})

test('a link opens the page that its words name', async ({ company, page }) => {
  company.answers.waits!.items[0].details!.act = [
    'https://github.com/acme/site/pull/12/../../../other/site/pull/12',
    'https://github.com/acme/site/pull/12/%2e%2e/13',
    'https://github.com/acme/site\\\\pull',
  ]
  await company.open('/#waits/1')
  const open = page.locator('#waits details[open]')
  await expect(open).toContainText('/../../../other/site/pull/12')
  await expect(open.getByRole('link')).toHaveCount(0)
})

test('marks around an address are not part of it', async ({ company, page }) => {
  const to = (n: number) => `https://github.com/acme/site/pull/${n}`
  company.answers.waits!.items[0].details!.act = [
    `Read \`${to(1)}\`.`,
    `Open "${to(2)}", then **${to(3)}**`,
    `See [this](${to(4)}): is it \u201c${to(5)}\u201d?`,
  ]
  await company.open('/#waits/1')
  const links = page.locator('#waits details[open]').getByRole('link')
  await expect(links).toHaveText([1, 2, 3, 4, 5].map((n) => `acme/site/pull/${n}`))
  for (const [at, link] of (await links.all()).entries()) await expect(link).toHaveAttribute('href', to(at + 1))
})

test('an address with a question opens it', async ({ company, page }) => {
  await company.open('/#waits/T-0002-B1')
  await expect(page.locator('#waits details[open]')).toContainText('We advise: the one by the sea')
})

test('a question off the list keeps its line and says so, and the open one and its focus stay', async ({ company, page }) => {
  await company.open('/#waits/2')
  const button = page.locator('#waits').getByRole('button', { name: 'Merge' })
  await button.focus()
  await expect(page.locator('#read')).toContainText('Read at')
  company.answers.waits!.items.shift()
  company.move('waits')
  await expect(page.locator('#waits .waits-line').first()).toContainText('It no longer waits for you.')
  await expect(page.locator('#waits details.ask')).toHaveCount(4)
  await expect(button).toBeFocused()
})

test('a link that leads elsewhere now is drawn anew', async ({ company, page }) => {
  const [, item] = company.answers.waits!.items
  item.link = undefined
  item.details!.act = ['Approve https://github.com/acme/site/actions/runs/5']
  await company.open('/#waits/2')
  const link = page.locator('#waits details[open] ol').getByRole('link')
  await expect(link).toHaveText('acme/site/actions/runs/5')
  await expect(page.locator('#read')).toContainText('Read at')
  item.details!.act = ['Approve https://github.com/acme/site/actions/runs/6']
  company.move('waits')
  await expect(link).toHaveAttribute('href', 'https://github.com/acme/site/actions/runs/6')
})

test('what is put off lies closed below, in no count, and comes back by itself', async ({ company, page }, info) => {
  await page.clock.install({ time: '2026-05-04T12:00:00Z' })
  const waits = company.answers.waits!
  const [sundays, , paper] = waits.items
  waits.items.splice(2, 1)
  waits.items.shift()
  waits.later = [
    { ...paper, until: '2026-05-04T14:00:00Z' },
    { ...sundays, until: '2026-05-05T09:00:00Z' },
  ]
  await company.open('/#waits')
  const list = page.locator('#waits')
  const later = list.locator('.later')
  await expect(page.locator('#count')).toContainText('3things wait for you')
  await expect(list.locator('.ask')).toHaveCount(2)
  await expect(later.locator('summary')).toHaveText(/^2 put off, the next comes back at \d\d:00$/)
  await expect(later.getByText('Order new paper')).toBeHidden()
  await later.locator('summary').click()
  await expect(later.locator('li strong')).toHaveText(['Order new paper', 'Offer delivery on Sundays?'])
  await page.screenshot({ path: info.outputPath('later.png'), fullPage: true })

  waits.items.push(paper)
  waits.later.shift()
  await page.clock.runFor(2 * 60 * 60_000)
  await expect(page.locator('#count')).toContainText('4things wait for you')
  await expect(later.locator('summary')).toHaveText(/^1 put off/)
  await expect(later).toHaveAttribute('open', '')
})

// Break: take `scroll-margin-top` away from the views, and the browser goes to the list, past the head of the page.
test('the view that an address names is opened with the head of the page', async ({ company, page }) => {
  await company.open('/#waits/1')
  await expect(page.locator('#waits details').first()).toBeVisible()
  await page.evaluate(() => { location.hash = 'waits' })
  await expect.poll(() => page.url()).toMatch(/#waits$/)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

/** Break: take a press in the list at once after its button moved. */
test('a tap on an answer sends nothing when the words above it grow and the merge moves under it', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T08:15:00Z' })
  await page.setViewportSize({ width: 390, height: 1600 })
  await company.open('/#waits/2')
  const open = page.locator('#waits details[open]')
  const merge = open.getByRole('button', { name: 'Merge', exact: true })
  await expect(merge).toBeVisible()
  const answer = (await open.getByRole('button', { name: 'Answer: no' }).boundingBox())!
  const point = { x: answer.x + 20, y: answer.y + answer.height / 2 }
  // The page's clock stands from here on, so a slow machine taps as soon as a fast one.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  // A line above is cut at two rows, so it is the open one itself that grows.
  const above = company.answers.waits!.items.find(({ n }) => n === 2)!.details!
  await expect(async () => {
    above.why += ' In each town that has a driver.'
    const grown = above.why
    company.move('waits')
    await expect.poll(async () => {
      await page.clock.runFor(20)
      return open.textContent()
    }, { intervals: [20] }).toContain(grown)
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.textContent, point)).toBe('Merge')
  }).toPass({ intervals: [1] })
  await page.mouse.click(point.x, point.y)
  await page.clock.runFor(100)
  await expect(merge).toBeVisible()
  expect(company.sent.filter(({ send }) => send === 'press' || send === 'ask')).toEqual([])
  // Once it has stood there for a moment it takes the press.
  await page.clock.runFor(600)
  await page.mouse.click(point.x, point.y)
  await expect.poll(() => company.sent.some(({ send }) => send === 'press')).toBe(true)
})

/** Breaks: let what only opens a form wait for its moment too; let an answer go out at once, or say nothing of the tap. */
for (const name of ['Another answer', 'Later'])
  test(`in the moment an item opens an answer takes no tap, and "${name}" takes it`, async ({ company, page }) => {
    await page.clock.install({ time: '2026-05-04T08:15:00Z' })
    await company.open('/#waits')
    // The first stands open from the start.
    const item = page.locator('#waits details').filter({ hasText: 'Merge the calendar' })
    await expect(item.locator('summary')).toBeVisible()
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    await item.locator('summary').click()
    await page.clock.runFor(50)
    const tap = async (button: Locator) => {
      await button.scrollIntoViewIfNeeded()
      const { x, y, width, height } = (await button.boundingBox())!
      await page.mouse.click(x + width / 2, y + height / 2)
    }
    const no = item.getByRole('button', { name: 'Answer: no' })
    // What moves has a clock of its own, which may have ended it before a look.
    await no.evaluate((button) => {
      const animate = button.animate.bind(button)
      button.animate = (...how) => {
        button.dataset.woke = ''
        return animate(...how)
      }
    })
    await tap(no)
    await expect(no).toHaveAttribute('data-woke')
    expect(company.sent.filter(({ send }) => send === 'ask')).toEqual([])
    await tap(item.getByRole('button', { name }))
    await page.clock.runFor(50)
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Not now' })).toBeVisible()
  })

/** Breaks: let a button that was not there before take a tap at once; remember one that has gone. */
test('a merge that comes into an open item, or back into it, takes no tap in its first moment', async ({ company, page }) => {
  await page.clock.install({ time: '2026-05-04T08:15:00Z' })
  const item = company.answers.waits!.items.find(({ n }) => n === 2)!
  const ready: typeof item.stand = item.stand
  const away: typeof ready = { is: 'listed', list: 1 }
  item.stand = away
  await company.open('/#waits/2')
  const open = page.locator('#waits details[open]')
  const merge = open.getByRole('button', { name: 'Merge', exact: true })
  await expect(open.getByRole('button', { name: 'Answer: no' })).toBeVisible()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const stands = async (stand: typeof ready, count: number) => {
    item.stand = stand
    company.move('waits')
    await expect.poll(async () => {
      await page.clock.runFor(20)
      return merge.count()
    }, { intervals: [20] }).toBe(count)
  }
  const tap = async () => {
    const { x, y, width, height } = (await merge.boundingBox())!
    await page.mouse.click(x + width / 2, y + height / 2)
    await page.clock.runFor(100)
  }
  const presses = () => company.sent.filter(({ send }) => send === 'press')
  await expect(merge).toHaveCount(0)
  await stands(ready, 1)
  await tap()
  expect(presses()).toEqual([])
  await page.clock.runFor(600)
  await stands(away, 0)
  await page.clock.runFor(600)
  await stands(ready, 1)
  await tap()
  expect(presses()).toEqual([])
  await page.clock.runFor(600)
  await tap()
  await expect.poll(presses).toHaveLength(1)
})

/** Breaks: take the safe area out of `main` in frame.css; take the low window out of the rule there that puts the red number in the head. */
test("on a phone's side no list lies under the camera, and the red number covers no answer", async ({ company, page, browserName }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  // Only Chromium can be told of a camera at the edge.
  const camera = browserName === 'chromium' ? 59 : 0
  if (camera) await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { left: camera, right: camera, bottom: 21 } })
  await company.open('/#waits')
  for (const view of ['waits', 'missed', 'priorities', 'merges', 'runs', 'ring', 'roles', 'disk']) {
    await page.evaluate((to) => (location.hash = to), view)
    const list = page.locator(`main > #${view}`)
    await expect(list).toBeVisible()
    const { x, width } = (await list.boundingBox())!
    expect(x, view).toBeGreaterThanOrEqual(camera)
    expect(x + width, view).toBeLessThanOrEqual(844 - camera)
  }
  await page.evaluate(() => (location.hash = 'waits'))
  const number = page.locator('#needs')
  await expect(number).toBeVisible()
  const [red, list] = [(await number.boundingBox())!, (await page.locator('#waits').boundingBox())!]
  expect(red.x + red.width).toBeLessThanOrEqual(844 - camera)
  expect(red.y + red.height).toBeLessThanOrEqual(list.y)
})
