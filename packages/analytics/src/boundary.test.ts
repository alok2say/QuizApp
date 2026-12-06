import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, test } from 'vitest'

// The package must stay pluggable into any app, so it may import only its
// own files, Node built-ins and the libraries named in its package.json.
const SRC = join(__dirname)
const PKG = JSON.parse(readFileSync(join(SRC, '..', 'package.json'), 'utf8'))
const allowed = new Set([...Object.keys(PKG.dependencies ?? {}), ...Object.keys(PKG.peerDependencies ?? {}), 'vitest'])

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : [],
  )
}

function specifiers(source: string): string[] {
  // static, side-effect and dynamic imports; not method calls such as Buffer.from(...)
  return [...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]|\bimport\s+['"]([^'"]+)['"]/g)].map(
    (m) => m[1] ?? m[2] ?? m[3],
  )
}

describe('package boundary', () => {
  test('imports only its own files, node: built-ins and declared dependencies', () => {
    const offenders = files(SRC).flatMap((file) =>
      specifiers(readFileSync(file, 'utf8'))
        .filter((spec) => {
          if (spec.startsWith('node:')) return false
          if (spec.startsWith('.')) return relative(SRC, join(file, '..', spec)).startsWith('..')
          const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]
          return !allowed.has(name)
        })
        .map((spec) => `${relative(SRC, file)}: ${spec}`),
    )
    expect(offenders).toEqual([])
  })
})
