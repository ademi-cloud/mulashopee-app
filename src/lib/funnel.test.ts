import { describe, expect, it } from 'vitest'
import { conversionPct, loadFunnel, periodRange, todayMyt } from './funnel'

describe('funnel helpers', () => {
  it('periodRange', () => {
    expect(periodRange('7d', '2026-12-06')).toEqual({ from: '2026-11-30', to: '2026-12-06' })
    expect(periodRange('30d', '2026-12-06')).toEqual({ from: '2026-11-07', to: '2026-12-06' })
    expect(periodRange('month', '2026-12-06')).toEqual({ from: '2026-12-01', to: '2026-12-06' })
    expect(periodRange('7d', '2026-03-02')).toEqual({ from: '2026-02-24', to: '2026-03-02' })
  })
  it('todayMyt', () => {
    expect(todayMyt(new Date('2026-12-05T16:30:00Z'))).toBe('2026-12-06')
    expect(todayMyt(new Date('2026-12-05T15:59:00Z'))).toBe('2026-12-05')
  })
  it('conversionPct', () => {
    expect(conversionPct(58, 96)).toBe('60.4%')
    expect(conversionPct(5, 0)).toBe('–')
  })
  it('loadFunnel calls rpc', async () => {
    const calls: unknown[] = []
    const data = { stages: { visitors: 1, signups: 0, readers: 0, paid: 0, coaching: 0 }, by_source: [], calc: { calc_use: 0, save: 0, share_wa: 0, pages: {} }, top_guides: [] }
    const client = { rpc: async (name: string, args: unknown) => { calls.push([name, args]); return { data, error: null } } }
    const got = await loadFunnel(client, 'month', '2026-12-06')
    expect(calls).toEqual([['funnel_summary', { p_from: '2026-12-01', p_to: '2026-12-06' }]])
    expect(got).toEqual(data)
    const bad = { rpc: async () => ({ data: null, error: { message: 'x' } }) }
    await expect(loadFunnel(bad, '7d', '2026-12-06')).rejects.toThrow('x')
  })
})

import { hasOver100 } from './funnel'
describe('hasOver100', () => {
  it('detects a step larger than the previous step', () => {
    expect(hasOver100({ visitors: 100, signups: 10, readers: 25, paid: 1, coaching: 0 })).toBe(true)
    expect(hasOver100({ visitors: 100, signups: 10, readers: 5, paid: 1, coaching: 0 })).toBe(false)
    expect(hasOver100({ visitors: 0, signups: 3, readers: 0, paid: 0, coaching: 0 })).toBe(false)
  })
})
