// Made-up pieces of a task's plan.

import type { PlanRow } from '../page/answers.js'
import type { Company } from './open.js'

export const row = (id: string, state: PlanRow['state'], ...after: string[]): PlanRow =>
  ({ id, label: `The ${id}`, text: id, owners: [], taken: null, state, after, elsewhere: [], words: [] })

/** Gives the first task 4 open pieces and `over` finished ones, the others none, and answers its rows. */
export function big(company: Company, over: number) {
  const [first, ...others] = company.answers.tasks!.tasks
  first!.filled = { done: over, all: over + 4 }
  for (const task of others) task.filled = null
  const rows = [...Array.from({ length: over }, (_, i) => row(`Old ${i}`, 'done')), ...Array.from({ length: 4 }, (_, i) => row(`Piece ${i}`, 'waiting'))]
  company.answers['page.rows'] = { rows }
  return rows
}
