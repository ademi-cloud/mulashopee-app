import { useEffect, useState } from 'react'
import { DEFAULT_RATES, DEFAULT_SETTINGS } from '../../lib/kalkulator/defaults'
import type { Cluster, CommissionRate, FeeSettings, SellerType } from '../../lib/kalkulator/types'

/** Bahagian klien Supabase yang diperlukan (memudahkan ujian). */
export type RatesClient = {
  from: (table: string) => { select: (cols?: string) => PromiseLike<{ data: unknown; error: unknown }> }
}

export type FeeRates = { settings: FeeSettings; rates: CommissionRate[]; fallback: boolean }

type SettingsRow = Record<string, string | number>
type RateRow = { seller_type: SellerType; cluster: Cluster; scp: boolean; default_pct: string | number }

const num = (v: unknown) => Number(v)

function mapSettings(r: SettingsRow): FeeSettings {
  return {
    transactionPct: num(r.transaction_pct),
    platformFeeRm: num(r.platform_fee_rm),
    commissionSstPct: num(r.commission_sst_pct),
    scpPct: num(r.scp_pct),
    scpCampaignPct: num(r.scp_campaign_pct),
    scpCapRm: num(r.scp_cap_rm),
    // Lajur baru (migrasi 0005): guna nilai lalai jika belum wujud.
    scpMsmeDiscountPct: r.scp_msme_discount_pct === undefined || r.scp_msme_discount_pct === null ? DEFAULT_SETTINGS.scpMsmeDiscountPct : num(r.scp_msme_discount_pct),
    preorderPct: num(r.preorder_pct),
    uofSstPct: num(r.uof_sst_pct),
    withdrawFeeRm: num(r.withdraw_fee_rm),
    withdrawFreePerWeek: num(r.withdraw_free_per_week),
    newSellerDays: num(r.new_seller_days),
    newSellerOrders: num(r.new_seller_orders),
    reviewedOn: String(r.reviewed_on),
  }
}

const fallback = (): FeeRates => ({ settings: DEFAULT_SETTINGS, rates: DEFAULT_RATES, fallback: true })

/** Baca kadar caj dari database; jika gagal, guna kadar lalai terbina. */
export async function loadFeeRates(client: RatesClient, timeoutMs = 5000): Promise<FeeRates> {
  try {
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs))
    const [s, r] = await Promise.race([
      Promise.all([client.from('fee_settings').select('*'), client.from('commission_rates').select('*')]),
      timeout,
    ])
    const rows = (s.data as SettingsRow[] | null) ?? []
    if (s.error || r.error || !rows.length) return fallback()
    const settings = mapSettings(rows[0])
    if (Object.entries(settings).some(([k, v]) => k !== 'reviewedOn' && !Number.isFinite(v))) return fallback()
    const rates = ((r.data as RateRow[] | null) ?? []).map((x) => ({
      sellerType: x.seller_type,
      cluster: x.cluster,
      scp: x.scp,
      defaultPct: num(x.default_pct),
    }))
    return { settings, rates: rates.length ? rates : DEFAULT_RATES, fallback: false }
  } catch {
    return fallback()
  }
}

/** Hook React: kadar caj (null semasa memuatkan). */
export function useFeeRates(client: RatesClient): FeeRates | null {
  const [state, setState] = useState<FeeRates | null>(null)
  useEffect(() => {
    let alive = true
    loadFeeRates(client).then((r) => alive && setState(r))
    return () => {
      alive = false
    }
  }, [client])
  return state
}

/** FeeSettings → baris jadual fee_settings (snake_case). */
export function toSettingsRow(s: FeeSettings) {
  return {
    transaction_pct: s.transactionPct,
    platform_fee_rm: s.platformFeeRm,
    commission_sst_pct: s.commissionSstPct,
    scp_pct: s.scpPct,
    scp_campaign_pct: s.scpCampaignPct,
    scp_cap_rm: s.scpCapRm,
    scp_msme_discount_pct: s.scpMsmeDiscountPct,
    preorder_pct: s.preorderPct,
    uof_sst_pct: s.uofSstPct,
    withdraw_fee_rm: s.withdrawFeeRm,
    withdraw_free_per_week: s.withdrawFreePerWeek,
    new_seller_days: s.newSellerDays,
    new_seller_orders: s.newSellerOrders,
    reviewed_on: s.reviewedOn,
    updated_at: new Date().toISOString(),
  }
}
