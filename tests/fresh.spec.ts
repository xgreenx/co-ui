import type { Page } from '@playwright/test'
import type { Ready } from '../page/answers.js'
import { type Company, drawNothing, expect, rest, test } from './open.js'
import { said } from './talk.js'

/** Marks this load of the page; a new load has no mark. */
const mark = (page: Page) => page.evaluate(() => { document.documentElement.dataset.old = 'yes' })
const old = (page: Page) => page.locator('html[data-old]')

/** The line that offers the new page. */
const offer = (page: Page) => page.locator('.newer')

/** Another tab covers the page for a moment, or as `hiddens` says; `bare`, with the page at its top and nothing unfolded in it. */
const covers = (page: Page, bare: boolean, hiddens = [true, false]) =>
  page.evaluate(({ bare, hiddens }) => {
    const unfolded = bare ? [...document.querySelectorAll<HTMLDetailsElement>('main details[open]')] : []
    for (const one of unfolded) one.open = false
    if (bare) scrollTo(0, 0)
    for (const hidden of hiddens) {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    for (const one of unfolded) one.open = true
    // A load that began has the page gone by the next answer.
  }, { bare, hiddens }).catch(() => {})

/** The page holds the new one back, also behind another tab, and offers it: for more than what is unfolded or scrolled, where `bare`. */
async function holds(page: Page, bare = true) {
  await expect(offer(page)).toBeVisible()
  await covers(page, bare)
  await page.waitForTimeout(300)
  await expect(old(page)).toHaveCount(1)
}

/** Nothing is lost by a load any more: it comes once nobody sees it, and no key stands on a button. */
async function loads(page: Page) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  let begun = false
  page.on('request', (request) => { begun ||= request.isNavigationRequest() })
  await expect(async () => {
    // Shown again while it leaves, under a clock the test set, WebKit's page crashes now and then on Linux.
    await covers(page, true, [true])
    await expect.poll(() => begun, { timeout: 2_000 }).toBe(true).catch(async (error: unknown) => {
      // A covered page asks for no news.
      await covers(page, true, [false])
      throw error
    })
  }).toPass({ timeout: 20_000 })
  // A slow machine takes its time to load the space, and another cover would begin the load anew.
  await expect(old(page)).toHaveCount(0, { timeout: 30_000 })
}

/** The server starts again with other files. */
function installs(company: Company) {
  company.sum = 'b'.repeat(64)
  company.move('store')
}

async function open(company: Company, page: Page, path: string) {
  await company.open(path)
  await expect(page.locator('#priorities .orbits select').first()).toBeAttached()
  await mark(page)
}

// Breaks: leave `changed()` out of `read` in source.js; leave the first sum out of the comparison, and the page loads again
// and again; or offer it where nothing is lost.
test('a page with nothing open, scrolled or typed loads the new one by itself, once', async ({ company, page }) => {
  await open(company, page, '/#priorities')
  // Other news of the same page changes nothing.
  company.move('store')
  await page.waitForTimeout(500)
  await expect(old(page)).toHaveCount(1)
  installs(company)
  await expect(old(page)).toHaveCount(0)
  await expect(page).toHaveURL(/#priorities$/)
  await expect(page.locator('#priorities .orbits select').first()).toBeAttached()
  await mark(page)
  company.move('store')
  await page.waitForTimeout(500)
  await expect(old(page)).toHaveCount(1)
  await expect(offer(page)).toHaveCount(0)
})

// Breaks: take a rest without a touch for leave to load; leave `scrollY` out of `busy`; or put the line into the page's own text.
test('who reads and touches nothing stays where they are, and a line offers the new page', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 393, height: 340 })
  await page.clock.install()
  await open(company, page, '/#priorities')
  await page.evaluate(() => scrollTo(0, 150))
  const title = page.locator('#priorities .orbits select').first()
  const stood = await title.boundingBox()
  await page.clock.fastForward(60_000)
  installs(company)
  await holds(page, false)
  await page.clock.fastForward(60_000)
  await expect(old(page)).toHaveCount(1)
  expect(await title.boundingBox()).toEqual(stood)
  await page.screenshot({ path: info.outputPath('offer.png') })
  await offer(page).getByRole('button', { name: 'Load it' }).click()
  await expect(old(page)).toHaveCount(0)
})

// Break: read `told` itself, which is empty.
test('a second press loads the new page over words that were not sent', async ({ company, page }) => {
  await open(company, page, '/#task/T-0001')
  await page.getByRole('button', { name: /^Chat/ }).click()
  await page.getByRole('textbox', { name: 'Write here' }).fill('Half a line')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.card')).toBeHidden()
  installs(company)
  const load = offer(page).getByRole('button', { name: 'Load it' })
  await load.click()
  await expect(offer(page)).toContainText('a load would lose it')
  await expect(old(page)).toHaveCount(1)
  await load.click()
  await expect(old(page)).toHaveCount(0)
})

// Break: leave the focus out of `busy`.
test('a button that his keys stand on keeps the page and the keyboard', async ({ company, page }) => {
  await open(company, page, '/#priorities')
  const button = page.locator('#priorities .orbits button.name').first()
  await button.focus()
  installs(company)
  await holds(page)
  await expect(button).toBeFocused()
  await loads(page)
})

// Break: leave `lifted()` out of `busy`.
test('a finger that rests on the page keeps it until it leaves', async ({ company, page }) => {
  await open(company, page, '/#priorities')
  // A press holds back an answer on its way, and with it the next read.
  await expect(async () => {
    company.reads()
    await page.waitForTimeout(400)
    expect(company.reads()).toEqual([])
  }).toPass()
  await page.mouse.move(100, 200)
  await page.mouse.down()
  installs(company)
  await holds(page)
  await page.mouse.up()
  await page.waitForTimeout(100)
  await loads(page)
})

// Breaks: leave `name` out of the toggle in waits.js, or out of its `hashchange`; use `pushState` in it; or leave the open
// item out of `busy`.
test('the question he reads unfolded holds the new page back, and stands open after his press', async ({ company, page }) => {
  await page.setViewportSize({ width: 393, height: 340 })
  await company.open('/#waits')
  const line = page.locator('#waits-1')
  await expect(line).toBeVisible()
  await mark(page)
  const steps = await page.evaluate(() => history.length)
  await line.locator('summary').first().click()
  await expect(page).toHaveURL(/#waits\/1$/)
  await page.locator('#waits-2 > summary').click()
  await expect(page).toHaveURL(/#waits\/2$/)
  await page.locator('#waits-2 > summary').click()
  await expect(page).toHaveURL(/#waits$/)
  await line.locator('summary').first().click()
  await expect(page).toHaveURL(/#waits\/1$/)
  expect(await page.evaluate(() => history.length)).toBe(steps)
  // A card over the middle of it closes, and the page hasn't moved.
  const middle = await line.evaluate((it) => {
    scrollTo(0, it.getBoundingClientRect().top + scrollY + 30)
    return scrollY
  })
  await page.evaluate(() => (location.hash = '#task/T-0001'))
  await expect(page.locator('dialog.card')).toBeVisible()
  await page.goBack()
  await expect(page.locator('dialog.card')).toBeHidden()
  expect(await page.evaluate(() => scrollY)).toBe(middle)
  // He looks at another view meanwhile.
  await page.evaluate(() => (location.hash = '#priorities'))
  await expect(line).toBeHidden()
  await page.evaluate(() => (location.hash = '#waits'))
  await expect(page).toHaveURL(/#waits\/1$/)
  await page.evaluate(() => scrollTo(0, 0))
  installs(company)
  await expect(offer(page)).toBeVisible()
  await expect(old(page)).toHaveCount(1)
  await offer(page).getByRole('button', { name: 'Load it' }).click()
  await expect(old(page)).toHaveCount(0)
  await expect(page).toHaveURL(/#waits\/1$/)
  await expect(line).toHaveAttribute('open')
})

// Breaks: leave the open dialog out of `busy`, `keeps` out of field.js, or it out of send.js or priorities.js; or load at the first press on the line where words would go.
test('a card, a line that was not sent and a press on its way hold the new page back', async ({ company, page }) => {
  await open(company, page, '/#task/T-0001')
  const card = page.locator('dialog.card')
  await expect(card).toBeVisible()
  installs(company)
  await holds(page)
  const text = page.getByRole('textbox', { name: 'Write here' })
  const writes = async (line: string) => {
    await page.evaluate(() => (location.hash = '#task/T-0001'))
    await page.getByRole('button', { name: /^Chat/ }).click()
    await text.fill(line)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(card).toBeHidden()
  }
  await writes('Half a line')
  await holds(page)
  // His press loads it, and the first one says what goes.
  await offer(page).getByRole('button', { name: 'Load it' }).click()
  await expect(offer(page)).toContainText('a load would lose it')
  await expect(old(page)).toHaveCount(1)
  await writes('')
  await page.evaluate(() => (location.hash = '#priorities'))
  // So does a press on its way, in both its steps, and one that got no answer and can be sent again.
  const asked = Promise.withResolvers<{ ask: { sentence: string, mark: string } }>()
  const lost = Promise.withResolvers<undefined>()
  company.press = (sent) => (sent.send === 'ask' ? asked.promise : lost.promise)
  await page.locator('#priorities .orbits select').first().selectOption('Later')
  await expect.poll(() => company.sent.length).toBe(1)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await holds(page)
  asked.resolve({ ask: { sentence: 'To Later', mark: 'c4' } })
  await expect.poll(() => company.sent.length).toBe(2)
  await holds(page)
  lost.resolve(undefined)
  const again = page.getByRole('button', { name: 'Send it again' })
  await expect(again).toBeVisible()
  await holds(page)
  company.press = () => ({ said: { id: 'W-0001', sentence: 'To Later', undoable: true } })
  await again.click()
  await expect(page.locator('#priorities aside')).toContainText('Moved.')
  await loads(page)
})

// Breaks: leave the typed line in its field when a ready answer goes out; hold for each word without an answer.
test('what he gave up holds nothing back: a line whose question is answered, and a word he no longer sends', async ({ company, page }) => {
  await company.open('/#waits/1')
  const item = page.locator('#waits details[open]')
  const press = (name: string) => page.locator('dialog.say').getByRole('button', { name, exact: true }).click()
  await item.getByRole('button', { name: 'Another answer' }).click()
  await page.locator('dialog.say').getByRole('textbox').fill('yes, from')
  await press('Not now')
  await mark(page)
  installs(company)
  await holds(page)
  company.press = (sent) => (sent.send === 'ask' ? { ask: { sentence: 'Item 1: yes', mark: 'c4' } } : undefined)
  const answers = item.getByRole('button', { name: 'Answer: yes' })
  await answers.waitFor()
  await rest(page)
  await answers.click()
  await expect(page.locator('dialog.say')).toContainText('No answer came.')
  await press('Close')
  company.press = (sent) => (sent.send === 'ask' ? { ask: { sentence: 'Item 1: yes', mark: 'c4' } } : { said: { id: 'W-0001', sentence: 'Item 1: yes', undoable: false } })
  await rest(page)
  await answers.click()
  await expect(page.locator('dialog.say .goes')).toBeVisible()
  await press('Close')
  await loads(page)
  // The word alone, with nothing typed.
  await mark(page)
  company.press = (sent) => (sent.send === 'ask' ? { ask: { sentence: 'Item 1: yes', mark: 'c4' } } : undefined)
  await answers.waitFor()
  await rest(page)
  await answers.click()
  await expect(page.locator('dialog.say')).toContainText('No answer came.')
  await press('Close')
  company.sum = 'c'.repeat(64)
  company.move('store')
  await loads(page)
})

// Breaks: leave `counts()` out of field.js; hold a draft in fields.js for as long as the list has the question, or drop it
// while no list comes, with a task that can't be read, or once he puts the question off.
for (const [how, elsewhere] of [
  ['answered on another device', (waits) => { waits.items[0]!.answered = { at: '2026-05-04T08:20:00Z', words: 'yes' } }],
  ['gone from the list', (waits) => { waits.items.shift() }],
] as [string, (waits: NonNullable<Company['answers']['page.waits']>) => void][])
  test(`what he typed holds nothing back once its question is ${how}`, async ({ company, page }) => {
    await company.open('/#waits/1')
    await page.locator('#waits details[open]').getByRole('button', { name: 'Another answer' }).click()
    const dialog = page.locator('dialog.say')
    await dialog.getByRole('textbox').fill('yes, from')
    await dialog.getByRole('button', { name: 'Not now', exact: true }).click()
    await mark(page)
    installs(company)
    await holds(page)
    // A list that has no answer says nothing of his question.
    const waits = company.answers['page.waits']!
    delete company.answers['page.waits']
    company.move('waits')
    await expect(page.locator('#lost')).toContainText('You see the last state.')
    await holds(page)
    // Nor does one that lacks it while a task can't be read, or once he has put it off.
    const [item, ...others] = waits.items
    for (const [part, says] of [[{ unread: 1 }, 'can’t be read'], [{ later: [{ ...item!, until: '2026-05-05T08:00:00Z' }] }, 'put off']] as const) {
      company.answers['page.waits'] = { ...waits, items: others, ...part } as typeof waits
      company.move('waits')
      await expect(page.locator('#waits')).toContainText(says)
      await holds(page)
    }
    elsewhere(waits)
    company.answers['page.waits'] = waits
    company.move('waits')
    await loads(page)
  })

// Breaks: leave `goes` out of `field` in talk/write.js; or let `lasts` in main.js go by a list that has no answer or lacks a task.
test('what he typed to a task holds nothing back once the task has ended', async ({ company, page }) => {
  await open(company, page, '/#task/T-0001')
  await page.getByRole('button', { name: /^Chat/ }).click()
  await page.getByRole('textbox', { name: 'Write here' }).fill('Half a line')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.card')).toBeHidden()
  installs(company)
  const tasks = company.answers['page.tasks']!
  const others = tasks.tasks.filter(({ id }) => id !== 'T-0001')
  const rows = page.locator('#priorities .orbits select')
  const count = await rows.count()
  // A list without an answer says nothing of his task, nor does one that lacks a task it couldn't read.
  delete company.answers['page.tasks']
  company.move('store')
  await expect(page.locator('#lost')).toContainText('tasks')
  await holds(page)
  company.answers['page.tasks'] = { ...tasks, tasks: others, unread: 1 }
  company.move('store')
  await expect(rows).toHaveCount(count - 1, { timeout: 15_000 })
  await holds(page)
  company.answers['page.tasks'] = { ...tasks, tasks: others, unread: 0 }
  company.move('store')
  await loads(page)
})

// Break: count only the two calls to the server in send.js.
test('a press whose passkey is still asked for holds the new page back', async ({ company, page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'credentials', { value: { get: () => new Promise(() => {}) } }))
  const { stand } = company.answers['page.waits']!.items[1]!
  ;(stand as Ready).shown.passkey = true
  company.challenge = () => 'AQID'
  await company.open('/#waits/2')
  await page.locator('#waits details[open] .press').click()
  await mark(page)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  installs(company)
  await holds(page)
  expect(company.sent).toEqual([])
})

test.describe('in the space', () => {
  test.use({ deep: true })

  // Breaks: leave `away()` out of `looks` in main.js, compare in it with `seenWhole`, or leave out `all.inside()`.
  test('a planet or a system he looks at stays before him, and the whole loads anew', async ({ company, page }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await company.open()
    await page.evaluate(drawNothing)
    await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible({ timeout: 30_000 })
    await mark(page)
    await page.locator('.space-sky').focus()
    await page.keyboard.press('Tab')
    await expect(page.locator('.space-title[data-task]:not(.space-unseen)')).toHaveCount(1)
    // No key stands on the space any more, so what he looks at holds the page alone.
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    installs(company)
    await holds(page)
    await page.locator('.space-sky').focus()
    await page.keyboard.press('z')
    // More tasks make the whole wider, and the view stays: nothing is lost there.
    const { tasks } = company.answers['page.tasks']!
    while (tasks.length < 30) tasks.push({ ...structuredClone(tasks[tasks.length % 5]!), id: `T-1${tasks.length}` })
    company.move('store')
    await expect(page.locator('.space-title[data-task]')).toHaveCount(30, { timeout: 15_000 })
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await loads(page)
  })

  // Break: leave `looks` out of keys.js.
  test('names that he holds in sight with V keep the page', async ({ company, page }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await company.open()
    await page.evaluate(drawNothing)
    await expect(page.locator('.space-sun:not(.space-unseen)')).toBeVisible({ timeout: 30_000 })
    await mark(page)
    await page.keyboard.down('v')
    installs(company)
    await holds(page)
    await page.keyboard.up('v')
    await loads(page)
  })
})

test.describe('in the space', () => {
  test.use({ deep: true })

  // Breaks: leave `into` out of what main.js gives the space; or `task ?? ` out of `went`; or forget `within` in every `popstate`.
  test('the new page stands in the big task he was in, and one step back leads out', async ({ company, page }) => {
    test.slow()
    const step = () => page.evaluate(() => history.state as unknown)
    const task = page.locator('.space-title[data-task="T-0001"]')
    const pieces = page.locator('.space-title[data-task^="T-0001/"]')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(drawNothing)
    await page.clock.install()
    await company.open()
    await task.press('Enter')
    await expect(pieces.first()).toBeAttached({ timeout: 30_000 })
    // Another view and back: he is still in it.
    await page.evaluate(() => { location.hash = '#roles' })
    await expect.poll(step).toBeNull()
    await page.goBack()
    await expect.poll(step).toEqual({ inside: 'T-0001' })
    await mark(page)
    installs(company)
    await holds(page)
    await offer(page).getByRole('button', { name: 'Load it' }).click()
    await expect(old(page)).toHaveCount(0)
    await expect(pieces.first()).toBeAttached()
    await expect(task).toHaveCount(0)
    expect(await step()).toEqual({ inside: 'T-0001' })
    await page.goBack()
    await expect(task).toBeAttached()
    await expect(pieces).toHaveCount(0)
    expect(await step()).toBeNull()
  })

  // Break: centre the line in the whole window, or for one side alone.
  test('the line stands beside an open card, over nothing that he can press', async ({ company, page }, info) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(drawNothing)
    await company.open()
    await expect(page.locator('.space-title[data-task]').first()).toBeAttached()
    await page.evaluate(() => { location.hash = '#task/T-0001' })
    await page.locator('#card').getByRole('button', { name: /^Chat/ }).click()
    await expect(page.getByRole('textbox', { name: 'Write here' })).toBeVisible()
    installs(company)
    for (const [width, height, side] of [[1440, 900, 'right'], [1100, 760, 'right'], [1100, 760, 'left'], [1440, 900, 'left']] as const) {
      await page.setViewportSize({ width, height })
      if ((await page.locator('html').getAttribute('data-card')) !== side) await page.getByRole('button', { name: 'To the other side' }).click()
      await expect(offer(page).getByRole('button', { name: 'Load it' })).toBeInViewport({ ratio: 1 })
      await page.waitForTimeout(500)
      const over = await offer(page).evaluate((line) => {
        const { left, top, width, height } = line.getBoundingClientRect()
        const found = new Set<string>()
        for (let i = 0; i <= 12; i++)
          for (let j = 0; j <= 4; j++)
            for (const one of document.elementsFromPoint(left + 1 + ((width - 2) * i) / 12, top + 1 + ((height - 2) * j) / 4)) {
              const it = one.closest('button, a, textarea, input, #card')
              if (it && !line.contains(it)) found.add(it.ariaLabel ?? it.textContent!.trim().slice(0, 30))
            }
        return [...found]
      })
      expect(over, `${width} ${side}`).toEqual([])
      await page.screenshot({ path: info.outputPath(`beside-${width}-${side}.png`) })
    }
  })

  // Break: take a rest without a touch for leave to load.
  test('a card open in a big task, its chat half way: a minute without a touch and new files move nothing', async ({ company, page }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(drawNothing)
    await page.clock.install()
    company.answers['page.talk'] = { entries: Array.from({ length: 60 }, (_, i) => said(60 - i)), next: null, hidden: 0 }
    await company.open()
    await page.locator('.space-title[data-task="T-0001"]').press('Enter')
    await expect(page.locator('.space-title[data-task^="T-0001/"]').first()).toBeAttached()
    await page.evaluate(() => { location.hash = '#task/T-0001' })
    await page.locator('#card').getByRole('button', { name: /^Chat/ }).click()
    const line = page.locator('#card .log').getByText('Sentence 30', { exact: true })
    await line.evaluate((one) => one.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(600)
    await mark(page)
    const top = () => line.evaluate((one) => one.getBoundingClientRect().top)
    const stood = await top()
    await page.clock.fastForward(60_000)
    installs(company)
    await holds(page)
    await page.clock.fastForward(60_000)
    await expect(old(page)).toHaveCount(1)
    expect(Math.abs((await top()) - stood)).toBeLessThan(1)
  })

  // Breaks: in systems.js, hand `returned` on as it is; or tell nothing where he is closer to something.
  test('a way closer that he took while the pieces did not come keeps its step', async ({ company, page }) => {
    test.slow()
    const step = () => page.evaluate(() => history.state as unknown)
    const sun = page.locator('.space-sun:not(.space-unseen)')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(drawNothing)
    await company.open()
    await page.locator('.space-title[data-task="T-0001"]').press('Enter')
    await expect.poll(step).toEqual({ inside: 'T-0001' })
    let come = () => {}
    company.held['page.rows'] = new Promise((done) => { come = done })
    delete company.answers['page.rows']
    await page.reload()
    await expect(sun).toBeVisible()
    await page.locator('.space-sky').focus()
    await page.keyboard.press('Tab')
    await expect(sun).toHaveCount(0)
    come()
    await expect(page.locator('.space-comes')).toBeHidden()
    await expect(page.locator('dialog.card')).toBeHidden()
    await expect.poll(step).toEqual({ inside: true })
    await page.goBack()
    await expect(sun).toBeVisible()
    expect(await step()).toBeNull()
  })
})
