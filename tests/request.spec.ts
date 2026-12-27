import type { Page } from '@playwright/test'
import type { SizedRequest } from '../page/answers.js'
import { type Company, expect, test } from './open.js'

const SITE: SizedRequest = { owner: 'acme', repo: 'site', number: 12, size: { files: 4, added: 1523, removed: 160 } }
const ADDRESS = 'https://github.com/acme/site/pull/12'
const SAYS = '4 files, +1,523 −160'

/** The item that asks for the merge names `requests`. */
const names = (company: Company, ...requests: SizedRequest[]) => {
  const item = company.answers.waits!.items.find(({ link }) => link)!
  item.requests = requests
  // The tile shows the first that waits.
  company.answers.waits!.items.sort((one) => (one === item ? -1 : 1))
  return item
}
const lines = (page: Page, where: string) => page.locator(where).locator('.request').filter({ visible: true })

/** Where he reads it, and what opens it. */
const PLACES: Record<string, { path: string, where: string, opens?: string }> = {
  'the list, folded': { path: '/#waits', where: '#waits .waits-line:first-child' },
  'the list': { path: '/#waits/2', where: '#waits' },
  'the tile of the card': { path: '/#task/T-0001', where: '#card .needs' },
  "the card's page": { path: '/#task/T-0001', where: '#card .page', opens: 'Open Waits for you' },
  'the chat': { path: '/#task/T-0001', where: '#card .log', opens: 'Chat' },
}

// Breaks: leave the lines out of `of` in press.js; or let the link stand in the button.
for (const [name, { path, where, opens }] of Object.entries(PLACES)) {
  test(`${name} names the pull request and its size beside the button that merges it`, async ({ company, page }, info) => {
    names(company, SITE)
    await company.open(path)
    if (opens) await page.locator('#card').getByRole('button', { name: new RegExp(`^${opens}`) }).first().click({ position: { x: 20, y: 12 } })
    const line = lines(page, where)
    await expect(line).toHaveCount(1)
    await expect(line).toHaveText(`${ADDRESS}${SAYS}`)
    const link = line.getByRole('link')
    await expect(link).toHaveAttribute('href', ADDRESS)
    await expect(link).toHaveAttribute('target', '_blank')
    const button = page.locator(where).locator('button.press').filter({ visible: true })
    await expect(button).toBeVisible()
    await expect(button.locator('.request')).toHaveCount(0)
    await line.scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('request.png') })
  })

  // Breaks: let the line wrap, or give it the width of its words.
  test(`${name} moves nothing as the size comes`, async ({ company, page }) => {
    const { size, ...bare } = SITE
    const item = names(company, bare)
    await company.open(path)
    if (opens) await page.locator('#card').getByRole('button', { name: new RegExp(`^${opens}`) }).first().click({ position: { x: 20, y: 12 } })
    const line = lines(page, where)
    await expect(line).toHaveText(ADDRESS)
    const button = page.locator(where).locator('button.press').filter({ visible: true })
    await page.waitForTimeout(600)
    const stood = await button.boundingBox()
    item.requests = [{ ...bare, size: size! }]
    company.move('waits')
    await expect(line).toHaveText(`${ADDRESS}${SAYS}`)
    const stands = await button.boundingBox()
    for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(stands![side] - stood![side]), side).toBeLessThan(1)
  })
}

// Break: name the first alone.
test('a button that merges several names each', async ({ company, page }) => {
  names(company, SITE, { owner: 'acme', repo: 'shop', number: 7, size: { files: 1, added: 2, removed: 0 } }, { owner: 'acme', repo: 'print', number: 9, size: null })
  await company.open('/#waits/2')
  await expect(lines(page, '#waits')).toHaveText([`${ADDRESS}${SAYS}`, 'https://github.com/acme/shop/pull/71 file, +2 −0', 'https://github.com/acme/print/pull/9'])
})

// Break: leave the way out wherever a request stands.
test('a link of the question that is none of its requests stands beside them', async ({ company, page }) => {
  names(company, SITE).link = 'https://github.com/acme/site/issues/3'
  await company.open('/#waits/2')
  await expect(lines(page, '#waits')).toHaveText(`${ADDRESS}${SAYS}`)
  await expect(page.locator('#waits').locator('a[href$="/issues/3"]').filter({ visible: true })).toHaveCount(1)
})

// Break: leave `ends` out of asks.js.
test('a question about a merge names it too, where no button merges here', async ({ company, page }) => {
  names(company, SITE).stand = null
  await company.open('/#waits/2')
  await expect(lines(page, '#waits')).toHaveText(`${ADDRESS}${SAYS}`)
  await expect(page.locator('#waits').getByRole('link', { name: 'Merge acme/site/pull/12' })).toBeVisible()
  await page.evaluate(() => { location.hash = '#task/T-0001' })
  await page.locator('#card').getByRole('button', { name: /^Chat/ }).click()
  await expect(lines(page, '#card .log')).toHaveText(`${ADDRESS}${SAYS}`)
})

// Break: let the owner's name give way with the start of the address.
test('at the width of a phone the start of the address is cut before the name of its owner', async ({ company, page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  names(company, { ...SITE, size: { files: 1, added: 12, removed: 3 } })
  await company.open('/#waits/2')
  const line = lines(page, '#waits')
  await expect(line).toHaveText(`${ADDRESS}1 file, +12 \u22123`)
  const cut = (part: string) => line.locator(part).evaluate((one) => one.scrollWidth - one.clientWidth)
  expect(await cut('.start')).toBeGreaterThan(0)
  expect(await cut('.whose')).toBe(0)
})

// Break: name a part of the address by a class that the interactions style.
test('a request keeps to its line after the interactions were open', async ({ company, page }) => {
  names(company, SITE)
  await company.open('/#ring')
  await expect(page.getByRole('region', { name: 'Interactions' }).locator('.owner')).toBeVisible()
  await page.evaluate(() => { location.hash = '#waits/2' })
  const line = lines(page, '#waits')
  await expect(line).toHaveText(`${ADDRESS}${SAYS}`)
  const parts = await line.locator('a > *').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()))
  expect(parts).toHaveLength(3)
  for (const [i, part] of parts.slice(1).entries()) {
    expect(part.left).toBeCloseTo(parts[i]!.right, 0)
    expect(part.top).toBeCloseTo(parts[0]!.top, 0)
  }
})

// Break: cut the end of the address, or let the size give way.
test('at the width of a phone the repository, the number and the size stand whole', async ({ company, page }, info) => {
  await page.setViewportSize({ width: 360, height: 740 })
  names(company, { ...SITE, owner: 'the-calendar-makers-of-acme' })
  await company.open('/#waits/2')
  const line = lines(page, '#waits')
  await expect(line).toBeVisible()
  for (const part of ['a > :last-child', '.size']) {
    // Of a word a fraction of a pixel too wide the browser cuts a whole letter.
    const cut = await line.locator(part).evaluate((one) => {
      const words = document.createRange()
      words.selectNodeContents(one)
      const box = [one, one.parentElement!].map((it) => it.getBoundingClientRect().right)
      return words.getBoundingClientRect().right - Math.min(...box)
    })
    expect(cut, part).toBeLessThan(0.02)
    await expect(line.locator(part)).toBeInViewport({ ratio: 0.98 })
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.screenshot({ path: info.outputPath('narrow.png') })
})
