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
