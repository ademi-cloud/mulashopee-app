import type { Cluster, CommissionRate, FeeSettings, SellerType } from './types'

/** Kadar lalai — sama dengan nilai awal migrasi 0004 (Seller Education Hub, disemak 26 Nov 2026). */
export const DEFAULT_SETTINGS: FeeSettings = {
  transactionPct: 3.78,
  platformFeeRm: 0.54,
  commissionSstPct: 8,
  scpPct: 5.94,
  scpCampaignPct: 8.1,
  scpCapRm: 108,
  scpMsmeDiscountPct: 3,
  preorderPct: 2.16,
  uofSstPct: 6,
  withdrawFeeRm: 0.12,
  withdrawFreePerWeek: 3,
  newSellerDays: 120,
  newSellerOrders: 200,
  reviewedOn: '2026-11-26',
}

// [mp SCP, mp bukan SCP, mall SCP, mall bukan SCP]
const TABLE: Record<Cluster, [number, number, number, number]> = {
  Electronics: [11, 13.5, 14, 16.5],
  Fashion: [12.5, 15.5, 15.5, 18],
  FMCG: [7.5, 8.5, 11, 14.5],
  Lifestyle: [12.5, 15, 16, 18.5],
}

export const DEFAULT_RATES: CommissionRate[] = (Object.keys(TABLE) as Cluster[]).flatMap((cluster) => {
  const [mpScp, mpNon, mallScp, mallNon] = TABLE[cluster]
  return [
    { sellerType: 'mp', cluster, scp: true, defaultPct: mpScp },
    { sellerType: 'mp', cluster, scp: false, defaultPct: mpNon },
    { sellerType: 'mall', cluster, scp: true, defaultPct: mallScp },
    { sellerType: 'mall', cluster, scp: false, defaultPct: mallNon },
  ] as CommissionRate[]
})

export function defaultRate(rates: CommissionRate[], sellerType: SellerType, cluster: Cluster, scp: boolean): number {
  const r = rates.find((x) => x.sellerType === sellerType && x.cluster === cluster && x.scp === scp)
  return r?.defaultPct ?? DEFAULT_RATES.find((x) => x.sellerType === sellerType && x.cluster === cluster && x.scp === scp)!.defaultPct
}
