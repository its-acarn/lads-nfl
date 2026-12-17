import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync } from 'fs'
import { join } from 'path'

const root = join(__dirname, '..')
const hubPath = join(root, 'public', 'hub.html')

function cardHrefs(html: string, sectionId: string): string[] {
  const section = html.match(new RegExp(`<section[^>]*id="${sectionId}"[^>]*>([\\s\\S]*?)</section>`))
  if (!section) return []
  return [...section[1].matchAll(/<a[^>]*class="card(?: [^"]*)?"[^>]*href="([^"]+)"/g)].map((m) => m[1])
}

describe('hub page', () => {
  it('hub.html exists', () => {
    expect(existsSync(hubPath)).toBe(true)
  })

  const html = existsSync(hubPath) ? readFileSync(hubPath, 'utf8') : ''
  const articles = cardHrefs(html, 'articles')
  const tools = cardHrefs(html, 'tools')

  it('links every article', () => {
    const files = readdirSync(join(root, 'public'))
      .filter((f) => f.endsWith('.html') && f !== 'hub.html' && f !== '404.html')
      .sort()
    expect([...articles].sort()).toEqual(files)
  })

  it('articles are newest first', () => {
    expect(articles).toEqual([
      'playoffs.html',
      'cup.html',
      'week-1.html',
      'waiver-wire.html',
      'dynasty-trades.html',
      'trade-ledger.html',
      'champions.html',
    ])
  })

  it('links every tool', () => {
    const pages = readdirSync(join(root, 'pages'))
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => f.replace(/\.tsx$/, ''))
      .filter((p) => p !== '_app' && p !== 'index')
      .sort()
    expect([...tools].sort()).toEqual(pages)
  })

  it('all hrefs are relative', () => {
    const all = [...articles, ...tools]
    expect(all.length).toBeGreaterThan(0)
    for (const href of all) expect(href).not.toMatch(/^(\/|[a-z]+:)/i)
  })

  it('has no script tag', () => {
    expect(html).not.toMatch(/<script/i)
  })
})
