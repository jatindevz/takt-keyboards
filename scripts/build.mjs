import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderPages } from './render.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')
const src = join(root, 'src')
const assets = join(root, 'public')
const sources = new Map()
const versions = new Map()
const visiting = new Set()

// Browser URLs stay stable when a module moves between source directories.
for (const file of readdirSync(src, { recursive: true })) {
  if (!/\.(?:js|css)$/.test(file)) continue
  const name = basename(file)
  if (sources.has(name)) throw Error('Duplicate output filename: ' + name)
  sources.set(name, join(src, file))
}
rmSync(dist, { recursive: true, force: true })
cpSync(assets, dist, { recursive: true })

function compile(name) {
  if (versions.has(name)) return versions.get(name)
  if (visiting.has(name)) throw Error('Circular import: ' + name)
  visiting.add(name)
  const path = sources.get(name)
  if (!path) throw Error('Unknown entry point: ' + name)
  const text = readFileSync(path, 'utf8')
  // Keep import() lazy. The parent hash changes with any dependency.
  const output = text.replace(
    /((?:\bfrom\s+|\bimport\(\s*|\bimport\s+)['"])(\.\.?\/[\w./-]+\.js)(?=['"])/g,
    (_, prefix, specifier) => {
      const target = resolve(dirname(path), specifier)
      const file = basename(target)
      if (sources.get(file) === target) return prefix + './' + file + '?v=' + compile(file)
      const vendor = relative(assets, target).replaceAll('\\', '/')
      if (!vendor.startsWith('lib/')) throw Error('Unresolved import ' + specifier + ' in ' + name)
      readFileSync(target)
      return prefix + './' + vendor
    },
  )
  writeFileSync(join(dist, name), output)
  const version = createHash('sha256').update(output).digest('hex').slice(0, 12)
  versions.set(name, version)
  visiting.delete(name)
  return version
}
let pages = 0
renderPages((route, html) => {
  const dir = join(dist, route)
  mkdirSync(dir, { recursive: true })
  const content = html
    .replaceAll('./lib/', '/lib/')
    .replace(
      /(href|src)="\.\/([\w-]+\.(?:js|css))"/g,
      (_, attr, file) => attr + '="/' + file + '?v=' + compile(file) + '"',
    )
  writeFileSync(join(dir, 'index.html'), content)
  pages++
})
console.log('Built ' + pages + ' pages and ' + versions.size + ' source assets in dist/')
