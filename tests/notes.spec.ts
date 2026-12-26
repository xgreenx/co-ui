import { expect, test } from './open.js'

test('the notes stand by how they reach a member, then by topic, the newest first', async ({ company, page }, info) => {
  await company.open()
  await company.see('What we know')
  const view = page.getByRole('region', { name: 'What we know' })
  await expect(view.locator('.way[open]')).toHaveCount(1)
  await expect(view.locator('li > p').first()).toBeVisible()
  await expect(view.locator('li > p').nth(1)).toBeHidden()
  await page.screenshot({ path: info.outputPath('first.png'), fullPage: true })
  for (const way of ['Shown by itself, not used yet: 1', 'Only when somebody asks: 2']) await view.getByText(way).click()
  await expect(view.getByRole('heading')).toHaveText([
    '4 notes the members can use',
    'Shown by itself, used: 1',
    'Label printer',
    'Shown by itself, not used yet: 1',
    'Other',
    'Only when somebody asks: 2',
    'Seeds',
  ])
  await expect(view.locator('code')).toHaveText('new price')
  await expect(view).toContainText('1 more note still to be read by a second member.')
  await expect(view.locator('li > p')).toHaveText([
    'Unlock the label printer with its own key: acme/site/pull/12 has the steps.',
    'A new price holds from the next morning on.',
    'The app rounds a weight up to ten grams.',
    'Seeds keep for two years in a dry room.',
  ])
  await expect(view.locator('li > small')).toHaveText([
    'acme/site · developer · shown 3 times to 2 members, last on 4 May',
    'every repository · every role · never shown',
    'acme/app · every role',
    'every repository · every role',
  ])
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
  await page.screenshot({ path: info.outputPath('notes.png'), fullPage: true })
})

test('a note opens to how it reaches a member, and stays open when the page reads again', async ({ company, page }) => {
  await company.open('/#notes')
  const first = page.locator('#notes li').first()
  await first.getByText('How it reaches them').click()
  await expect(first.locator('details p')).toHaveText([
    'When a command has finished with “label printer is locked” or “label printer was locked”, to a command with “till open”',
    'Asked: What opens the label printer?',
    'A program could do it: Unlocks the printer first.',
    'Learned in acme/site',
    'It rests on acme/site/blob/HEAD/docs/printer.md',
    'Written by dev-1, valid since 1 May',
  ])
  await expect(first.getByRole('link', { name: 'acme/site/blob/HEAD/docs/printer.md' })).toHaveAttribute(
    'href',
    'https://github.com/acme/site/blob/HEAD@%7B2026-05-01T09:00:00Z%7D/docs/printer.md',
  )
  company.answers['page.notes']!.notes[0].shown.times = 4
  company.move('store')
  await expect(first).toContainText('shown 4 times')
  await expect(first.locator('details')).toHaveAttribute('open')
  const way = page.locator('#notes .way').first()
  await way.getByText('Shown by itself, used').click()
  company.answers['page.notes']!.notes[0].shown.times = 5
  company.move('store')
  await expect(first).toContainText('shown 5 times')
  await expect(way).not.toHaveAttribute('open')
})

test('one place shows its own notes', async ({ company, page }) => {
  await company.open('/#notes')
  const choice = page.locator('#notes').getByLabel('Repository')
  await expect(choice.locator('option')).toHaveText(['All notes', 'Notes for every repository', 'acme/app', 'acme/site'])
  await choice.selectOption('acme/app')
  await expect(page.locator('#notes li > p')).toHaveText(['The app rounds a weight up to ten grams.'])
  await choice.selectOption('Notes for every repository')
  await expect(page.locator('#notes li')).toHaveCount(2)
  company.move('store')
  await expect.poll(() => company.reads()).toContain('page.notes')
  await expect(choice).toHaveValue('Notes for every repository')
})

test('the notes without a topic stand last, also when one is the newest', async ({ company, page }) => {
  company.answers['page.notes']!.notes[1].shown.times = 1
  await company.open('/#notes')
  await expect(page.locator('#notes h3')).toHaveText(['Label printer', 'Other', 'Seeds'])
})

test('the open list of places stays when none has changed', async ({ company, page }) => {
  await company.open('/#notes')
  const view = page.locator('#notes')
  const options = view.getByLabel('Repository').locator('option')
  await expect(options).toHaveCount(4)
  const first = (await options.first().elementHandle())!
  company.answers['page.notes']!.waiting = 7
  company.move('store')
  await expect(view).toContainText('7 more notes')
  expect(await first.evaluate((option) => option.isConnected)).toBe(true)
  company.answers['page.notes']!.notes[0].repositories = ['acme/garden']
  company.move('store')
  await expect(options.filter({ hasText: 'acme/garden' })).toHaveCount(1)
})

test('the notes are read when their view opens, and say when they are not there', async ({ company, page }) => {
  await company.open()
  await expect(page.locator('#read')).toContainText('Read at')
  expect(company.reads()).not.toContain('page.notes')
  company.answers['page.notes'] = { notes: [], waiting: 0, unread: 1 }
  await company.see('What we know')
  const view = page.locator('#notes')
  await expect(view.getByRole('heading')).toHaveText('0 notes the members can use')
  await expect(view).toContainText('1 line of the record can’t be read.')
  await expect(view.getByLabel('Repository')).toBeHidden()
  delete company.answers['page.notes']
  company.move('store')
  await expect(page.locator('#lost')).toHaveText('The notes can’t be updated right now. You see the last state.')
  await expect(view.getByRole('heading')).toHaveText('0 notes the members can use')
})

test('a chosen place stays when one answer fails', async ({ company, page }) => {
  await company.open('/#notes')
  const view = page.locator('#notes')
  const choice = view.getByLabel('Repository')
  await expect(choice.locator('option')).toHaveCount(4)
  await choice.selectOption('acme/app')
  const answer = company.answers['page.notes']
  delete company.answers['page.notes']
  company.move('store')
  await expect(page.locator('#lost')).toContainText('The notes can’t be updated')
  await expect(view.locator('li > p')).toHaveText(['The app rounds a weight up to ten grams.'])
  company.answers['page.notes'] = answer
  company.move('store')
  await expect(view.locator('li > p')).toHaveText(['The app rounds a weight up to ten grams.'])
  await expect(choice).toHaveValue('acme/app')
})

test('the focus stays on a note when another one changes', async ({ company, page }) => {
  await company.open('/#notes')
  const how = page.locator('#note-N-0001 summary')
  await how.focus()
  company.answers['page.notes']!.notes[2].text = 'Seeds keep for three years in a dry room.'
  company.move('store')
  await expect(page.locator('#note-N-0003')).toContainText('three years')
  await expect(how).toBeFocused()
})

test('a note written while the notes are read stands there once they come', async ({ company, page }) => {
  await company.open()
  const slow = Promise.withResolvers<void>()
  company.held['page.notes'] = slow.promise
  await company.see('What we know')
  await expect.poll(() => company.reads()).toContain('page.notes')
  company.answers['page.notes']!.waiting = 7
  company.answers['page.waits']!.hidden = 2
  company.move('store', 'waits')
  await expect(page.locator('#count')).toContainText('6things wait for you')
  slow.resolve()
  await expect(page.getByRole('region', { name: 'What we know' })).toContainText('7 more notes')
})
