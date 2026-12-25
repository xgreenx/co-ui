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
test('beside the button of a merge "no" is an answer in words', async ({ company, page }) => {
  const sentence = 'Item 2: no'
  company.press = ({ send }) => (send === 'ask' ? { ask: { sentence, mark: 'c4' } } : send === 'word' ? { said: { id: 'W-0001', sentence, undoable: false } } : undefined)
  merge(company)
  await company.open('/#task/T-0001')
  const buttons = page.locator(tile).locator('.acts .button')
  await expect(buttons).toHaveText(['Merge advised', 'no dev-1 changes what you name.', 'Another answer'])
  await buttons.nth(1).click()
  await expect(page.locator(tile)).toContainText('You answered: no')
  expect(company.sent.flatMap((sent) => (sent.send === 'word' ? [sent.word] : []))).toMatchObject([{ says: 'answer', item: 2, text: 'no' }])
  expect(company.sent.some(({ send }) => send === 'press')).toBe(false)
})

// Break: put what the asker wrote on the button that merges.
test('the button that merges says only that, whatever the asker wrote of a "yes"', async ({ company, page }) => {
  merge(company)
  company.answers['page.waits']!.items[0]!.details!.choices[0]!.then = 'It waits for the review.'
  await company.open('/#task/T-0001')
  await expect(page.locator(tile).locator('.press')).toHaveText('Merge advised')
  const then = page.locator(tile).getByText('If yes: It waits for the review.', { exact: true })
  await expect(then).toBeVisible()
  await then.click()
  await expect(page.locator(tile).locator('.press')).toBeVisible()
  expect(company.sent.filter(({ send }) => send === 'press' || send === 'ask')).toEqual([])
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
  await expect(buttons).toHaveText(['Merge', 'no advised dev-1 changes what you name.', 'Another answer'])
  await expect(page.locator(tile).locator('.acts .button.advise')).toHaveText(/^no advised/)
})

// Break: take a press at once after its button moved.
test('a tap on "no" sends nothing when the question grows and the merge moves under it', async ({ company, page }) => {
  merge(company)
  await page.clock.install({ time: '2026-05-04T08:15:00Z' })
  await page.setViewportSize({ width: 390, height: 844 })
  await company.open('/#task/T-0001')
  const buttons = page.locator(tile).locator('.acts .button')
  await expect(buttons).toHaveCount(3)
  await expect(page.locator('#card .status .road small').first()).toBeInViewport({ ratio: 1 })
  const no = (await buttons.nth(1).boundingBox())!
  const point = { x: no.x + 40, y: no.y + no.height / 2 }
  const under = () => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.textContent, point)
  // The page's clock stands from here on, so a slow machine taps as soon as a fast one.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const [item] = company.answers['page.waits']!.items
  // It grows line by line until the merge stands where "no" did.
  await expect(async () => {
    item!.what += ' It has the days without delivery.'
    const grown = item!.what
    company.move('waits')
    await expect.poll(async () => {
      await page.clock.runFor(20)
      return page.locator(tile).locator('.say').textContent()
    }, { intervals: [20] }).toBe(grown)
    expect(await under()).toBe('Merge advised')
  }).toPass({ intervals: [1] })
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
  await expect(page.locator(tile)).toContainText('\u201cyes\u201d ends a decision of yours: No calendar on the site. P-0007')
})

// Break: offer "yes" beside a button that is held.
test('a merge on hold says who holds it, and takes no "yes"', async ({ company, page }) => {
  merge(company, { stand: { is: 'held', by: [{ by: 'rev-1', since: '2026-05-04T10:10:00+00:00', reason: ['The bill is wrong.'] }], why: [] } })
  await company.open('/#task/T-0001')
  await expect(page.locator(tile)).toContainText('The bill is wrong.')
  await expect(page.locator(tile).locator('.acts .button')).toHaveText(['On hold', 'no dev-1 changes what you name.', 'Another answer'])
})

// Breaks: shorten the question while the steps, the decisions or its answers still stand there; or cut a line of theirs in half.
for (const [kind, width, height, less] of [['question', 390, 844, false], ['merge', 390, 844, false], ['question', 390, 664, true], ['question', 1280, 800, false]] as const)
  test(`a long ${kind} at ${width} by ${height} comes before the steps and the decisions, and a tap opens it whole`, async ({ company, page, isMobile }, info) => {
    test.skip(isMobile && width > 1000, 'no phone is as wide')
    if (kind === 'merge') merge(company)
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
    expect(await hidden('.needs .say')).toBeLessThanOrEqual(1)
    if (less) for (const one of ['.status .steps', '.decisions > .body']) await expect(card.locator(one)).toBeHidden()
    for (const one of ['.status > .body', '.decisions > .body']) if (await card.locator(one).isVisible()) expect(await hidden(one), one).toBeLessThanOrEqual(1)
    await card.locator('.needs .say').click({ force: true })
    await expect(card.locator('.ask .what').first()).toHaveText(item!.what)
    await expect(card.locator('.ask .what').first()).toBeInViewport({ ratio: 1 })
  })

// Breaks: take 'beside' out of the steps in card.js; or cut each long question after three lines.
for (const [width, height, letters, cut] of [[390, 664, 280, false], [393, 740, 380, false], [390, 664, 640, true]] as const)
  test(`a question of ${letters} letters at ${width} by ${height} takes the empty room before it is cut`, async ({ company, page }, info) => {
    await page.setViewportSize({ width, height })
    const [item] = company.answers['page.waits']!.items
    item!.what = `${'Seeds are sold by weight in every shop and the bill names it. '.repeat(12).slice(0, letters - 1).trim()}?`
    await company.open('/#task/T-0001')
    const card = page.locator('#card')
    const needs = card.locator('.needs')
    await expect(needs.getByRole('button', { name: cut ? 'Read it all' : /^yes/i }).first()).toBeInViewport({ ratio: 0.99 })
    await page.screenshot({ path: info.outputPath('room.png') })
    const [lines, unseen] = await needs.locator('.say').evaluate((one) => [Math.round(one.clientHeight / parseFloat(getComputedStyle(one).lineHeight)), one.scrollHeight - one.clientHeight])
    if (cut) expect(lines).toBeGreaterThan(6)
    else expect(unseen).toBeLessThanOrEqual(1)
    expect(await needs.locator('.body').evaluate((one) => one.scrollHeight - one.clientHeight)).toBeLessThanOrEqual(0)
    for (const name of ['Open Status', 'Open Your decisions']) await card.getByRole('button', { name }).click({ trial: true })
    expect(await card.evaluate((one) => one.scrollHeight - one.clientHeight)).toBeLessThanOrEqual(0)
  })

// Breaks: take the low card's own `grid-template` out of card.css; the safe area out of `dialog.card`, or out of the
// red number, in frame.css.
// A small iPhone has no camera in its window.
for (const [width, height, camera] of [[667, 375, false], [734, 343, true], [844, 390, true]] as const)
  test(`on a phone's side, ${width} by ${height}, no tile lies over another, and the question has its answers`, async ({ company, page, browserName }, info) => {
    await page.setViewportSize({ width, height })
    // Only Chromium can be told of a camera at the edge.
    const edge = camera && browserName === 'chromium' ? { left: 59, right: 59, bottom: 21 } : { left: 0, right: 0, bottom: 0 }
    if (edge.left) await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: edge })
    const { items } = company.answers['page.waits']!
    const long = `${'Decide whether the ten shops get the new calendar on the same Sunday in June, '.repeat(3)} or not?`
    items.splice(1, items.length, { ...structuredClone(items[0]!), n: 7, mark: 'e7', what: long })
    await company.open()
    const free = async (box: Promise<{ x: number; y: number; width: number; height: number } | null>, what: string) => {
      const { x, y, width: wide, height: high } = (await box)!
      expect(x, what).toBeGreaterThanOrEqual(edge.left)
      expect(x + wide, what).toBeLessThanOrEqual(width - edge.right)
      expect(y + high, what).toBeLessThanOrEqual(height - edge.bottom)
    }
    const number = page.locator('#needs')
    await expect(number).toHaveText('4')
    await free(number.evaluate((one) => {
      const words = document.createRange()
      words.selectNodeContents(one)
      return words.getBoundingClientRect().toJSON()
    }), 'the number')
    /** That no tile lies over another, and a tap at its middle meets each of these buttons. */
    const stands = async (...names: RegExp[]) => {
      const boxes = await page.locator('#card .home > .tile:visible').evaluateAll((all) => all.map((one) => {
        const { left, top, right, bottom } = one.getBoundingClientRect()
        return { name: one.className, left, top, right, bottom }
      }))
      expect(boxes.length).toBe(5)
      const over = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map((b) => `${a.name} and ${b.name}`))
      expect(over).toEqual([])
      const say = page.locator(tile).locator('.say')
      await expect(say).toBeInViewport({ ratio: 0.99 })
      await free(say.boundingBox(), 'the question')
      for (const name of names) {
        const button = page.locator(tile).getByRole('button', { name })
        await expect(button).toBeInViewport({ ratio: 0.99 })
        await button.click({ trial: true })
        await free(button.boundingBox(), `${name}`)
      }
    }
    await number.click()
    await expect(page.locator(tile).locator('.say')).toHaveText('Offer delivery on Sundays?')
    await page.screenshot({ path: info.outputPath('side.png') })
    await stands(/^yes/i, /^no/i)
    await page.getByRole('button', { name: 'The next one' }).click()
    await expect(page.locator(tile).locator('.say')).toHaveText(long)
    await stands(/^Read it all/)
    await page.screenshot({ path: info.outputPath('side-long.png') })
  })

// Breaks: keep the answers beside a question that is cut; or open the page at its first question.
for (const [width, height, letters, cut] of [[390, 844, 200, false], [360, 640, 440, true]] as const)
  test(`at ${width} by ${height} an answer stands on the tile only beside the whole question`, async ({ company, page }, info) => {
    await page.setViewportSize({ width, height })
    const waits = company.answers['page.waits']!
    const [first] = waits.items
    const what = `${'Decide whether the ten shops get the new calendar on the same Sunday in June, '.repeat(6).slice(0, letters - 8)} or not?`
    expect(what).toHaveLength(letters)
    waits.items = [first!, { ...structuredClone(first!), n: 7, mark: 'e7', what }]
    await company.open()
    await page.locator('#needs').click()
    const [tiles, card] = [page.locator(tile), page.locator('#card')]
    const yes = tiles.locator('.says .button').first()
    const read = tiles.getByRole('button', { name: 'Read it all' })
    await expect(yes).toBeVisible()
    await expect(read).toBeHidden()
    await page.getByRole('navigation', { name: 'What waits for you' }).getByRole('button', { name: 'The next one' }).click()
    await expect(tiles.locator('.say')).toHaveText(what)
    await expect(yes).toBeVisible({ visible: !cut })
    await expect(read).toBeVisible({ visible: cut })
    await page.screenshot({ path: info.outputPath('tile.png') })
    const hidden = (one: string) => card.locator(one).first().evaluate((element) => element.scrollHeight - element.clientHeight)
    expect((await hidden('.needs .say')) > 1).toBe(cut)
    expect(await hidden('.needs > .body')).toBeLessThanOrEqual(0)
    if (!cut) return
    await read.click()
    const whole = card.locator('.ask').filter({ hasText: what })
    await expect(whole.locator('.what')).toBeInViewport({ ratio: 1 })
    await expect(whole.getByRole('button', { name: /^yes/ })).toBeVisible()
    await page.screenshot({ path: info.outputPath('read.png') })
  })

// Break: draw an empty line where nothing says what follows.
test('an answer whose sentence is missing stands with its words alone', async ({ company, page }) => {
  company.answers['page.waits']!.items[0]!.details!.choices[1]!.then = ''
  await company.open('/#task/T-0001')
  await expect(page.locator(tile).locator('.says .button').nth(1)).toHaveText('no')
  await expect(page.locator(tile).locator('.says .button > span')).toHaveCount(1)
})
