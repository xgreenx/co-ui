// The styles that come with a script once it is asked for.

import { expect, test } from './open.js'

const SCRIPTS = [
  'card', 'disk', 'notes', 'review', 'ring/ring', 'roles', 'say/fields', 'space/systems', 'together', 'viewer', 'waits',
]

/**
 * Safari 26.3 hands a script that waits while it loads to a second asker before it has run. The browsers here do not, so
 * no script may wait. Break: let one of them `await` its style at its top.
 */
test('each script loads while no style comes', async ({ company, page }) => {
  await company.open()
  // Nothing of the page has asked for a script or a style here.
  await page.goto('http://page.test/frame.css')
  await page.route('**/*.css', (route) => route.abort())
  const failed = await page.evaluate(async (scripts) => {
    const all = await Promise.allSettled(scripts.map((script) => import(`/${script}.js`)))
    return all.flatMap((one, at) => (one.status === 'rejected' ? [`${scripts[at]}: ${one.reason}`] : []))
  }, SCRIPTS)
  expect(failed).toEqual([])
})

/** Breaks, each in turn: leave out of views.js the style of one of these views. */
for (const [view, style] of [
  ['disk', 'disk.css'], ['notes', 'notes.css'], ['ring', 'ring/ring.css'], ['roles', 'roles.css'], ['waits', 'ask.css'],
  ['waits', 'together.css'],
] as const)
  test(`${view} shows nothing before ${style} is there`, async ({ company, page }) => {
    company.missing = { files: [style], told: false }
    await company.open(`/#${view}`)
    await expect(page.locator('#read')).toContainText('Read at')
    // Its script and what it shows come without the style.
    await page.waitForTimeout(500)
    await expect(page.locator(`#${view}`)).toBeEmpty()
  })

/** Breaks, each in turn: leave out of say.js one of the two styles of the forms. */
for (const style of ['ask.css', 'say/field.css'])
  test(`a form opens no sooner than ${style} is there`, async ({ company, page }) => {
    company.missing = { files: [style], told: false }
    await company.open('/#runs')
    await expect(page.locator('#read')).toContainText('Read at')
    await company.unfold()
    await page.getByRole('button', { name: 'New task' }).click()
    await page.waitForTimeout(500)
    await expect(page.locator('dialog.say')).toHaveCount(0)
  })
