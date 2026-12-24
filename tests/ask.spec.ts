import { expect, test, type Company } from './open.js'

const tile = '#card .tile.needs'

/** The merge alone waits, as `change` has it. */
function merge(company: Company, change: object = {}) {
  const waits = company.answers['page.waits']!
  waits.items = waits.items.filter(({ n }) => n === 2).map((item) => ({ ...item, ...change }))
}

// Breaks: leave out what follows an answer; or shorten it.
test('each answer of a question says what follows it', async ({ company, page }) => {
  const long = 'The calendar opens Sundays from June, in each town that has a driver, and stays open until somebody closes it again. '.repeat(2).trim()
  company.answers['page.waits']!.items[0]!.details!.choices[1]!.then = long
  await company.open('/#task/T-0001')
  await expect(page.locator(tile).locator('.say')).toHaveText('Offer delivery on Sundays?')
  await expect(page.locator(tile).locator('.why')).toHaveText('One in five orders asks for a Sunday.')
  const follows = page.locator(tile).locator('.says .button > span')
  await expect(follows).toHaveText(['The calendar opens Sundays from June.', long])
  expect(await follows.last().evaluate((one) => one.scrollHeight - one.clientHeight)).toBeLessThanOrEqual(1)
})

// Breaks: offer a "yes" that is only a word beside the button that merges; or leave the other answers out.
test('the button of a merge says what follows it, and "no" is an answer in words', async ({ company, page }) => {
  const sentence = 'Item 2: no'
  company.press = ({ send }) => (send === 'ask' ? { ask: { sentence, mark: 'c4' } } : send === 'word' ? { said: { id: 'W-0001', sentence, undoable: false } } : undefined)
  merge(company)
  await company.open('/#task/T-0001')
  const buttons = page.locator(tile).locator('.acts .button')
  await expect(buttons).toHaveText(['Merge advised The shop shows it within the hour.', 'no dev-1 changes what you name.', 'Another answer'])
  await buttons.nth(1).click()
  await expect(page.locator(tile)).toContainText('You answered: no')
  expect(company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))).toMatchObject([{ says: 'answer', item: 2, text: 'no' }])
  expect(company.sent.some(({ send }) => send === 'press')).toBe(false)
})

// Break: say only of the answers in words which decision they end.
test('a merge says which decision it ends', async ({ company, page }) => {
  merge(company)
  company.answers['page.waits']!.items[0]!.details!.choices[0]!.ends = { decision: { id: 'P-0007', settles: 'No calendar on the site.' } }
  await company.open('/#task/T-0001')
  await expect(page.locator(tile)).toContainText('\u201cyes\u201d ends P-0007: No calendar on the site.')
})

// Break: offer "yes" beside a button that is held.
test('a merge on hold says who holds it, and takes no "yes"', async ({ company, page }) => {
  merge(company, { stand: { is: 'held', by: [{ by: 'rev-1', since: '2026-05-04T10:10:00+00:00', reason: ['The bill is wrong.'] }], why: [] } })
  await company.open('/#task/T-0001')
  await expect(page.locator(tile)).toContainText('The bill is wrong.')
  await expect(page.locator(tile).locator('.acts .button')).toHaveText(['On hold', 'no dev-1 changes what you name.', 'Another answer'])
})

// Break: draw an empty line where nothing says what follows.
test('an answer whose sentence is missing stands with its words alone', async ({ company, page }) => {
  company.answers['page.waits']!.items[0]!.details!.choices[1]!.then = ''
  await company.open('/#task/T-0001')
  await expect(page.locator(tile).locator('.says .button').nth(1)).toHaveText('no')
  await expect(page.locator(tile).locator('.says .button > span')).toHaveCount(1)
})
