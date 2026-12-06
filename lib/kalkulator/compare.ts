import { calculate, r2, rm } from './calc'
import { defaultRate } from './defaults'
import type { CalcInput, CalcResult, Cluster, CommissionRate, FeeSettings } from './types'

export type Scenario = { label: string; input: CalcInput; cluster: Cluster }

export type CompareResult = {
  a: CalcResult
  b: CalcResult
  monthlyA: number | null
  monthlyB: number | null
  winner: 'a' | 'b' | 'sama'
  diffPerOrder: number
  diffMonthly: number | null
  needed: { who: 'a' | 'b'; orders: number | null } | null
}

/** Tukar status SCP. Kadar anggaran ikut status baru; kadar yang ditaip sendiri dikekalkan (seperti compareScp). */
export function toggleScp(a: Scenario, rates: CommissionRate[]): Scenario {
  const { input, cluster } = a
  const scp = !input.scp
  const usingDefault = input.ratePct === defaultRate(rates, input.sellerType, cluster, input.scp)
  const ratePct = usingDefault ? defaultRate(rates, input.sellerType, cluster, scp) : input.ratePct
  return { label: scp ? 'Dengan SCP' : 'Tanpa SCP', cluster, input: { ...input, scp, campaign: scp ? input.campaign : false, ratePct } }
}

/** Tukar ke Shopee Mall: kadar anggaran Mall, status seller baru & MSME tidak terpakai. */
export function toMall(a: Scenario, rates: CommissionRate[]): Scenario {
  const { input, cluster } = a
  return {
    label: 'Shopee Mall',
    cluster,
    input: { ...input, sellerType: 'mall', newSeller: false, msme: false, ratePct: defaultRate(rates, 'mall', cluster, input.scp) },
  }
}

export function withPrice(a: Scenario, price: number): Scenario {
  return { label: `Harga ${rm(price)}`, cluster: a.cluster, input: { ...a.input, price } }
}

const orders = (x: number | null) => (x !== null && Number.isFinite(x) && x > 0 ? Math.min(1000000, Math.round(x)) : null)

export function compareScenarios(sa: Scenario, sb: Scenario, ordersA: number | null, ordersB: number | null, s: FeeSettings): CompareResult {
  const a = calculate(sa.input, s)
  const b = calculate(sb.input, s)
  const oa = orders(ordersA)
  const ob = orders(ordersB)
  const monthlyA = oa === null ? null : r2(a.profit * oa)
  const monthlyB = ob === null ? null : r2(b.profit * ob)
  const diffPerOrder = r2(Math.abs(a.profit - b.profit))
  const diffMonthly = monthlyA !== null && monthlyB !== null ? r2(Math.abs(monthlyA - monthlyB)) : null
  const [va, vb] = monthlyA !== null && monthlyB !== null ? [monthlyA, monthlyB] : [a.profit, b.profit]
  const winner = va === vb ? 'sama' : va > vb ? 'a' : 'b'

  let needed: CompareResult['needed'] = null
  if (monthlyA !== null && monthlyB === null) needed = { who: 'b', orders: need(monthlyA, b.profit) }
  if (monthlyB !== null && monthlyA === null) needed = { who: 'a', orders: need(monthlyB, a.profit) }
  return { a, b, monthlyA, monthlyB, winner, diffPerOrder, diffMonthly, needed }
}

function need(known: number, perOrder: number): number | null {
  if (perOrder <= 0) return null
  return Math.max(0, Math.ceil(known / perOrder - 1e-9))
}

/** Ayat keputusan banding (teks biasa). */
export function verdictText(c: CompareResult, aLabel: string, bLabel: string): string {
  const name = (w: 'a' | 'b') => (w === 'a' ? aLabel : bLabel)
  const other = (w: 'a' | 'b') => (w === 'a' ? 'b' : 'a')
  const per = (w: 'a' | 'b') => (w === 'a' ? c.a.profit : c.b.profit)
  const month = (w: 'a' | 'b') => (w === 'a' ? c.monthlyA : c.monthlyB)
  const better = (va: number, vb: number) => (va >= vb ? aLabel : bLabel)

  if (c.needed) {
    const who = c.needed.who
    const known = other(who)
    const km = month(known)!
    if (km <= 0 && per(who) <= 0) return `Kedua-dua pilihan rugi. ${name(known)} rugi ${rm(-km)} sebulan; ${name(who)} rugi ${rm(-per(who))} sepesanan.`
    if (c.needed.orders === null) return `${name(who)} rugi sepesanan — tiada jumlah pesanan yang boleh menyamai ${name(known)}.`
    if (km <= 0) return `${name(known)} rugi ${rm(-km)} sebulan. ${name(who)} untung ${rm(per(who))} sepesanan, jadi lebih baik.`
    return `${name(who)} perlu sekurang-kurangnya ${c.needed.orders.toLocaleString('en-MY')} pesanan sebulan untuk sama untung dengan ${name(known)} (${rm(km)} sebulan).`
  }
  if (c.diffMonthly !== null) {
    const ma = c.monthlyA!, mb = c.monthlyB!
    if (ma < 0 && mb < 0) return `Kedua-dua pilihan rugi. ${better(ma, mb)} kurang rugi ${rm(c.diffMonthly)} sebulan.`
    if (c.winner === 'sama') return 'Kedua-dua pilihan sama untung sebulan.'
    return `${name(c.winner)} untung lebih ${rm(c.diffMonthly)} sebulan.`
  }
  if (c.a.profit < 0 && c.b.profit < 0) return `Kedua-dua pilihan rugi sepesanan. ${better(c.a.profit, c.b.profit)} kurang rugi ${rm(c.diffPerOrder)} sepesanan.`
  if (c.winner === 'sama') return 'Kedua-dua pilihan sama untung sepesanan.'
  return `${name(c.winner)} untung lebih ${rm(c.diffPerOrder)} sepesanan. Isi pesanan sebulan untuk banding jumlah untung.`
}
