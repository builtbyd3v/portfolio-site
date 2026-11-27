import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import * as data from './portfolio.ts'

const PUBLIC = join(import.meta.dirname, '..', 'public')
const all = [...data.projects, ...data.openSource]

function strings(value: unknown, path = 'data'): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`))
  }
  return []
}

function hrefs(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(hrefs)
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) =>
      ['href', 'src', 'poster', 'still', 'resume', 'github', 'x', 'linkedin', 'url'].includes(k) &&
      typeof v === 'string'
        ? [v]
        : hrefs(v),
    )
  }
  return []
}

test('no field is an empty or whitespace-only string', () => {
  for (const [path, value] of strings(data)) {
    // Headline slots around the name may be empty and carry their joining spaces.
    if (/\.headline\[[02]\]$/.test(path)) continue
    assert.ok(value.length > 0, `${path} is empty`)
    assert.equal(value, value.trim(), `${path} has stray edge whitespace`)
  }
})

test('every link is https or a local file that exists in public/', () => {
  const links = hrefs(data)
  assert.ok(links.length > 15)
  for (const href of links) {
    if (href.startsWith('/')) {
      assert.ok(existsSync(join(PUBLIC, href)), `${href} is missing from public/`)
    } else {
      assert.doesNotThrow(() => new URL(href), href)
      assert.equal(new URL(href).protocol, 'https:', `${href} is not https`)
    }
  }
})

test('projects have unique ids, valid dates, a role, bullets, and a named headline', () => {
  const ids = all.map((p) => p.id)
  assert.equal(new Set(ids).size, ids.length, 'duplicate project id')
  for (const p of all) {
    assert.match(p.id, /^[a-z]+$/)
    assert.match(p.date, /^20\d\d-(0[1-9]|1[0-2])$/, `${p.id} date`)
    const [year, month] = p.date.split('-').map(Number)
    const label = new Date(Date.UTC(year, month - 1)).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
    assert.ok(p.meta.startsWith(`${label.toLowerCase()} ${year}`), `${p.id} meta does not start with its date`)
    assert.ok(p.headline[1].length > 0, `${p.id} headline name`)
    assert.ok(p.bullets.length >= 2, `${p.id} needs bullets`)
  }
})

test('bold markup is balanced in every bullet', () => {
  for (const p of all) {
    for (const bullet of p.bullets) {
      assert.equal(data.boldParts(bullet).length % 2, 1, `unbalanced ** in: ${bullet}`)
    }
  }
  assert.deepEqual(data.boldParts('a **b** c'), ['a ', 'b', ' c'])
})

test('contact email is valid and the resume points at the bundled pdf', () => {
  assert.match(data.contact.email, /^[^\s@]+@[^\s@]+\.[a-z]+$/)
  assert.equal(data.site.resume, '/resume.pdf')
})
