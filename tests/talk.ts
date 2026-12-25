// What the tests of the chat begin with.

import type { Page } from '@playwright/test'
import type { Said, Talk } from '../page/answers.js'
import type { Company } from './open.js'

export const said = (n: number): Extract<Said, { kind: 'said' }> => ({ place: `p${n}`, day: '2026-05-01', at: null, kind: 'said', text: `Sentence ${n}`, settled: [] })
/** The sentences from the newest number down to the oldest. */
export const page = (newest: number, oldest: number, next: string | null = null): Talk => ({
  entries: Array.from({ length: newest - oldest + 1 }, (_, i) => said(newest - i)),
  next,
  hidden: 0,
})

/** The card of a task with its talk open. @param stands whether the card stands already */
export async function opened(company: Company, page: Page, task = 'T-0001', stands = false) {
  if (!stands) await company.open(`/#task/${task}`)
  await page.getByRole('button', { name: /^Chat/ }).click()
  return page.locator('#card .talk')
}

export const about = (company: Company) => company.sent.flatMap((sent) => (sent.send === 'word' ? [sent] : []))

/** Lets the company write each word down. */
export function answering(company: Company) {
  company.press = (sent) => {
    if (sent.send === 'ask') return { ask: { sentence: 'About Garden shop: a line', mark: 'c4' } }
    if (sent.send === 'word') return { said: { id: 'W-0009', sentence: 'About Garden shop: a line', undoable: false } }
  }
}

/** The talk of a task in a company that writes each word down, with the field below it. */
export async function writing(company: Company, page: Page, stands = false) {
  answering(company)
  const talk = await opened(company, page, 'T-0001', stands)
  return { talk, text: talk.getByRole('textbox', { name: 'Write here' }), send: talk.getByRole('button', { name: 'Send', exact: true }) }
}

/** Waits until the chat has grown into its place: until then its buttons move away from under a press. */
export const grown = (page: Page) =>
  page.locator('#card .page').evaluate(async (one) => void (await Promise.all(one.getAnimations().map(({ finished }) => finished))))
