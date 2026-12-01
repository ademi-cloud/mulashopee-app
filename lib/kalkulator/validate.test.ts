import { describe, expect, it } from 'vitest'
import { DEFAULT_RATES, DEFAULT_SETTINGS } from './defaults'
import { validateSettings } from './validate'

describe('validateSettings', () => {
  it('accepts defaults', () => {
    expect(validateSettings(DEFAULT_SETTINGS, DEFAULT_RATES)).toEqual([])
  })

  it('rejects out-of-range transaction pct', () => {
    const errs = validateSettings({ ...DEFAULT_SETTINGS, transactionPct: 378 }, DEFAULT_RATES)
    expect(errs.length).toBe(1)
    expect(errs[0]).toContain('Fi transaksi')
  })

  it('rejects empty values', () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, platformFeeRm: NaN }, DEFAULT_RATES)[0]).toContain('Fi sokongan platform')
  })

  it('rejects commission above 40', () => {
    const rates = DEFAULT_RATES.map((r, i) => (i === 0 ? { ...r, defaultPct: 45 } : r))
    expect(validateSettings(DEFAULT_SETTINGS, rates)[0]).toContain('Electronics')
  })

  it('rejects non-integer withdrawals', () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, withdrawFreePerWeek: 2.5 }, DEFAULT_RATES)[0]).toContain('Pengeluaran percuma')
  })

  it('rejects bad date', () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, reviewedOn: '31/11/2026' }, DEFAULT_RATES)[0]).toContain('Tarikh')
    expect(validateSettings({ ...DEFAULT_SETTINGS, reviewedOn: '2026-02-30' }, DEFAULT_RATES)[0]).toContain('Tarikh')
  })

  it('rejects an MSME discount above 10', () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, scpMsmeDiscountPct: 15 }, DEFAULT_RATES)[0]).toContain('MSME')
  })
})
