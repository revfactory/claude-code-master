import { readdir, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = await Promise.all(entries.map(entry => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  }))
  return files.flat()
}

const docs = (await walk('content')).filter(path => /\.mdx?$/.test(path))
const expected = docs.map(path => {
  const route = relative('content', path).split(sep).join('/')
    .replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '')
  return join('out', route, 'index.html')
})
expected.push('out/404.html', 'out/_pagefind/pagefind.js',
  'out/_pagefind/pagefind-entry.json', 'out/favicon.svg',
  'out/everything-claude-coding.png', 'out/_headers')

for (const path of expected) {
  const info = await stat(path)
  if (!info.isFile() || info.size === 0) throw new Error('Missing or empty file: ' + path)
}

const files = await walk('out')
if (files.length > 20000) throw new Error('Cloudflare Pages file limit exceeded')
let total = 0
for (const path of files) {
  const { size } = await stat(path)
  if (size > 25 * 1024 * 1024) throw new Error('Cloudflare Pages file size limit exceeded: ' + path)
  total += size
}
console.log('Static export verified:', docs.length, 'documentation pages,',
  files.length, 'files,', (total / 1024 / 1024).toFixed(2), 'MiB')
