import type { Page } from '@playwright/test'
import type { Merges } from '../page/answers.js'
import { type Company, expect, rest, test } from './open.js'

const view = (page: Page) => page.getByRole('region', { name: 'Merges' })
const button = (page: Page, name: string) => view(page).getByRole('button', { name })
/** Has the company answer `change` in place of what the sample says. */
const says = (company: Company, change: Partial<Merges>) => Object.assign(company.answers.merges!, change)
const at = '2026-05-04T09:00:00Z'

test('it says how merging by itself stands and what is on hold', async ({ company, page }, info) => {
  says(company, { hidden: 1 })
  company.answers.merges!.holds[0]!.pr.size = { files: 4, added: 23, removed: 1 }
  await company.open('/#merges')
  await expect(view(page).getByRole('heading').first()).toHaveText('Finished pull requests merge by themselves')
  await expect(view(page)).toContainText('Checks passed, every review in, nothing on hold.')
  await expect(view(page)).toContainText('It works for site.')
  await expect(view(page)).toContainText('lead-1 turned it on, ')
  await expect(view(page).getByRole('heading', { name: 'On hold: 3' })).toBeVisible()
  const held = view(page).getByRole('listitem').first()
  await expect(held.locator('strong')).toHaveText('Print the menu for summer')
  await expect(held.locator('.request')).toHaveText('https://github.com/acme/site/pull/314 files, +23 −1')
  await expect(held.locator('.request a')).toHaveAttribute('href', 'https://github.com/acme/site/pull/31')
  await expect(held).toContainText('The menu shows last year\'s prices.')
  await expect(held).toContainText('Put on hold by dev-1, ')
  await expect(view(page)).toContainText('1 of them hidden on this page')
  await expect(view(page).getByRole('heading', { name: 'Merges by itself, last 7 days' })).toBeVisible()
  const merged = view(page).getByRole('listitem').filter({ hasText: 'Merged ' })
  await expect(merged).toContainText(' by acme-merger: the commit.')
  const commit = merged.getByRole('link', { name: 'the commit' })
  await expect(commit).toHaveAttribute('href', `https://github.com/acme/site/commit/${'5'.repeat(40)}`)
  await expect(commit).toHaveAttribute('title', '5'.repeat(40))
  await expect(merged).toContainText('Approved by rev-1 and lead-1')
  await expect(view(page)).toContainText('Didn’t merge, ')
  await expect(view(page)).toContainText('GitHub asks for one more approval.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({ path: info.outputPath('merges.png'), fullPage: true })
})

// Breaks: draw the list once the titles are there; drop a title when the next read fails; or leave a request without a
// title without a link.
test('the list never waits for the titles, and keeps them when a read fails', async ({ company, page }) => {
  const told = Promise.withResolvers<void>()
  company.held['page.merge_titles'] = told.promise
  await company.open('/#merges')
  const held = view(page).getByRole('listitem').first()
  await expect(held.getByRole('link', { name: 'site/pull/31' })).toBeVisible()
  await expect(held).toContainText('Put on hold by dev-1, ')
  told.resolve()
  const titled = view(page).getByText('Print the menu for summer')
  await expect(titled).toBeVisible()
  await expect(view(page).getByRole('link', { name: 'site/pull/34' })).toBeVisible()
  delete company.answers['page.merge_titles']
  says(company, { hidden: 1 })
  const failed = page.waitForResponse('**/answers/page.merge_titles')
  company.move('prs')
  expect((await failed).status()).toBe(503)
  await expect(view(page).getByRole('heading', { name: 'On hold: 3' })).toBeVisible()
  await expect(titled).toBeVisible()
})

// Break: keep the titles whatever the page forgets.
test('a title goes once what may be shown has changed', async ({ company, page }) => {
  await company.open('/#merges')
  const titled = view(page).getByText('Print the menu for summer')
  await expect(titled).toBeVisible()
  delete company.answers['page.merge_titles']
  company.move('unnamed')
  await expect(view(page).getByRole('link', { name: 'site/pull/31' })).toBeVisible()
  await expect(titled).toHaveCount(0)
})

// Break: keep a gap only below a text or a list, and two headings stick together.
test('the list of merges stands apart, and counts what it leaves out', async ({ company, page }) => {
  says(company, { holds: [], merged_more: 3 })
  await company.open('/#merges')
  await expect(view(page)).toContainText('3 more merged; ask the manager.')
  const above = await view(page).getByRole('heading', { name: 'Nothing is on hold' }).boundingBox()
  const below = await view(page).getByRole('heading', { name: 'Merges by itself, last 7 days' }).boundingBox()
  expect(below!.y - above!.y - above!.height).toBeGreaterThan(20)
})

// Break: head an empty list.
test('where nothing merged by itself it says nothing of it', async ({ company, page }) => {
  says(company, { merged: [] })
  await company.open('/#merges')
  await expect(view(page).getByRole('heading', { name: 'On hold: 2' })).toBeVisible()
  await expect(view(page)).not.toContainText('Merges by itself')
  says(company, { merged_hidden: 2 })
  company.move('prs')
  await expect(view(page)).toContainText('2 more hidden on this page')
})

// Break: say who switched it only while it is on.
test('while it is off it says who ended it, or that nobody ever began', async ({ company, page }) => {
  const off = (by: NonNullable<Merges['switched']>['by']) => ({ switched: { to: 'off' as const, by, at } })
  says(company, off('owner'))
  await company.open('/#merges')
  await expect(view(page).getByRole('heading').first()).toHaveText('Nothing merges by itself')
  await expect(view(page)).toContainText('You turned it off, ')
  await expect(view(page)).not.toContainText('A person or a member merges each one.')
  says(company, off({ co: { owner: 'acme', repo: 'site', number: 31 } }))
  company.move('prs')
  await expect(view(page)).toContainText('It turned itself off, ')
  const ended = view(page).getByText('a merge ended differently than planned').getByRole('link')
  await expect(ended).toHaveAttribute('href', 'https://github.com/acme/site/pull/31')
  says(company, off({ co: null }))
  company.move('prs')
  await expect(view(page)).toContainText('than planned: one that is hidden on this page.')
  says(company, { switched: null })
  company.move('prs')
  await expect(view(page)).toContainText('A person or a member merges each one.')
})

// Breaks: hide the button that ends it with the settings; or show the one that begins it where it would do nothing.
test('it can end whatever the settings say, and begins only where a repository is set up', async ({ company, page }) => {
  says(company, { repos: null })
  await company.open('/#merges')
  await expect(view(page)).toContainText('Which repositories it works for can’t be read now.')
  await expect(button(page, 'Stop merging by itself')).toBeEnabled()
  says(company, { switched: null, repos: [] })
  company.move('prs')
  await expect(view(page)).toContainText('No repository is set up for it.')
  await expect(view(page).getByRole('button')).toHaveCount(0)
})

// Break: send the press that begins it without the passkey's word.
test('a press acts at once, and only the one that begins it asks for the passkey', async ({ company, page }) => {
  company.press = (sent) => {
    if (sent.send !== 'self_merge') return
    says(company, { switched: { to: sent.switch, by: 'owner', at } })
    company.move('store')
    return { self_merge: sent.switch }
  }
  await company.open('/#merges')
  await rest(page)
  await button(page, 'Stop merging by itself').click()
  await expect(view(page)).toContainText('You turned it off, ')
  await expect.poll(() => company.challenged).toEqual([{ send: 'self_merge', switch: 'on' }])
  await rest(page)
  await button(page, 'Let finished pull requests merge by themselves').click()
  await expect(view(page)).toContainText('You turned it on, ')
  expect(company.sent).toEqual([{ send: 'self_merge', switch: 'off' }, { send: 'self_merge', switch: 'on' }])

  company.press = () => ({ refused: 'it did not switch' })
  await rest(page)
  await button(page, 'Stop merging by itself').click()
  await expect(view(page)).toContainText('Nothing changed: it did not switch')
  await expect(button(page, 'Stop merging by itself')).toBeEnabled()
})

// Break: say nothing until the answer is there.
test('both switches say at once that the press is on its way', async ({ company, page }) => {
  const sent = 'Sent. Waiting for the answer…'
  await company.open('/#merges')
  for (const [name, to] of [['Stop merging by itself', 'off'], ['Let finished pull requests merge by themselves', 'on']] as const) {
    const answer = Promise.withResolvers<void>()
    company.press = async () => {
      await answer.promise
      says(company, { switched: { to, by: 'owner', at } })
      company.move('store')
      return { self_merge: to }
    }
    await rest(page)
    await button(page, name).click()
    await expect(view(page)).toContainText(sent)
    await expect(button(page, name)).toBeDisabled()
    answer.resolve()
    await expect(view(page)).toContainText(`You turned it ${to}, `)
    await expect(view(page)).not.toContainText(sent)
  }
})

// Break: keep the line until the next press.
test('what it says of a press goes once the switch moved', async ({ company, page }) => {
  company.press = () => ({ refused: 'it did not switch' })
  await company.open('/#merges')
  await rest(page)
  await button(page, 'Stop merging by itself').click()
  await expect(view(page)).toContainText('Nothing changed: ')
  company.move('prs')
  await expect(view(page)).toContainText('Nothing changed: ')
  says(company, { switched: { to: 'off', by: 'owner', at } })
  company.move('prs')
  await expect(view(page)).toContainText('You turned it off, ')
  await expect(view(page)).not.toContainText('Nothing changed: ')
})

// Break: leave the bar where it stands, and the open view's name is cut on a machine with wide letters.
test('the bar shows the whole name of the open view with wide letters too', async ({ company, page }) => {
  await page.addInitScript(() => {
    const wide = new CSSStyleSheet()
    wide.replaceSync('.switch a { letter-spacing: 0.1em; }')
    document.adoptedStyleSheets = [wide]
  })
  await company.open('/#merges')
  await expect(view(page).getByRole('heading').first()).toBeVisible()
  await expect(page.locator('#to-merges')).toBeInViewport({ ratio: 1 })
})

// Breaks: draw only the holds that were read last; leave out the height; or let a new one stand where an ended one stood.
test('a hold that ends keeps its line, place and height until he leaves the view', async ({ company, page }) => {
  const { holds } = company.answers.merges!
  const [first] = holds
  // The oldest stands first.
  const more = (n: number) => ({ ...structuredClone(first!), pr: { ...first!.pr, number: n }, since: `2026-05-04T09:${n - 50}:00Z`, reason: `Waits for town ${n}.` })
  first!.by = 'a-member-with-a-long-name-that-takes-more-than-one-line-of-a-narrow-window'
  says(company, { holds: [first!, more(71), more(72)] })
  await page.setViewportSize({ width: 390, height: 800 })
  await company.open('/#merges')
  const lines = view(page).getByRole('listitem')
  await expect(lines.first().locator('strong')).toHaveText('Print the menu for summer')
  await rest(page)
  const boxes = async () => Promise.all([0, 1, 2].map(async (i) => (await lines.nth(i).boundingBox())!))
  const stood = await boxes()
  const same = async () => {
    for (const [i, { y, height }] of (await boxes()).entries()) {
      expect(Math.abs(y - stood[i]!.y)).toBeLessThan(2)
      expect(Math.abs(height - stood[i]!.height)).toBeLessThan(2)
    }
  }
  // Its title goes with it from what is read.
  company.answers['page.merge_titles'] = { titles: [] }
  says(company, { holds: [more(71), more(72)] })
  company.move('prs')
  await expect(lines.first()).toContainText('This hold has ended.')
  await expect(lines.first().locator('strong')).toHaveText('Print the menu for summer')
  await expect(view(page).getByRole('heading', { name: 'On hold: 2' })).toBeVisible()
  await same()
  says(company, { holds: [more(70), more(71), more(72)] })
  company.move('prs')
  await expect(lines.nth(3)).toContainText('Waits for town 70.')
  await expect(lines.first()).toContainText('This hold has ended.')
  await same()
  // One that is back is no second line, and the last that ends leaves the lines under their heading.
  says(company, { holds: [first!, more(70), more(71), more(72)] })
  company.move('prs')
  await expect(lines.first()).toContainText('Put on hold by a-member')
  await same()
  says(company, { holds: [] })
  company.move('prs')
  await expect(view(page).getByRole('heading', { name: 'Nothing is on hold' })).toBeVisible()
  await expect(view(page).getByText('This hold has ended.')).toHaveCount(4)
  await same()
  says(company, { holds: [more(70), more(71), more(72)] })
  company.move('prs')
  await expect(view(page).getByText('This hold has ended.')).toHaveCount(1)
  await page.evaluate(() => { location.hash = 'priorities' })
  await expect(lines.first()).toBeHidden()
  await page.evaluate(() => { location.hash = 'merges' })
  await expect(lines.first()).toContainText('Waits for town 70.')
  await expect(view(page)).not.toContainText('This hold has ended.')
})

// Break: say of the request what is true of one hold alone.
test('one of two holds of a request ends, and the other stands', async ({ company, page }) => {
  const [first] = company.answers.merges!.holds
  const other = { ...structuredClone(first!), by: 'dev-2', reason: 'The prices are wrong.' }
  says(company, { holds: [first!, other], merged: [] })
  await company.open('/#merges')
  const lines = view(page).getByRole('listitem')
  await expect(lines).toHaveCount(2)
  says(company, { holds: [other] })
  company.move('prs')
  await expect(lines.first()).toContainText('This hold has ended.')
  await expect(lines.last()).toContainText('Put on hold by dev-2, ')
  await expect(view(page).getByRole('heading', { name: 'On hold: 1' })).toBeVisible()
})

// Break: leave `still` out of merges.js.
test('the second of two taps on the switch does not turn it back', async ({ company, page, isMobile }) => {
  test.skip(!isMobile, 'A hand that rests has a test of its own.')
  says(company, { switched: { to: 'off', by: 'owner', at } })
  company.press = (sent) => {
    if (sent.send !== 'self_merge') return
    says(company, { switched: { to: sent.switch, by: 'owner', at: '2026-05-04T09:30:00Z' } })
    company.move('store')
    return { self_merge: sent.switch }
  }
  await company.open('/#merges')
  const start = button(page, 'Let finished pull requests merge by themselves')
  await expect(start).toBeVisible()
  await rest(page)
  /** Where the button stands now: a line more above it has moved it. */
  const tap = async () => {
    const { x, y, height } = (await view(page).getByRole('button').boundingBox())!
    await page.touchscreen.tap(x + 40, y + height / 2)
  }
  await tap()
  // By each picture, as the next tap has to come within half a second.
  await page.waitForFunction(() => document.querySelector('#self-merge[data-mark="off"]:enabled'))
  await tap()
  await rest(page)
  expect(company.sent).toEqual([{ send: 'self_merge', switch: 'on' }])
  await tap()
  await expect.poll(() => company.sent.length).toBe(2)
})

// Break: leave `data-mark` off the button, and a later click sends the opposite.
test('a hand that rests where it turned merging off turns nothing on', async ({ company, page, isMobile }) => {
  test.skip(isMobile, 'A finger rests nowhere before it presses.')
  company.press = (sent) => {
    if (sent.send !== 'self_merge') return
    says(company, { switched: { to: sent.switch, by: 'owner', at } })
    company.move('store')
    return { self_merge: sent.switch }
  }
  await company.open('/#merges')
  const stop = button(page, 'Stop merging by itself')
  await expect(stop).toBeVisible()
  await rest(page)
  const { x, y, width, height } = (await stop.boundingBox())!
  const again = () => page.mouse.click(x + width / 2, y + height / 2)
  await again()
  await expect(button(page, 'Let finished pull requests merge by themselves')).toBeEnabled()
  for (const wait of [500, 1_500, 2_000, 1_000]) {
    await page.waitForTimeout(wait)
    await again()
  }
  company.move('prs')
  await rest(page)
  await again()
  expect(company.sent).toEqual([{ send: 'self_merge', switch: 'off' }])
})
