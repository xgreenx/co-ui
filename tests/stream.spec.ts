// The members come by `page.stream`: whole at first, then each change alone.

import type { Page } from '@playwright/test'
import { expect, hurry, test } from './open.js'

const seat = (page: Page, name: string) => page.getByRole('region', { name: 'Interactions' }).getByRole('button', { name })
const lost = (page: Page) => page.locator('#lost')

/** Hides the page or brings it back, as another tab in front of it does. */
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

// Breaks: forget what the page holds, and each change brings all members; or draw each seat anew, and the focus goes.
test('a member that changed comes alone, and the seat in focus keeps it', async ({ company, page }) => {
  await company.open('/#ring')
  await seat(page, 'dev-2').click()
  await expect(page.locator('#read')).toContainText('Read at')
  company.streamed = []
  company.answers['page.members']!.members.find(({ name }) => name === 'dev-1')!.state = 'stuck'
  company.move('staff')
  await expect.poll(() => company.streamed).toEqual([['{"member":"dev-1"}']])
  await expect(seat(page, 'dev-2')).toBeFocused()
  await expect(seat(page, 'dev-2')).toHaveAttribute('aria-pressed', 'true')
  expect(company.reads()).not.toContain('page.members')
})

// Break: show all members ever told, and one that went stays.
test('a member who left goes from the ring', async ({ company, page }) => {
  await company.open('/#ring')
  await expect(seat(page, 'dev-3')).toBeVisible()
  const { members } = company.answers['page.members']!
  members.splice(members.findIndex(({ name }) => name === 'dev-3'), 1)
  company.move('staff')
  await expect(seat(page, 'dev-3')).toHaveCount(0)
  await expect(seat(page, 'dev-1')).toBeVisible()
})

// Breaks: show old members as if they were new; or drop them where co can't read them.
test('members that co can’t read stay, and the page says so', async ({ company, page }) => {
  await company.open('/#ring')
  await expect(seat(page, 'dev-1')).toBeVisible()
  const crew = company.answers['page.members']
  const changes = company.changes.bind(company)
  let unread = true
  company.changes = (known) => {
    const held = changes(known)
    return held && (unread ? { ...held, whole: false, set: [{ unread: 'staff' }], gone: [] } : { ...held, gone: [{ unread: 'staff' }] })
  }
  crew!.members[0]!.state = 'stuck'
  company.move('staff')
  await expect(lost(page)).toHaveText('The members can’t be updated right now. You see the last state.')
  await expect(seat(page, 'dev-1')).toBeVisible()
  unread = false
  crew!.members[0]!.state = 'idle'
  company.move('staff')
  await expect(lost(page)).toBeEmpty()
})

// Break: ask on from the state held after an ask without an answer, and the page says for a minute that it has no members.
test('an ask without an answer is made again, though nothing changed', async ({ company, page }) => {
  await hurry(page)
  await company.open('/#ring')
  await expect(seat(page, 'dev-1')).toBeVisible()
  await page.route('**/answers/page.stream*', (route) => route.abort())
  company.answers['page.members']!.members[0]!.state = 'stuck'
  company.move('staff')
  await expect(lost(page)).toContainText('The members')
  await page.unroute('**/answers/page.stream*')
  await expect(lost(page)).toBeEmpty()
})

// Break: begin anew when the page is back, and it gets all of it once more.
test('a page that was hidden gets what it missed alone', async ({ company, page }) => {
  await company.open('/#ring')
  await expect(page.locator('#read')).toContainText('Read at')
  await hide(page, true)
  company.streamed = []
  company.answers['page.members']!.members.find(({ name }) => name === 'dev-2')!.state = 'stuck'
  await hide(page, false)
  await expect.poll(() => company.streamed.at(-1)).toEqual(['{"member":"dev-2"}'])
})
