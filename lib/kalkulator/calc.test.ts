import { describe, expect, it } from 'vitest'
import { calculate } from './calc'
import { DEFAULT_SETTINGS } from './defaults'
import { oracle } from './oracle.test-helper'
import type { CalcInput } from './types'

const base: CalcInput = {
  sellerType: 'mp', price: 49.9, qty: 1, voucher: 5, ship: 4.9, cogs: 20, pack: 1, ratePct: 14,
  scp: false, campaign: false, preorder: false, newSeller: false, exempt: false, msme: false,
}

const cases: [string, Partial<CalcInput>][] = [
  ['artifact default', {}],
  ['Mall', { sellerType: 'mall', ratePct: 18 }],
  ['SCP', { scp: true, ratePct: 12.5 }],
  ['SCP on campaign day', { scp: true, campaign: true, ratePct: 12.5 }],
  ['pre-order', { preorder: true }],
  ['new seller (marketplace)', { newSeller: true }],
  ['new seller (mall still pays commission)', { sellerType: 'mall', newSeller: true, ratePct: 18 }],
  ['exempt essential goods', { exempt: true }],
  ['quantity 3', { qty: 3 }],
  ['no voucher', { voucher: 0 }],
  ['SCP cap hit', { scp: true, campaign: true, price: 2500, voucher: 0 }],
]

describe('calculate matches the artifact', () => {
  for (const [name, over] of cases) {
    it(`matches the artifact for ${name}`, () => {
      const input = { ...base, ...over }
      const r = calculate(input, DEFAULT_SETTINGS)
      const o = oracle(input)
      expect(r.payout).toBeCloseTo(o.payout, 2)
      expect(r.totalFees).toBeCloseTo(o.total, 2)
      expect(r.profit).toBeCloseTo(o.profit, 2)
      expect(r.selling).toBeCloseTo(o.selling, 2)
      expect(Object.fromEntries(r.fees.map((f) => [f.key, f.amount]))).toEqual(o.fees)
    })
  }
})

describe('calculate', () => {
  it('transaction fee is rounded up', () => {
    const r = calculate({ ...base, price: 10.01, ship: 0, voucher: 0 }, DEFAULT_SETTINGS)
    expect(r.fees.find((f) => f.key === 'transaction')?.amount).toBe(0.38)
  })

  it('sanitises empty and negative input', () => {
    const r = calculate({ ...base, price: NaN, qty: 0, voucher: -5, ship: -1, cogs: NaN, pack: -2, ratePct: NaN }, DEFAULT_SETTINGS)
    expect(r.selling).toBe(0)
    expect(r.qty).toBe(1)
    expect(JSON.stringify(r)).not.toContain('null,"marginPct":NaN')
    for (const v of [r.payout, r.totalFees, r.profit, r.cost, ...r.fees.map((f) => f.amount)]) expect(Number.isFinite(v)).toBe(true)
  })

  it('voucher larger than items floors selling at 0', () => {
    const r = calculate({ ...base, price: 10, voucher: 50 }, DEFAULT_SETTINGS)
    expect(r.selling).toBe(0)
    expect(r.fees.every((f) => f.amount >= 0)).toBe(true)
  })

  it('feePct and marginPct are null when selling is 0', () => {
    const r = calculate({ ...base, price: 0 }, DEFAULT_SETTINGS)
    expect(r.feePct).toBeNull()
    expect(r.marginPct).toBeNull()
  })

  it('uses settings from the database, not hardcoded rates', () => {
    const r = calculate({ ...base, voucher: 0, ship: 0, price: 100 }, { ...DEFAULT_SETTINGS, transactionPct: 5, platformFeeRm: 1 })
    expect(r.fees.find((f) => f.key === 'transaction')?.amount).toBe(5)
    expect(r.fees.find((f) => f.key === 'platform')?.amount).toBe(1)
  })

  it('MSME seller pays the discounted SCP fee (Shopee example RM10.13)', () => {
    const one = { ...base, price: 10.13, voucher: 0, ship: 0, scp: true, msme: true }
    expect(calculate(one, DEFAULT_SETTINGS).fees.find((f) => f.key === 'scp')?.amount).toBe(0.27)
    expect(calculate({ ...one, campaign: true }, DEFAULT_SETTINGS).fees.find((f) => f.key === 'scp')?.amount).toBe(0.49)
    expect(calculate({ ...one, msme: false }, DEFAULT_SETTINGS).fees.find((f) => f.key === 'scp')?.amount).toBe(0.6)
  })

  it('MSME discount only applies to Marketplace', () => {
    const mall = { ...base, sellerType: 'mall' as const, price: 10.13, voucher: 0, ship: 0, scp: true, msme: true }
    expect(calculate(mall, DEFAULT_SETTINGS).fees.find((f) => f.key === 'scp')?.amount).toBe(0.6)
  })

  it('MSME SCP fee keeps the RM108 cap', () => {
    const big = { ...base, price: 5000, voucher: 0, ship: 0, scp: true, campaign: true, msme: true }
    expect(calculate(big, DEFAULT_SETTINGS).fees.find((f) => f.key === 'scp')?.amount).toBe(108)
  })

  it('Shopee SCP examples (non-MSME) match', () => {
    const fee = (price: number, campaign: boolean) => calculate({ ...base, price, voucher: 0, ship: 0, scp: true, campaign }, DEFAULT_SETTINGS).fees.find((f) => f.key === 'scp')?.amount
    expect(fee(10.13, false)).toBe(0.6)
    expect(fee(2160, false)).toBe(108)
    expect(fee(10.13, true)).toBe(0.82)
    expect(fee(2160, true)).toBe(108)
  })

  it('roas 8 costs 12.5% of selling', () => {
    const without = calculate(base, DEFAULT_SETTINGS)
    const r = calculate({ ...base, roas: 8 }, DEFAULT_SETTINGS)
    expect(r.adsCost).toBe(5.61)
    expect(r.profit).toBeCloseTo(without.profit - 5.61, 2)
    expect(r.payout).toBe(without.payout)
  })

  it('roas zero or negative means no ads', () => {
    for (const roas of [0, -3, NaN, undefined]) {
      const r = calculate({ ...base, roas }, DEFAULT_SETTINGS)
      expect(r.adsCost).toBe(0)
      for (const v of [r.payout, r.profit, r.adsCost]) expect(Number.isFinite(v)).toBe(true)
    }
  })
})
