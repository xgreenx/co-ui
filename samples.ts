// `page/answers` holds the answers of a made-up company, as `co` writes them at the commit that package.json names under
// `co`. `npm run samples -- <clone of co>` copies them from that commit and writes them into tests/samples.ts, where the
// page's types check each word. With `--check` it compares.

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import packed from './package.json' with { type: 'json' }

const THERE = 'crates/co-web/answers/'
const HERE = 'page/answers/'
const TYPED = 'tests/samples.ts'
/** The answers that the page never asks for: `page.stream` without `by_topic`, and what it reads from the stream alone. */
const UNASKED = ['page.stream', 'page.runs', 'page.merges', 'page.tasks', 'page.table', 'page.members', 'page.mail', 'page.waits', 'page.steps', 'page.switches', 'page.notes', 'page.gripes', 'page.wishes', 'page.roles', 'msg.traffic', 'versions.read']

const { values, positionals } = parseArgs({ options: { check: { type: 'boolean', default: false } }, allowPositionals: true })
const [clone] = positionals
if (!clone) throw new Error('npm run samples -- [--check] <clone of co>')

const git = (...args: string[]) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' })
const file = (path: string) => new URL(path, import.meta.url)

// GitHub hands out a fork's commit under the name of the repository too.
git('merge-base', '--is-ancestor', packed.co, 'origin/main')

const samples = git('ls-tree', '--name-only', packed.co, THERE)
  .split('\n')
  .filter(Boolean)
  .map((path) => ({ route: basename(path, '.json'), text: git('show', `${packed.co}:${path}`) }))
  .filter(({ route }) => !UNASKED.includes(route))
if (!samples.length) throw new Error(`no samples in ${THERE} at ${packed.co}`)

const typed = `// \`npm run samples\` writes this file from ${HERE}.

import type { Routes } from '../page/answers.js'

/** A sample for each route the page asks, and for those of co that it does not. */
export const samples: Omit<Routes, 'page.stream'> & Record<string, unknown> = {
${samples.map(({ route, text }) => `'${route}': ${text.trimEnd()},\n`).join('')}}
`

const theirs = new Map([...samples.map(({ route, text }) => [`${HERE}${route}.json`, text] as const), [TYPED, typed]])
const ours = new Map([...readdirSync(file(HERE)).map((name) => HERE + name), TYPED].map((path) => [path, readFileSync(file(path), 'utf8')]))
const other = [...new Set([...theirs.keys(), ...ours.keys()])].filter((path) => theirs.get(path) !== ours.get(path))

if (!values.check)
  for (const path of other) {
    const text = theirs.get(path)
    if (text === undefined) rmSync(file(path))
    else writeFileSync(file(path), text)
  }
console.log(`${samples.length} samples of co ${packed.co}; ${other.length ? `different: ${other.join(', ')}` : 'all the same'}`)
if (values.check && other.length) process.exitCode = 1
