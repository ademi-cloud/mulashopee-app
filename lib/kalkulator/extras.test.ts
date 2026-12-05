import { describe, expect, it } from 'vitest'
import { calculate } from './calc'
import { DEFAULT_RATES, DEFAULT_SETTINGS, defaultRate } from './defaults'
import { compareScp, failedOrderFee, priceFor, suggest, withdrawFee } from './extras'
import type { CalcInput } from './types'

const S = DEFAULT_SETTINGS
const base: CalcInput = {
  sellerType: 'mp', price: 49.9, qty: 1, voucher: 5, ship: 4.9, cogs: 20, pack: 1, ratePct: 15.5,
  scp: false, campaign: false, preorder: false, newSeller: false, exempt: false, msme: false,
}

describe('suggest with ads', () => {
  it('ads alone causing a loss gives the loss tip', () => {
    const input = { ...base, cogs: 0, pack: 0, roas: 1.1 }
    const r = calculate(input, S)
    expect(r.profit).toBeLessThan(0)
    expect(suggest(r, input, S).map((x) => x.id)).toContain('loss')
  })
})

describe('priceFor', () => {
  it('priceFor reaches the RM target', () => {
    const p = priceFor({ kind: 'rm', value: 10 }, base, S)!
    expect(calculate({ ...base, price: p }, S).profit).toBeGreaterThanOrEqual(10)
    expect(calculate({ ...base, price: Math.round((p - 0.01) * 100) / 100 }, S).profit).toBeLessThan(10)
  })

  it('priceFor reaches the margin target', () => {
    const p = priceFor({ kind: 'pct', value: 20 }, base, S)!
    expect(calculate({ ...base, price: p }, S).marginPct!).toBeGreaterThanOrEqual(20)
    expect(calculate({ ...base, price: Math.round((p - 0.01) * 100) / 100 }, S).marginPct!).toBeLessThan(20)
  })

  it('priceFor returns null for impossible margin', () => {
    expect(priceFor({ kind: 'pct', value: 95 }, base, S)).toBeNull()
  })

  it('priceFor accounts for ads', () => {
    const plain = priceFor({ kind: 'rm', value: 10 }, base, S)!
    const withAds = priceFor({ kind: 'rm', value: 10 }, { ...base, roas: 8 }, S)!
    expect(withAds).toBeGreaterThan(plain)
    expect(calculate({ ...base, roas: 8, price: withAds }, S).profit).toBeGreaterThanOrEqual(10)
  })

  it('priceFor returns a price with 2 decimals', () => {
    const p = priceFor({ kind: 'rm', value: 7.33 }, base, S)!
    expect(Math.round(p * 100) / 100).toBe(p)
  })
})

describe('compareScp', () => {
  it('compareScp diff equals with minus without', () => {
    const c = compareScp(base, S, DEFAULT_RATES, 'Fashion')
    expect(c.with.fees.some((f) => f.key === 'scp')).toBe(true)
    expect(c.without.fees.some((f) => f.key === 'scp')).toBe(false)
    expect(c.diff).toBeCloseTo(c.with.profit - c.without.profit, 2)
  })

  it('uses the SCP default rate when the user kept the non-SCP default', () => {
    const c = compareScp({ ...base, ratePct: defaultRate(DEFAULT_RATES, 'mp', 'Fashion', false) }, S, DEFAULT_RATES, 'Fashion')
    expect(c.with.fees.find((f) => f.key === 'commission')!.detail).toContain('12.5%')
  })

  it('gives the same answer whether SCP is already switched on or not', () => {
    const off = compareScp({ ...base, scp: false, ratePct: defaultRate(DEFAULT_RATES, 'mp', 'Fashion', false) }, S, DEFAULT_RATES, 'Fashion')
    const on = compareScp({ ...base, scp: true, ratePct: defaultRate(DEFAULT_RATES, 'mp', 'Fashion', true) }, S, DEFAULT_RATES, 'Fashion')
    expect(on.diff).toBeCloseTo(off.diff, 2)
    expect(on.without.fees.find((f) => f.key === 'commission')!.detail).toContain('15.5%')
  })

  it('keeps the user rate when they typed their own', () => {
    const c = compareScp({ ...base, ratePct: 9 }, S, DEFAULT_RATES, 'Fashion')
    expect(c.with.fees.find((f) => f.key === 'commission')!.detail).toContain('9%')
  })
})

describe('other fees', () => {
  it('failedOrderFee adds the rebate and rounds up', () => {
    expect(failedOrderFee(10.5, 4.5, 6, S)).toEqual({ fsf: 15, rsf: 6, sst: 1.26, total: 22.26 })
    expect(failedOrderFee(10.501, 0, 0, S).fsf).toBe(10.51)
  })

  it('withdrawFee charges only after free withdrawals', () => {
    expect(withdrawFee(5, S)).toEqual({ paid: 2, weekly: 0.24, yearly: 12.48 })
    expect(withdrawFee(2, S)).toEqual({ paid: 0, weekly: 0, yearly: 0 })
  })
})

describe('suggest', () => {
  it('suggest flags a loss first', () => {
    const input = { ...base, cogs: 60 }
    const s = suggest(calculate(input, S), input)
    expect(s[0].id).toBe('loss')
    expect(s[0].action?.to).toBe('#harga')
  })

  it('suggest caps at three', () => {
    const input = { ...base, cogs: 60, voucher: 20, newSeller: true, ratePct: 30, scp: true }
    expect(suggest(calculate(input, S), input).length).toBeLessThanOrEqual(3)
  })

  it('suggest is empty for a healthy order', () => {
    const input = { ...base, price: 100, voucher: 0, cogs: 50, pack: 0, ratePct: 8 }
    const r = calculate(input, S)
    expect(r.marginPct!).toBeGreaterThan(15)
    expect(r.feePct!).toBeLessThan(20)
    expect(suggest(r, input)).toEqual([])
  })

  it('suggest warns about a big voucher', () => {
    const input = { ...base, price: 100, voucher: 15, cogs: 30, pack: 0, ratePct: 8 }
    expect(suggest(calculate(input, S), input).map((x) => x.id)).toContain('big-voucher')
  })
})
