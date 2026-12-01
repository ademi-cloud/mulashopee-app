import type { CommissionRate, FeeSettings } from './types'

type NumKey = Exclude<keyof FeeSettings, 'reviewedOn'>

/** Label & had setiap tetapan — sama dengan had `check` dalam migrasi 0004. */
export const FIELDS: { key: NumKey; label: string; unit: '%' | 'RM' | ''; min: number; max: number; int?: true }[] = [
  { key: 'transactionPct', label: 'Fi transaksi', unit: '%', min: 0, max: 20 },
  { key: 'platformFeeRm', label: 'Fi sokongan platform', unit: 'RM', min: 0, max: 10 },
  { key: 'commissionSstPct', label: 'SST atas komisen', unit: '%', min: 0, max: 20 },
  { key: 'scpPct', label: 'Fi SCP (hari biasa)', unit: '%', min: 0, max: 30 },
  { key: 'scpCampaignPct', label: 'Fi SCP (hari kempen)', unit: '%', min: 0, max: 30 },
  { key: 'scpCapRm', label: 'Had fi SCP seunit', unit: 'RM', min: 0, max: 1000 },
  { key: 'scpMsmeDiscountPct', label: 'Diskaun fi SCP MSME (mata %)', unit: '%', min: 0, max: 10 },
  { key: 'preorderPct', label: 'Fi pre-order', unit: '%', min: 0, max: 20 },
  { key: 'uofSstPct', label: 'SST fi pesanan gagal', unit: '%', min: 0, max: 20 },
  { key: 'withdrawFeeRm', label: 'Fi pengeluaran kerap', unit: 'RM', min: 0, max: 10 },
  { key: 'withdrawFreePerWeek', label: 'Pengeluaran percuma seminggu', unit: '', min: 0, max: 20, int: true },
  { key: 'newSellerDays', label: 'Seller baru: hari', unit: '', min: 0, max: 1000, int: true },
  { key: 'newSellerOrders', label: 'Seller baru: pesanan', unit: '', min: 0, max: 10000, int: true },
]

function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** Senarai ralat (Bahasa Melayu); kosong = sah. */
export function validateSettings(s: FeeSettings, rates: CommissionRate[]): string[] {
  const errs: string[] = []
  for (const f of FIELDS) {
    const v = s[f.key]
    if (!Number.isFinite(v) || v < f.min || v > f.max) errs.push(`${f.label} mesti antara ${f.min} dan ${f.max}${f.unit === '%' ? '%' : f.unit ? ` ${f.unit}` : ''}.`)
    else if (f.int && !Number.isInteger(v)) errs.push(`${f.label} mesti nombor bulat.`)
  }
  for (const r of rates) {
    if (!Number.isFinite(r.defaultPct) || r.defaultPct < 0 || r.defaultPct > 40) {
      errs.push(`Komisen ${r.sellerType === 'mp' ? 'Marketplace' : 'Mall'} ${r.cluster} ${r.scp ? 'SCP' : 'bukan SCP'} mesti antara 0 dan 40%.`)
    }
  }
  if (!validDate(s.reviewedOn)) errs.push('Tarikh disemak tidak sah (format YYYY-MM-DD).')
  return errs
}
