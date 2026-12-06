import { describe, expect, it } from 'vitest'
import { captureRef, normalizeRef, pageOf, visitorId, type KV } from './ref'

const memory = (): KV & { map: Map<string, string> } => {
  const map = new Map<string, string>()
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) }
}

describe('normalizeRef', () => {
  it('normalizes and validates', () => {
    expect(normalizeRef(' TikTok ')).toBe('tiktok')
    expect(normalizeRef('ig_2026')).toBe('ig_2026')
    expect(normalizeRef('../x')).toBeNull()
    expect(normalizeRef('a'.repeat(31))).toBeNull()
    expect(normalizeRef('a'.repeat(30))).toBe('a'.repeat(30))
    expect(normalizeRef('')).toBeNull()
    expect(normalizeRef(null)).toBeNull()
  })
})

describe('pageOf', () => {
  it('maps paths to pages', () => {
    expect(pageOf('/kalkulator/produk')).toBe('kalkulator')
    expect(pageOf('/kalkulator')).toBe('kalkulator')
    expect(pageOf('/')).toBe('landing')
    expect(pageOf('/login')).toBe('login')
    expect(pageOf('/ahli/panduan/12')).toBe('panduan')
    expect(pageOf('/ahli/panduan')).toBe('panduan')
    expect(pageOf('/admin')).toBe('lain')
    expect(pageOf('/kalkulatorx')).toBe('lain')
  })
})

describe('captureRef', () => {
  it('captureRef keeps first touch', () => {
    const kv = memory()
    expect(captureRef(kv, '?ref=tiktok')).toBe('tiktok')
    expect(captureRef(kv, '?ref=ig')).toBe('tiktok')
  })
  it('captureRef without ref', () => {
    const kv = memory()
    expect(captureRef(kv, '')).toBe('terus')
    expect(kv.map.size).toBe(0)
  })
  it('captureRef ignores invalid', () => {
    const kv = memory()
    expect(captureRef(kv, '?ref=%3Cscript%3E')).toBe('terus')
    expect(captureRef(kv, '?ref=wa')).toBe('wa')
  })
  it('captureRef survives broken storage', () => {
    const kv: KV = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') }, removeItem: () => {} }
    expect(captureRef(kv, '?ref=ig')).toBe('ig')
  })
})

describe('visitorId', () => {
  it('visitorId is stable', () => {
    const kv = memory()
    let n = 0
    const gen = () => `00000000-0000-4000-8000-00000000000${++n}`
    const a = visitorId(kv, gen)
    expect(visitorId(kv, gen)).toBe(a)
    expect(n).toBe(1)
  })
})
