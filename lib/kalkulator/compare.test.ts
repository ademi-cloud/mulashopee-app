import { describe, expect, it } from 'vitest'
import { DEFAULT_RATES, DEFAULT_SETTINGS, defaultRate } from './defaults'
import { compareScenarios, toggleScp, toMall, withPrice, type Scenario } from './compare'
import type { CalcInput } from './types'

const S = DEFAULT_SETTINGS
const R = DEFAULT_RATES
const inp = (p: Partial<CalcInput>): CalcInput => ({
  sellerType: 'mp', price: 50, qty: 1, voucher: 0, ship: 0, cogs: 20, pack: 1, ratePct: 15.5,
  scp: false, campaign: false, preorder: false, newSeller: false, exempt: false, msme: false, ...p,
})
const mp: Scenario = { label: 'Marketplace', input: inp({}), cluster: 'Fashion' }

describe('compareScenarios', () => {
  it('marketplace 200 vs mall 250 → mall wins by 572.50', () => {
    const r = compareScenarios(mp, toMall(mp, R), 200, 250, S)
    expect(r.a.profit).toBe(18.2)
    expect(r.b.profit).toBe(16.85)
    expect(r.monthlyA).toBe(3640)
    expect(r.monthlyB).toBe(4212.5)
    expect(r.winner).toBe('b')
    expect(r.diffMonthly).toBe(572.5)
    expect(r.needed).toBeNull()
  })

  it('only A orders → mall needs 217', () => {
    const r = compareScenarios(mp, toMall(mp, R), 200, null, S)
    expect(r.needed).toEqual({ who: 'b', orders: 217 })
    expect(r.monthlyB).toBeNull()
    expect(r.winner).toBe('a')
  })

  it('product A 300 vs B 40', () => {
    const a: Scenario = { label: 'Produk A', input: inp({ price: 25, cogs: 15, ratePct: 15 }), cluster: 'Lifestyle' }
    const b: Scenario = { label: 'Produk B', input: inp({ price: 80, cogs: 40, ratePct: 15 }), cluster: 'Lifestyle' }
    const r = compareScenarios(a, b, 300, 40, S)
    expect(r.a.profit).toBe(3.46)
    expect(r.b.profit).toBe(22.47)
    expect(r.monthlyA).toBe(1038)
    expect(r.monthlyB).toBe(898.8)
    expect(r.winner).toBe('a')
    expect(r.diffMonthly).toBe(139.2)
  })

  it('needed is null when the other scenario loses money', () => {
    const loser: Scenario = { label: 'Rugi', input: inp({ price: 20 }), cluster: 'Fashion' }
    const r = compareScenarios(mp, loser, 100, null, S)
    expect(r.needed).toEqual({ who: 'b', orders: null })
  })

  it('zero orders treated as blank', () => {
    const r = compareScenarios(mp, toMall(mp, R), 0, 250, S)
    expect(r.monthlyA).toBeNull()
    expect(r.needed).toEqual({ who: 'a', orders: Math.ceil(4212.5 / 18.2) })
  })

  it('no orders compares per order', () => {
    const r = compareScenarios(mp, toMall(mp, R), null, NaN, S)
    expect(r.winner).toBe('a')
    expect(r.diffPerOrder).toBe(1.35)
    expect(r.diffMonthly).toBeNull()
    expect(r.needed).toBeNull()
  })

  it('needed is 0 when the known side loses money', () => {
    const loser: Scenario = { label: 'Rugi', input: inp({ price: 20 }), cluster: 'Fashion' }
    const r = compareScenarios(loser, mp, 100, null, S)
    expect(r.monthlyA).toBeLessThan(0)
    expect(r.needed).toEqual({ who: 'b', orders: 0 })
  })

  it('equal profit is sama', () => {
    expect(compareScenarios(mp, { ...mp, label: 'B' }, null, null, S).winner).toBe('sama')
  })
})

describe('scenario builders', () => {
  it('toMall turns off new seller and msme', () => {
    const b = toMall({ ...mp, input: inp({ newSeller: true, msme: true, scp: true }) }, R)
    expect(b.label).toBe('Shopee Mall')
    expect(b.input.sellerType).toBe('mall')
    expect(b.input.newSeller).toBe(false)
    expect(b.input.msme).toBe(false)
    expect(b.input.ratePct).toBe(defaultRate(R, 'mall', 'Fashion', true))
  })

  it('toggleScp twice returns to the original rate', () => {
    const on = toggleScp(mp, R)
    expect(on.label).toBe('Dengan SCP')
    expect(on.input.scp).toBe(true)
    expect(on.input.ratePct).toBe(defaultRate(R, 'mp', 'Fashion', true))
    const off = toggleScp(on, R)
    expect(off.label).toBe('Tanpa SCP')
    expect(off.input.scp).toBe(false)
    expect(off.input.campaign).toBe(false)
    expect(off.input.ratePct).toBe(15.5)
  })

  it('toggleScp keeps a custom rate', () => {
    const on = toggleScp({ ...mp, input: inp({ ratePct: 9 }) }, R)
    expect(on.input.ratePct).toBe(9)
  })

  it('withPrice labels the price', () => {
    const b = withPrice(mp, 45)
    expect(b.label).toBe('Harga RM45.00')
    expect(b.input.price).toBe(45)
  })
})
