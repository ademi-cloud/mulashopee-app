import { calculate, r2, rm, up2 } from './calc'
import { defaultRate } from './defaults'
import type { CalcInput, CalcResult, Cluster, CommissionRate, FeeSettings } from './types'

const MAX_CENTS = 10_000_000 // RM100,000 seunit

/** Harga seunit minimum (RM0.01) untuk capai untung RM atau % margin; null jika tak tercapai. */
export function priceFor(target: { kind: 'rm' | 'pct'; value: number }, input: CalcInput, s: FeeSettings): number | null {
  const ok = (cents: number) => {
    const r = calculate({ ...input, price: cents / 100 }, s)
    return target.kind === 'rm' ? r.profit >= target.value : r.marginPct !== null && r.marginPct >= target.value
  }
  if (!ok(MAX_CENTS)) return null
  let lo = 0
  let hi = MAX_CENTS
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (ok(mid)) hi = mid
    else lo = mid + 1
  }
  // Bundaran sen boleh buat untung tidak naik secara rata; pastikan sen sebelumnya memang tak capai.
  while (lo > 0 && ok(lo - 1)) lo--
  return lo / 100
}

export function compareScp(input: CalcInput, s: FeeSettings, rates: CommissionRate[], cluster: Cluster) {
  // Jika pengguna masih guna kadar anggaran (untuk status SCP semasa), bandingkan kadar anggaran
  // bukan SCP vs SCP. Jika pengguna menaip kadar sendiri, guna kadar itu di kedua-dua belah.
  const usingDefault = input.ratePct === defaultRate(rates, input.sellerType, cluster, input.scp)
  const withoutRate = usingDefault ? defaultRate(rates, input.sellerType, cluster, false) : input.ratePct
  const withRate = usingDefault ? defaultRate(rates, input.sellerType, cluster, true) : input.ratePct
  const without = calculate({ ...input, scp: false, campaign: false, ratePct: withoutRate }, s)
  const withScp = calculate({ ...input, scp: true, ratePct: withRate }, s)
  return { without, with: withScp, diff: r2(withScp.profit - without.profit) }
}

export function failedOrderFee(actual: number, rebate: number, returnFee: number, s: FeeSettings) {
  const n = (x: number) => (Number.isFinite(x) ? Math.max(0, x) : 0)
  const fsf = up2(n(actual) + n(rebate))
  const rsf = up2(n(returnFee))
  const sst = r2(((fsf + rsf) * s.uofSstPct) / 100)
  return { fsf, rsf, sst, total: r2(fsf + rsf + sst) }
}

export function withdrawFee(perWeek: number, s: FeeSettings) {
  const paid = Math.max(0, Math.round(Number.isFinite(perWeek) ? perWeek : 0) - s.withdrawFreePerWeek)
  const weekly = r2(paid * s.withdrawFeeRm)
  return { paid, weekly, yearly: r2(weekly * 52) }
}

export type Suggestion = {
  id: 'loss' | 'low-margin' | 'high-fees' | 'big-voucher' | 'new-seller'
  text: string
  action?: { label: string; to: string }
}

const p1 = (x: number) => `${Math.round(x * 10) / 10}%`

/** 0–3 cadangan selepas kira (peraturan dalam reka bentuk §5.2). */
export function suggest(r: CalcResult, input: CalcInput, s?: Pick<FeeSettings, 'newSellerDays' | 'newSellerOrders'>): Suggestion[] {
  const out: Suggestion[] = []
  const hasCost = r.cost > 0 || r.adsCost > 0
  if (hasCost && r.profit < 0) {
    out.push({ id: 'loss', text: `Pesanan ini rugi ${rm(-r.profit)}. Cari harga jual yang masih memberi untung.`, action: { label: 'Cari harga jual', to: '#harga' } })
  } else if (hasCost && r.marginPct !== null && r.marginPct < 15) {
    out.push({ id: 'low-margin', text: `Margin anda ${p1(r.marginPct)}. Semak harga, kos dan baucar, atau cari harga untuk margin yang lebih sihat.`, action: { label: 'Cari harga jual', to: '#harga' } })
  }
  if (r.feePct !== null && r.feePct > 20) {
    out.push({ id: 'high-fees', text: `Caj Shopee ${p1(r.feePct)} daripada harga jualan. Bandingkan dengan dan tanpa SCP, dan semak kadar komisen sub-kategori anda.`, action: { label: 'Banding', to: '#banding' } })
  }
  const items = Math.max(0, input.price) * Math.max(1, Math.round(input.qty || 1))
  if (items > 0 && input.voucher > items * 0.1) {
    out.push({ id: 'big-voucher', text: `Baucar ${rm(input.voucher)} ialah ${p1((input.voucher / items) * 100)} daripada harga. Ia mengurangkan asas komisen, tetapi tetap kos anda — pastikan margin masih cukup.`, action: { label: 'Panduan jaga margin', to: '/ahli/panduan' } })
  }
  if (input.newSeller && input.sellerType === 'mp') {
    out.push({ id: 'new-seller', text: `Komisen bermula selepas ${s?.newSellerDays ?? 120} hari atau ${s?.newSellerOrders ?? 200} pesanan selesai. Kira juga tanpa pengecualian supaya harga anda masih untung nanti.` })
  }
  return out.slice(0, 3)
}
