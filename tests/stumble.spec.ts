import type { Page } from '@playwright/test'
import type { Stumbles } from '../page/answers.js'
import { type Company, expect, test } from './open.js'

/** The least time between two lists of faults. */
const EVERY = 30_000
/** What he typed, which no list may hold. */
const TYPED = 'my secret words'

async function open(company: Company, page: Page) {
  await page.clock.install()
  await company.open('/#priorities')
  await expect(page.locator('#priorities .orbits select').first()).toBeAttached()
}

/** An error the page did not catch, thrown at `file` of the page at line 210, column 7. */
const thrown = (page: Page, name: string, file: string) =>
  page.evaluate(([name, file, typed]) => {
    const error = new (name === 'TypeError' ? TypeError : Error)(typed)
    if (name !== 'TypeError') error.name = name
    dispatchEvent(new ErrorEvent('error', { error, message: typed, filename: file, lineno: 210, colno: 7 }))
  }, [name, file.startsWith('http') ? file : `http://page.test/${file}`, TYPED])

/** The lists that have come once the next turn has passed. */
async function turn(company: Company, page: Page, lists: number) {
  await page.clock.fastForward(EVERY)
  await expect.poll(() => company.stumbles.length).toBe(lists)
}

// Breaks: count by kind alone; send at once; leave `name` in for a name the server does not know.
test('an error is counted by kind and place and goes once in 30 s, with its name and where it stood', async ({ company, page }) => {
  await open(company, page)
  await thrown(page, 'TypeError', 'space/hands.js')
  await thrown(page, 'TypeError', 'space/hands.js')
  await thrown(page, 'NotOurs', 'space/hands.js')
  await page.clock.fastForward(EVERY - 1_000)
  expect(company.stumbles).toEqual([])
  await turn(company, page, 1)
  expect(company.stumbles[0]).toEqual({
    page: company.sum,
    stumbles: [
      { kind: 'error', name: 'TypeError', at: { file: 'space/hands.js', line: 210, column: 7 }, times: 2 },
      { kind: 'error', at: { file: 'space/hands.js', line: 210, column: 7 }, times: 1 },
    ],
  } satisfies Stumbles)
})

// Breaks: keep the place of a file of another site, or of a file that is no script.
test('a fault outside the page\'s own scripts goes without a place', async ({ company, page }) => {
  await open(company, page)
  await thrown(page, 'Error', 'https://elsewhere.test/space/hands.js')
  await thrown(page, 'Error', 'index.html')
  await turn(company, page, 1)
  expect(company.stumbles[0].stumbles).toEqual([{ kind: 'error', name: 'Error', times: 2 }])
})

// Breaks: leave out the listener of a promise nobody caught, or the capture of a lost picture.
test('a promise nobody caught and a lost picture of the space are told, and no word he typed leaves', async ({ company, page }) => {
  await open(company, page)
  await page.evaluate((typed) => {
    void Promise.reject(new Error(typed))
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.dispatchEvent(new Event('webglcontextlost'))
  }, TYPED)
  await thrown(page, 'TypeError', 'space/hands.js')
  await turn(company, page, 1)
  expect(company.stumbles[0].stumbles.map(({ kind }) => kind).sort()).toEqual(['error', 'picture', 'promise'])
  expect(JSON.stringify(company.stumbles)).not.toContain(TYPED)
})

// Breaks: tell a promise by its kind alone; read the address out of the error's own words.
test('a promise nobody caught is told with its error\'s name and the page\'s script that made it', async ({ company, page }) => {
  await open(company, page)
  await page.evaluate((typed) => {
    const error = new TypeError(`${typed} http://page.test/send.js:1:2`)
    const told = `TypeError: ${error.message}\n`
    Object.defineProperty(error, 'stack', {
      value: `${told}    at read (https://elsewhere.test/a.js:3:4)\n    at draw (http://page.test/space/hands.js:210:7)`,
    })
    void Promise.reject(error)
    const other = new TypeError(typed)
    Object.defineProperty(other, 'stack', { value: 'draw@http://page.test/space/hands.js:210:7\nread@[native code]' })
    void Promise.reject(other)
  }, TYPED)
  await turn(company, page, 1)
  expect(company.stumbles[0].stumbles).toEqual([
    { kind: 'promise', name: 'TypeError', at: { file: 'space/hands.js', line: 210, column: 7 }, times: 2 },
  ])
})

// Break: leave out the trace where the event names no script.
test('an error whose event names no script is placed by its trace', async ({ company, page }) => {
  await open(company, page)
  await page.evaluate((typed) => {
    const error = new TypeError(typed)
    Object.defineProperty(error, 'stack', { value: `TypeError: ${typed}\n    at draw (http://page.test/space/hands.js:210:7)` })
    dispatchEvent(new ErrorEvent('error', { error, message: typed }))
  }, TYPED)
  await turn(company, page, 1)
  expect(company.stumbles[0].stumbles).toEqual([
    { kind: 'error', name: 'TypeError', at: { file: 'space/hands.js', line: 210, column: 7 }, times: 1 },
  ])
})

// Break: count each `error` event.
test('a size that changes while sizes are told is no fault', async ({ company, page }) => {
  await open(company, page)
  const told = await page.evaluate(() => {
    const grows = document.body.appendChild(document.createElement('div'))
    const heard = Promise.withResolvers<string>()
    addEventListener('error', ({ message }) => heard.resolve(message), { once: true })
    const sizes = new ResizeObserver(() => { grows.style.height = `${grows.offsetHeight + 1}px` })
    sizes.observe(grows)
    return heard.promise.finally(() => sizes.disconnect())
  })
  expect(told).toContain('ResizeObserver')
  await thrown(page, 'TypeError', 'space/hands.js')
  await turn(company, page, 1)
  expect(company.stumbles[0].stumbles.map(({ kind, times }) => [kind, times])).toEqual([['error', 1]])
})

// Breaks: time the press from before the passkey; count a press answered within a second.
test('a press answered after more than a second is slow, with its word and its longest wait', async ({ company, page }) => {
  await open(company, page)
  const answer = Promise.withResolvers<{ refused: string }>()
  company.press = () => answer.promise
  const sent = page.evaluate(() => import('/send.js' as string).then(({ takeBack }) => takeBack(3)).catch(() => {}))
  await expect.poll(() => company.sent.length).toBe(1)
  await page.clock.runFor(2_400)
  answer.resolve({ refused: 'It runs already.' })
  await sent
  await page.evaluate(() => import('/send.js' as string).then(({ seen }) => seen('one', 'p')).catch(() => {}))
  await turn(company, page, 1)
  const [slow] = company.stumbles[0].stumbles
  expect(company.stumbles[0].stumbles).toHaveLength(1)
  expect(slow).toMatchObject({ kind: 'slow', press: 'take_back', times: 1 })
  expect(slow.kind === 'slow' && slow.ms).toBeGreaterThanOrEqual(2_400)
})

// Breaks: drop the list a 429 answered; ask again after a 404.
test('a list the server has no time for goes with the next, and a server without the address is asked once', async ({ company, page }) => {
  await open(company, page)
  company.stumbled = 429
  await thrown(page, 'TypeError', 'space/hands.js')
  await turn(company, page, 1)
  company.stumbled = 404
  await thrown(page, 'TypeError', 'space/hands.js')
  await turn(company, page, 2)
  expect(company.stumbles[1].stumbles).toEqual([
    { kind: 'error', name: 'TypeError', at: { file: 'space/hands.js', line: 210, column: 7 }, times: 2 },
  ])
  await thrown(page, 'TypeError', 'space/hands.js')
  await page.clock.fastForward(EVERY * 3)
  expect(company.stumbles).toHaveLength(2)
})
