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

// Break: take each answer that begins with "yes" for the button's own.
test('a "yes" that says more than the button does stays an answer beside it', async ({ company, page }) => {
  merge(company)
  const [item] = company.answers['page.waits']!.items
  item!.details!.choices = [{ say: 'yes to both', then: 'Both go out.' }, { say: 'yes, only the first', then: 'The second waits.' }]
  await company.open('/#task/T-0001')
  await expect(page.locator(tile).locator('.acts .button')).toHaveText(['Merge', 'yes to both Both go out.', 'yes, only the first The second waits.', 'Another answer'])
})

// Break: draw the button that merges as advised whatever we advise.
test('where "no" is advised, "no" alone looks advised, not the button that merges', async ({ company, page }) => {
  merge(company, { recommend: 'no' })
  await company.open('/#task/T-0001')
  const buttons = page.locator(tile).locator('.acts .button')
  await expect(buttons).toHaveText(['Merge The shop shows it within the hour.', 'no advised dev-1 changes what you name.', 'Another answer'])
  await expect(page.locator(tile).locator('.acts .button.advise')).toHaveText(/^no advised/)
})

// Breaks: take a press at once after its button moved; or see only where a button begins, not how far it reaches.
for (const grows of ['the question', 'what follows the merge'])
  test(`a tap on "no" sends nothing when ${grows} grows and the merge moves under it`, async ({ company, page }) => {
    merge(company)
    await page.clock.install({ time: '2026-05-04T08:15:00Z' })
    await page.setViewportSize({ width: 390, height: 844 })
    await company.open('/#task/T-0001')
    const buttons = page.locator(tile).locator('.acts .button')
    await expect(buttons).toHaveCount(3)
    await expect(page.locator('#card .status .road small').first()).toBeInViewport({ ratio: 1 })
    const no = (await buttons.nth(1).boundingBox())!
    const [item] = company.answers['page.waits']!.items
    const more = ' It has the days without delivery, and the towns that have a driver.'.repeat(2)
    if (grows === 'the question') item!.what += more
    else item!.details!.choices[0]!.then += more
    // The page's clock stands from here on, so a slow machine taps as soon as a fast one.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    const point = { x: no.x + 40, y: no.y + no.height / 2 }
    company.move('waits')
    await expect.poll(async () => {
      await page.clock.runFor(20)
      return page.locator(tile).textContent()
    }, { intervals: [20] }).toContain('the towns that have a driver')
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.textContent, point)).toContain('Merge')
    await page.mouse.click(point.x, point.y)
    await page.mouse.click(point.x, point.y)
    await expect(buttons).toHaveCount(3)
    expect(company.sent.filter(({ send }) => send === 'press' || send === 'ask')).toEqual([])
    // Once it has stood there for a moment it takes the press.
    await page.clock.runFor(600)
    await buttons.first().click()
    await expect.poll(() => company.sent.some(({ send }) => send === 'press')).toBe(true)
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

// Breaks: shorten the question while the steps or the decisions still stand there; or cut a line of theirs in half.
for (const [width, height, cut] of [[390, 844, false], [390, 664, true], [1280, 800, false]] as const)
  test(`a long question at ${width} by ${height} comes before the steps and the decisions, and a tap opens it whole`, async ({ company, page, isMobile }, info) => {
    test.skip(isMobile && width > 1000, 'no phone is as wide')
    await page.setViewportSize({ width, height })
    const [item] = company.answers['page.waits']!.items
    item!.what = 'Say yes or no to a second shop window, for tools, on the web page only. Prices stay the same; it tries our order form before the spring sale, in each town that has a driver.'
    item!.details!.why = 'The window shows the tools beside the seeds. Its orders go to the same driver as before. None is sold before you have seen the page yourself.'
    item!.details!.choices[0]!.then = 'The window opens on Monday, in every town that has a driver, and the seeds stay where they are until the sale is over.'
    await company.open('/#task/T-0001')
    const card = page.locator('#card')
    await expect(card.locator('.needs').getByRole('button', { name: 'Another answer' })).toBeInViewport({ ratio: 0.99 })
    await page.screenshot({ path: info.outputPath('long.png') })
    const hidden = (one: string) => card.locator(one).evaluate((element) => element.scrollHeight - element.clientHeight)
    expect((await hidden('.needs .say')) > 1).toBe(cut)
    if (cut) for (const one of ['.status .steps', '.decisions > .body']) await expect(card.locator(one)).toBeHidden()
    for (const one of ['.status > .body', '.decisions > .body']) if (await card.locator(one).isVisible()) expect(await hidden(one), one).toBeLessThanOrEqual(1)
    await card.locator('.needs .say').click({ force: true })
    await expect(card.locator('.ask .what').first()).toHaveText(item!.what)
    await expect(card.locator('.ask .what').first()).toBeInViewport({ ratio: 1 })
  })

// Break: draw an empty line where nothing says what follows.
test('an answer whose sentence is missing stands with its words alone', async ({ company, page }) => {
  company.answers['page.waits']!.items[0]!.details!.choices[1]!.then = ''
  await company.open('/#task/T-0001')
  await expect(page.locator(tile).locator('.says .button').nth(1)).toHaveText('no')
  await expect(page.locator(tile).locator('.says .button > span')).toHaveCount(1)
})
