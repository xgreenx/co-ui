// The pictures that the tests take: a browser that can't take one now and then turns no test red.

import type { Page } from '@playwright/test'
import { expect, pictures, test } from './open.js'

const PICTURE = Buffer.from('a picture')

/** Takes pictures from a browser that fails with each of `errors` first; tells which files are missing and how often it was asked. */
function browser(...errors: string[]) {
  const missing: string[] = []
  let asked = 0
  const take: Page['screenshot'] = async () => {
    const error = errors[asked++]
    if (error) throw new Error(error)
    return PICTURE
  }
  return { screenshot: pictures(take, (path) => missing.push(path)), missing, asked: () => asked }
}
const NONE = 'page.screenshot: Protocol error (Page.captureScreenshot): Unable to capture screenshot'

// Break: go on without the first picture that fails.
test('a picture that the browser could not take is taken once more', async () => {
  const { screenshot, missing, asked } = browser(NONE)
  expect(await screenshot({ path: 'look.png' })).toBe(PICTURE)
  expect([missing, asked()]).toEqual([[], 2])
})

// Breaks: throw the second time too; or tell nobody.
test('a test goes on without a picture for a person, which its report names', async () => {
  const { screenshot, missing, asked } = browser(NONE, NONE)
  await screenshot({ path: 'look.png' })
  expect([missing, asked()]).toEqual([['look.png'], 2])
})

// Break: leave out the question for a path.
test('a picture that the test reads has to be there', async () => {
  await expect(browser(NONE, NONE).screenshot()).rejects.toThrow(NONE)
})

// Break: take every error for a picture that could not be taken.
test('another error of the browser stays one', async () => {
  const { screenshot, asked } = browser('Target page has been closed')
  await expect(screenshot({ path: 'look.png' })).rejects.toThrow('closed')
  expect(asked()).toBe(1)
})
