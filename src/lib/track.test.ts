import { describe, expect, it } from 'vitest'
import { currentRef, track } from './track'
import type { KV } from '../../lib/corong/ref'

const memory = (init: Record<string, string> = {}): KV => {
  const map = new Map(Object.entries(init))
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) }
}
const V = '0b6c4b1e-5d2a-4c7e-9f00-1a2b3c4d5e6f'

describe('track', () => {
  it('track sends ref and visitor', () => {
    const sent: [string, string][] = []
    track('visit', 'kalkulator', { kv: memory({ 'mulashopee-ref': 'tiktok', 'mulashopee-visitor': V }), send: (u, b) => void sent.push([u, b]) })
    expect(sent).toHaveLength(1)
    expect(sent[0][0]).toBe('/api/track')
    expect(JSON.parse(sent[0][1])).toEqual({ visitor_id: V, event: 'visit', page: 'kalkulator', ref: 'tiktok' })
  })

  it('creates a visitor id once', () => {
    const kv = memory()
    const sent: string[] = []
    track('visit', 'landing', { kv, send: (_u, b) => void sent.push(b) })
    track('calc_use', 'kalkulator', { kv, send: (_u, b) => void sent.push(b) })
    const ids = sent.map((b) => JSON.parse(b).visitor_id)
    expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/)
    expect(ids[1]).toBe(ids[0])
    expect(JSON.parse(sent[0]).ref).toBe('terus')
  })

  it('admin browser sends nothing', () => {
    const sent: string[] = []
    track('visit', 'kalkulator', { kv: memory({ 'mulashopee-no-track': '1' }), send: (_u, b) => void sent.push(b) })
    expect(sent).toHaveLength(0)
  })

  it('track never throws', () => {
    expect(() => track('save', 'kalkulator', { kv: memory(), send: () => { throw new Error('x') } })).not.toThrow()
    const broken: KV = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => {} }
    expect(() => track('save', 'kalkulator', { kv: broken, send: () => {} })).not.toThrow()
  })

  it('currentRef defaults to terus', () => {
    expect(currentRef(memory())).toBe('terus')
    expect(currentRef(memory({ 'mulashopee-ref': 'ig' }))).toBe('ig')
  })
})

import { makeSend } from './track'
describe('makeSend', () => {
  it('falls back to fetch when sendBeacon throws or refuses', () => {
    for (const beacon of [() => { throw new Error('old browser') }, () => false]) {
      const fetched: string[] = []
      const send = makeSend({ sendBeacon: beacon as never }, ((u: string) => { fetched.push(u); return Promise.resolve(new Response(null)) }) as never)
      expect(() => send('/api/track', '{}')).not.toThrow()
      expect(fetched).toEqual(['/api/track'])
    }
  })
  it('uses beacon when it works', () => {
    const fetched: string[] = []
    makeSend({ sendBeacon: () => true }, ((u: string) => { fetched.push(u); return Promise.resolve(new Response(null)) }) as never)('/api/track', '{}')
    expect(fetched).toEqual([])
  })
})

describe('daily dedupe in browser', () => {
  it('sends each event/page once per Malaysia day', () => {
    const kv = memory()
    const sent: string[] = []
    const send = (_u: string, b: string) => void sent.push(JSON.parse(b).page)
    const day1 = new Date('2026-12-06T03:00:00Z')
    track('visit', 'kalkulator', { kv, send, now: day1 })
    track('visit', 'kalkulator', { kv, send, now: day1 })
    track('visit', 'landing', { kv, send, now: day1 })
    track('visit', 'kalkulator', { kv, send, now: new Date('2026-12-06T16:30:00Z') }) // 00:30 MYT 7 Dis
    expect(sent).toEqual(['kalkulator', 'landing', 'kalkulator'])
  })
})
