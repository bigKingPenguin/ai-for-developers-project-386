import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@hey-api/openapi-ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const yaml = 'contract/openapi.yaml'
const sdk = 'frontend/src/api/generated'
const go = 'backend/internal/api/generated'
const outputs = [yaml, sdk, go]

async function generate(destination) {
  const spec = join(destination, yaml)
  execFileSync(join(root, 'contract/node_modules/.bin/tsp'), [
    'compile', '.', '--output-dir', dirname(spec),
  ], { cwd: join(root, 'contract'), stdio: 'inherit' })
  await createClient({
    input: spec,
    output: join(destination, sdk),
    logs: { file: false },
    plugins: ['@hey-api/typescript', '@hey-api/sdk', '@hey-api/client-fetch'],
  })
  await mkdir(join(destination, go), { recursive: true })
  execFileSync('go', ['tool', 'oapi-codegen', '-config', '../contract/oapi-codegen.yaml',
    '-o', join(destination, go, 'api.gen.go'), spec], { cwd: join(root, 'backend'), stdio: 'inherit' })
}

async function files(base, path) {
  try {
    const entries = await readdir(join(base, path), { withFileTypes: true })
    return (await Promise.all(entries.map(entry => files(base, join(path, entry.name))))).flat()
  } catch (error) {
    if (error.code === 'ENOENT') return []
    if (error.code === 'ENOTDIR') return [path]
    throw error
  }
}

const [mode, destination] = process.argv.slice(2)
if (mode === 'emit' && destination) {
  await generate(resolve(destination))
} else if (['check', 'update'].includes(mode)) {
  const temp = await mkdtemp(join(tmpdir(), 'booking-contract-'))
  try {
    await generate(temp)
    for (const path of outputs) {
      if (mode === 'update') {
        await mkdir(dirname(join(root, path)), { recursive: true })
        await rm(join(root, path), { recursive: true, force: true })
        await cp(join(temp, path), join(root, path), { recursive: true })
        continue
      }
      const expected = await files(temp, path)
      const actual = await files(root, path)
      for (const name of new Set([...expected, ...actual])) {
        const same = expected.includes(name) && actual.includes(name) &&
          (await readFile(join(root, name))).equals(await readFile(join(temp, name)))
        if (!same) {
          console.error(`Generated file differs: ${name}`)
          process.exitCode = 1
        }
      }
    }
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
} else {
  throw new Error('Expected check, update or emit <directory>')
}
