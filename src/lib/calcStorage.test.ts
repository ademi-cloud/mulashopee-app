import { describe, expect, it } from 'vitest'
import { parseSaved, START } from './calcStorage'

describe('parseSaved', () => {
  it('returns START for nothing or broken JSON', () => {
    expect(parseSaved(null)).toEqual(START)
    expect(parseSaved('{oops')).toEqual(START)
  })

  it('rejects an unknown cluster or seller type', () => {
    expect(parseSaved(JSON.stringify({ ...START, cluster: 'Beauty' })).cluster).toBe(START.cluster)
    expect(parseSaved(JSON.stringify({ ...START, input: { ...START.input, sellerType: 'shop' } })).input.sellerType).toBe('mp')
  })

  it('keeps valid saved values and fills missing ones', () => {
    const s = parseSaved(JSON.stringify({ cluster: 'FMCG', input: { price: 12, sellerType: 'mall' } }))
    expect(s.cluster).toBe('FMCG')
    expect(s.input.price).toBe(12)
    expect(s.input.sellerType).toBe('mall')
    expect(s.input.qty).toBe(START.input.qty)
    expect(s.target).toEqual(START.target)
  })

  it('turns saved nulls (from NaN) into empty numbers safely', () => {
    const s = parseSaved(JSON.stringify({ ...START, input: { ...START.input, price: null } }))
    expect(Number.isNaN(s.input.price)).toBe(true)
  })
})
