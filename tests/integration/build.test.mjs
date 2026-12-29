import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
const files = readdirSync('dist', { recursive: true })
test('Every route and local dependency exists and all version hashes match', () => {
  const origin = 'https://store.example'
  assert.equal(files.filter((f) => f.endsWith('index.html')).length, 14)
  for (const name of files.filter((f) => /\.(js|css|html)$/.test(f) && !f.startsWith('lib/'))) {
    const text = readFileSync(join('dist', name), 'utf8')
    const refs = name.endsWith('.html')
      ? /(?:src|href)="([^"#]+)"/g
      : name.endsWith('.css')
        ? /url\((\.\/[^)]+)\)/g
        : /(?:from\s+|import\(\s*|import\s+)['"](\.\.?\/[^'"]+)['"]/g
    for (const [, spec] of text.matchAll(refs)) {
      const url = new URL(spec, new URL(name, origin))
      if (url.origin !== origin) continue
      const target = join('dist', url.pathname, url.pathname.endsWith('/') ? 'index.html' : '')
      assert.ok(statSync(target).isFile(), name + ' links to ' + target)
      if (url.searchParams.has('v')) {
        const digest = createHash('sha256').update(readFileSync(target)).digest('hex').slice(0, 12)
        assert.equal(url.searchParams.get('v'), digest, target)
      }
    }
  }
  assert.ok(!files.some((f) => /(?:^|\/)(?:\.git|\.openai|\.env|node_modules|tests)(?:[/.]|$)/.test(f)))
})

test('Both 3D entry points remain lazy', () => {
  for (const [entry, viewer] of [
    ['detail', 'preview'],
    ['app', 'scene'],
  ]) {
    const source = readFileSync('dist/' + entry + '.js', 'utf8')
    assert.ok(source.includes("import('./" + viewer + '.js?v='))
  }
})
