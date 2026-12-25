// The signs that stand beside a planet and at the sun, under a mouse.

import { drawNothing, expect as soon, plain, test } from './open.js'

test.use({ deep: true })
test.beforeEach(async ({ isMobile, page }) => {
  test.skip(isMobile, 'its browser draws no 3D here')
  test.slow()
  await page.addInitScript(drawNothing)
  // The planets stand still, so a sign keeps its place.
  await page.emulateMedia({ reducedMotion: 'reduce' })
})
const expect = soon.configure({ timeout: 30_000 })

// Break: let `at` in hands.js know a planet by its words alone: a press on the sign's middle opens nothing.
for (const [sign, name] of [['the red mark', 'Blocked'], ['the letter', '2 new to read']] as const)
  test(`${sign} beside a planet takes a press on its whole face`, async ({ company, page }) => {
    plain(company)
    const { tasks } = company.answers['page.tasks']!
    tasks[3]!.blockers = [{ id: 'B1', by: 'dev-1', what: 'The key', to: 'dev-2', since: '2026-05-04T10:35:00Z' }]
    company.answers['page.mail'] = { tasks: [{ task: 'T-0005', unread: 2 }] }
    await company.open()
    const one = page.getByRole('img', { name })
    await expect(one).toBeVisible()
    await expect(one).not.toHaveClass(/space-unseen/)
    const { width, height } = (await one.boundingBox())!
    for (const x of [1, width / 2, width - 1]) {
      const at = (await one.boundingBox())!
      await page.mouse.move(at.x + x, at.y + height / 2)
      await expect(page.locator('.space-sky.space-over'), `${x} px from its left`).toHaveCount(1)
      await page.mouse.click(at.x + x, at.y + height / 2)
      await expect(page.getByRole('dialog', { name: tasks[name === 'Blocked' ? 3 : 4]!.title! })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('#card')).toBeHidden()
      await expect(one).not.toHaveClass(/space-unseen/)
    }
  })

// Break: leave `asks` out of what main.js gives the space: the number at the sun leads to the list.
test('both red numbers open the first task that waits, and Escape leads back', async ({ company, page }) => {
  await company.open()
  for (const number of ['.space-sun:not(.space-unseen)', '#needs']) {
    await page.locator(number).click()
    await expect(page.getByRole('dialog', { name: 'Garden shop' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'What waits for you' })).toContainText('1 of')
    await page.keyboard.press('Escape')
    await expect(page.locator('#card')).toBeHidden()
    await expect(page.locator('.space-sky')).toBeVisible()
    expect(new URL(page.url()).hash).toBe('')
  }
})
