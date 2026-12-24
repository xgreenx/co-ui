// The samples in tests/answers are those of the program the page is written for: `co` at the commit that package.json
// names under `co`. `npm run samples -- <clone of co>` copies them from that commit, and with `--check` it compares.

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import packed from './package.json' with { type: 'json' }

const THERE = 'web/tests/answers/'
const HERE = new URL('tests/answers/', import.meta.url)

/** What the program writes at the head of a sample. A file without it is written by hand. */
const WRITTEN = '// `cargo run -p co-web --example samples` writes this file.\n'

const { values, positionals } = parseArgs({ options: { check: { type: 'boolean', default: false } }, allowPositionals: true })
const [clone] = positionals
if (!clone) throw new Error('npm run samples -- [--check] <clone of co>')

const git = (...args: string[]) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' })

// GitHub hands out a fork's commit under the name of the repository too.
git('merge-base', '--is-ancestor', packed.co, 'origin/main')

const samples = (files: [name: string, text: string][]) => new Map(files.filter(([, text]) => text.startsWith(WRITTEN)))

const theirs = samples(
  git('ls-tree', '--name-only', packed.co, THERE)
    .split('\n')
    .filter(Boolean)
    // The types stand in another folder here.
    .map((path) => [path.slice(THERE.length), git('show', `${packed.co}:${path}`).replace("'../../answers.js'", "'../../page/answers.js'")]),
)
if (!theirs.size) throw new Error(`no samples in ${THERE} at ${packed.co}`)

const ours = samples(readdirSync(HERE).map((name) => [name, readFileSync(new URL(name, HERE), 'utf8')]))
const other = [...new Set([...theirs.keys(), ...ours.keys()])].filter((name) => theirs.get(name) !== ours.get(name))

if (!values.check)
  for (const name of other) {
    const text = theirs.get(name)
    if (text === undefined) rmSync(new URL(name, HERE))
    else writeFileSync(new URL(name, HERE), text)
  }
console.log(`${theirs.size} samples of co ${packed.co}; ${other.length ? `different: ${other.join(', ')}` : 'all the same'}`)
if (values.check && other.length) process.exitCode = 1
