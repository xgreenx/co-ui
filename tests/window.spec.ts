import type { Page } from '@playwright/test'
import { type Company, expect, rest, test } from './open.js'

const form = (page: Page) => page.locator('dialog.say[open]')
const more = (page: Page) => page.locator('#under:popover-open')
const back = (page: Page) => page.evaluate(() => history.back())

/** The view that lies under the page's own steps, and then the first question's card, as a press on the number leads there. */
async function card(company: Company, page: Page) {
  await company.open('/#priorities')
  await page.locator('#needs').click()
  await expect(page.locator('#card')).toBeVisible()
  await rest(page)
}

for (const name of ['Later', 'Another answer'])
  // Break: let the window put no step into the history: the card goes and the window stays.
  test(`"back" closes "${name}" and leaves its card, a second one closes the card`, async ({ company, page }) => {
    await card(company, page)
    const at = page.url()
    await page.locator('#card').getByRole('button', { name }).first().click()
    await expect(form(page)).toBeVisible()
    await back(page)
    await expect(form(page)).toBeHidden()
    await expect(page.locator('#card')).toBeVisible()
    expect(page.url()).toBe(at)
    await back(page)
    await expect(page.locator('#card')).toBeHidden()
    await expect(page).toHaveURL(/#priorities$/)
  })

// Break: leave the step where it is when a window is closed by its own button.
test('a window closed by its own button leaves no step behind', async ({ company, page }) => {
  await card(company, page)
  await page.locator('#card').getByRole('button', { name: 'Another answer' }).first().click()
  await form(page).getByRole('button', { name: 'Not now' }).click()
  await expect(form(page)).toBeHidden()
  await expect.poll(() => page.evaluate(() => 'window' in (history.state ?? {}))).toBe(false)
  await back(page)
  await expect(page.locator('#card')).toBeHidden()
  await expect(page).toHaveURL(/#priorities$/)
})

// Break: let a step whose window is gone stand like any other: it takes one more "back" to leave the card.
test('"forward" to a window that is gone stays at its card', async ({ company, page }) => {
  await card(company, page)
  await page.locator('#card').getByRole('button', { name: 'Another answer' }).first().click()
  await expect(form(page)).toBeVisible()
  await back(page)
  await expect(form(page)).toBeHidden()
  await page.evaluate(() => {
    const told = Object.assign(window, { steps: 0 })
    addEventListener('popstate', () => void told.steps++)
    history.forward()
  })
  // There, and back again.
  await expect.poll(() => page.evaluate(() => (window as unknown as { steps: number }).steps)).toBe(2)
  await expect(form(page)).toBeHidden()
  await expect(page.locator('#card')).toBeVisible()
  await back(page)
  await expect(page.locator('#card')).toBeHidden()
  await expect(page).toHaveURL(/#priorities$/)
})

// Break: throw the fields away with the window.
test('half a sentence is still there after "back"', async ({ company, page }) => {
  await card(company, page)
  const answer = page.locator('#card').getByRole('button', { name: 'Another answer' }).first()
  await answer.click()
  await form(page).getByRole('textbox').fill('Half a sen')
  await back(page)
  await expect(form(page)).toBeHidden()
  await rest(page)
  await answer.click()
  await expect(form(page).getByRole('textbox')).toHaveValue('Half a sen')
})

// Breaks: give "More" no step, and the page is left; or give the form a second one, and it takes two to be back.
test('"back" closes "More", and the form that was opened from it', async ({ company, page }) => {
  // In a wide window "New task" stands beside "More", not in it.
  await page.setViewportSize({ width: 390, height: 750 })
  await company.open('/#priorities')
  await page.locator('#more').click()
  await expect(more(page)).toBeVisible()
  // The step comes with the browser's word that it opened, a moment after it is seen.
  await expect.poll(() => page.evaluate(() => 'window' in (history.state ?? {}))).toBe(true)
  await back(page)
  await expect(more(page)).toBeHidden()
  await expect(page).toHaveURL(/#priorities$/)
  await page.locator('#more').click()
  await more(page).getByRole('button', { name: 'New task' }).click()
  await expect(form(page)).toBeVisible()
  await back(page)
  await expect(form(page)).toBeHidden()
  await expect(page).toHaveURL(/#priorities$/)
  await expect.poll(() => page.evaluate(() => 'window' in (history.state ?? {}))).toBe(false)
})

// Breaks: take a link in "More" for a "back", and its view does not come; or stop at the step that lies under it; or let
// the view keep the window's state, as WebKit does, and "back" from what is opened next leads past it.
test('a view opened from "More" comes, a "back" leads to it, and one more out of it', async ({ company, page }) => {
  await company.open('/#priorities')
  await page.locator('#more').click()
  await more(page).getByRole('link', { name: 'Roles' }).click()
  await expect(page).toHaveURL(/#roles$/)
  await expect(page.locator('#roles')).toBeVisible()
  await expect(more(page)).toBeHidden()
  await page.locator('#roles').getByRole('link', { name: 'Reviewer' }).click()
  await expect(page).toHaveURL(/#roles\/.+/)
  await back(page)
  await expect(page).toHaveURL(/#roles$/)
  await expect.poll(() => page.evaluate(() => history.state?.window)).toBeUndefined()
  await back(page)
  await expect(page).toHaveURL(/#priorities$/)
  await expect(page.locator('#priorities')).toBeVisible()
  await expect.poll(() => page.evaluate(() => 'window' in (history.state ?? {}))).toBe(false)
})

// Break: let a link beside the window go at once: the step's own way back takes the new view away again.
test('a tab pressed while "More" stands open leads to its view', async ({ company, page }) => {
  await company.open('/#priorities')
  await page.locator('#more').click()
  await expect(more(page)).toBeVisible()
  // One tap closes the window and presses the tab, before the window's step is gone.
  await page.evaluate(() => {
    const under = document.getElementById('under')!
    under.addEventListener('toggle', () => document.getElementById('to-waits')!.click(), { once: true })
    under.hidePopover()
  })
  await expect(page.locator('#waits')).toBeVisible()
  // The way back of the window's step would come in this time.
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/#waits/)
  await expect(page.locator('#waits')).toBeVisible()
  await back(page)
  await expect(page).toHaveURL(/#priorities$/)
})

// Break: let it wait for the window's step without closing the window: the key does nothing.
test('a tab reached by key while "More" stands open closes it and leads to its view', async ({ company, page }) => {
  await company.open('/#priorities')
  await page.locator('#more').click()
  await expect(more(page)).toBeVisible()
  await page.locator('#to-waits').press('Enter')
  await expect(page.locator('#waits')).toBeVisible()
  await expect(more(page)).toBeHidden()
  await back(page)
  await expect(page).toHaveURL(/#priorities$/)
})

// Break: leave the step of a window that the load took away.
test('a page loaded anew under a window has no step of it', async ({ company, page }) => {
  await card(company, page)
  await page.locator('#card').getByRole('button', { name: 'Another answer' }).first().click()
  await expect(form(page)).toBeVisible()
  await page.reload()
  await expect(page.locator('#card')).toBeVisible()
  await expect.poll(() => page.evaluate(() => 'window' in (history.state ?? {}))).toBe(false)
  await back(page)
  await expect(page.locator('#card')).toBeHidden()
  await expect(page).toHaveURL(/#priorities$/)
})
