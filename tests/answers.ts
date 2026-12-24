// The sample company's answers, as each test starts with them.

import type { Routes } from '../page/answers.js'
import { samples } from './samples.js'

/** The routes that answer with a sample; the test speaks for the others. */
export type Answers = Omit<Routes, 'page.follow'>

export const sample = (): Answers => structuredClone(samples)

export const marks = samples['page.follow']
