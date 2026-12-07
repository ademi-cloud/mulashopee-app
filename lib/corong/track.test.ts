import { describe, expect, it } from 'vitest'
import { parseTrack } from './track'

const V = '0b6c4b1e-5d2a-4c7e-9f00-1a2b3c4d5e6f'
const body = (o: Record<string, unknown>) => JSON.stringify({ visitor_id: V, event: 'visit', page: 'kalkulator', ref: 'tiktok', ...o })

describe('parseTrack', () => {
  it('accepts a valid event', () => {
    expect(parseTrack(body({}))).toEqual({ ok: true, row: { visitor_id: V, event: 'visit', page: 'kalkulator', ref: 'tiktok' } })
  })
  it('normalizes ref and falls back to terus', () => {
    expect(parseTrack(body({ ref: 'TikTok' }))).toMatchObject({ ok: true, row: { ref: 'tiktok' } })
    expect(parseTrack(body({ ref: '<script>' }))).toMatchObject({ ok: true, row: { ref: 'terus' } })
    expect(parseTrack(body({ ref: undefined }))).toMatchObject({ ok: true, row: { ref: 'terus' } })
  })
  it('rejects bad fields', () => {
    expect(parseTrack(body({ visitor_id: 'abc' }))).toEqual({ ok: false, status: 400 })
    expect(parseTrack(body({ visitor_id: V.toUpperCase() }))).toMatchObject({ ok: true })
    expect(parseTrack(body({ event: 'buy' }))).toEqual({ ok: false, status: 400 })
    expect(parseTrack(body({ page: 'admin' }))).toEqual({ ok: false, status: 400 })
    expect(parseTrack('not json')).toEqual({ ok: false, status: 400 })
    expect(parseTrack('[1]')).toEqual({ ok: false, status: 400 })
  })
  it('rejects big bodies', () => {
    expect(parseTrack(body({ x: 'a'.repeat(2000) }))).toEqual({ ok: false, status: 413 })
  })
})

import { sameOrigin } from './track'
describe('sameOrigin', () => {
  const h = (o: Record<string, string>) => new Headers(o)
  const url = 'https://mulashopee-app.pages.dev/api/track'
  it('rejects cross-site browser requests', () => {
    expect(sameOrigin(h({ 'sec-fetch-site': 'cross-site' }), url)).toBe(false)
    expect(sameOrigin(h({ origin: 'https://evil.example' }), url)).toBe(false)
  })
  it('accepts same-origin', () => {
    expect(sameOrigin(h({ 'sec-fetch-site': 'same-origin', origin: 'https://mulashopee-app.pages.dev' }), url)).toBe(true)
    expect(sameOrigin(h({}), url)).toBe(true)
  })
})

import { readBounded } from './track'
describe('readBounded', () => {
  const stream = (chunks: string[]) => new ReadableStream<Uint8Array>({ start(c) { for (const x of chunks) c.enqueue(new TextEncoder().encode(x)); c.close() } })
  it('returns text within limit', async () => {
    expect(await readBounded(stream(['{"a":', '1}']), 1024)).toBe('{"a":1}')
    expect(await readBounded(null, 1024)).toBe('')
  })
  it('stops reading past the limit', async () => {
    let pulled = 0
    const endless = new ReadableStream<Uint8Array>({ pull(c) { pulled++; c.enqueue(new Uint8Array(600)) } })
    expect(await readBounded(endless, 1024)).toBeNull()
    expect(pulled).toBeLessThan(5)
  })
})
