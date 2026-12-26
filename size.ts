// The bytes that go over the line as a browser opens the page: its own files, which are the document, its styles, and
// each script that the first one imports at once. Text counts as `co` sends it, packed with gzip.

import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { build } from 'esbuild'

export const MOST = 64_000

const file = (path: string) => new URL(`page/${path}`, import.meta.url).pathname
const packed = promisify(gzip)

/** The bytes that `co` sends for the file at `path` that holds `body`: it packs text alone. */
export async function sent(path: string, body: Buffer): Promise<number> {
  return /\.(html|css|js)$/.test(path) ? (await packed(body)).length : body.length
}

/** Follows the static imports; what is imported once a view opens is left out. */
export async function opening(): Promise<number> {
  const page = await readFile(file('index.html'), 'utf8')
  const styles = [...page.matchAll(/<link rel="stylesheet" href="\/([^"]+)"/g)].map(([, path]) => path)
  const { metafile } = await build({
    absWorkingDir: file('.'),
    entryPoints: ['main.js'],
    bundle: true,
    format: 'esm',
    write: false,
    metafile: true,
  })
  const files = new Set(['index.html', ...styles, 'main.js'])
  for (const path of files)
    for (const { path: next, kind } of metafile.inputs[path]?.imports ?? [])
      if (kind === 'import-statement') files.add(next)
  const sizes = await Promise.all([...files].map(async (path) => sent(path, await readFile(file(path)))))
  return sizes.reduce((all, size) => all + size, 0)
}

if (import.meta.main) {
  const bytes = await opening()
  console.log(`The page opens with ${bytes} bytes over the line; it must stay under ${MOST}.`)
  process.exitCode = bytes < MOST ? 0 : 1
}
