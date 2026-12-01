import { describe, expect, it, vi } from 'vitest'
import { loadFeeRates, type RatesClient } from './feeRates'
import { DEFAULT_RATES, DEFAULT_SETTINGS } from '../../lib/kalkulator/defaults'

const fake = (tables: Record<string, { data: unknown; error: unknown }>): RatesClient => ({
  from: (t: string) => ({ select: async () => tables[t] }),
})

const settingsRow = {
  id: 1, transaction_pct: 4, platform_fee_rm: 0.6, commission_sst_pct: 8, scp_pct: 6, scp_campaign_pct: 8.5, scp_cap_rm: 100,
  preorder_pct: 2.16, uof_sst_pct: 6, withdraw_fee_rm: 0.12, withdraw_free_per_week: 3, new_seller_days: 120, new_seller_orders: 200,
  reviewed_on: '2026-12-01',
}

describe('loadFeeRates', () => {
  it('loadFeeRates maps database rows', async () => {
    const r = await loadFeeRates(fake({
      fee_settings: { data: [settingsRow], error: null },
      commission_rates: { data: [{ seller_type: 'mp', cluster: 'Fashion', scp: false, default_pct: 16 }], error: null },
    }))
    expect(r.fallback).toBe(false)
    expect(r.settings.transactionPct).toBe(4)
    expect(r.settings.reviewedOn).toBe('2026-12-01')
    expect(r.rates).toEqual([{ sellerType: 'mp', cluster: 'Fashion', scp: false, defaultPct: 16 }])
  })

  it('uses the default MSME discount when the column is not there yet (migration 0005 not run)', async () => {
    const r = await loadFeeRates(fake({
      fee_settings: { data: [settingsRow], error: null },
      commission_rates: { data: [], error: null },
    }))
    expect(r.fallback).toBe(false)
    expect(r.settings.transactionPct).toBe(4)
    expect(r.settings.scpMsmeDiscountPct).toBe(3)
  })

  it('reads the MSME discount from the database', async () => {
    const r = await loadFeeRates(fake({
      fee_settings: { data: [{ ...settingsRow, scp_msme_discount_pct: '2.5' }], error: null },
      commission_rates: { data: [], error: null },
    }))
    expect(r.settings.scpMsmeDiscountPct).toBe(2.5)
  })

  it('useFeeRates falls back to defaults on error', async () => {
    const r = await loadFeeRates(fake({
      fee_settings: { data: null, error: { message: 'boom' } },
      commission_rates: { data: [], error: null },
    }))
    expect(r.fallback).toBe(true)
    expect(r.settings).toEqual(DEFAULT_SETTINGS)
    expect(r.rates).toEqual(DEFAULT_RATES)
  })

  it('falls back when the settings table is empty', async () => {
    const r = await loadFeeRates(fake({ fee_settings: { data: [], error: null }, commission_rates: { data: [], error: null } }))
    expect(r.fallback).toBe(true)
  })

  it('converts numeric strings from Postgres', async () => {
    const r = await loadFeeRates(fake({
      fee_settings: { data: [{ ...settingsRow, transaction_pct: '3.78' }], error: null },
      commission_rates: { data: [{ seller_type: 'mall', cluster: 'FMCG', scp: true, default_pct: '11' }], error: null },
    }))
    expect(r.settings.transactionPct).toBe(3.78)
    expect(r.rates[0].defaultPct).toBe(11)
  })

  it('falls back to defaults when the database hangs', async () => {
    vi.useFakeTimers()
    const hanging: RatesClient = { from: () => ({ select: () => new Promise(() => {}) }) }
    const p = loadFeeRates(hanging, 5000)
    await vi.advanceTimersByTimeAsync(5001)
    const r = await p
    vi.useRealTimers()
    expect(r.fallback).toBe(true)
    expect(r.settings).toEqual(DEFAULT_SETTINGS)
  })
})
