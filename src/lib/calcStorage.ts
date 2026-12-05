import type { OtherState } from '../components/calc/OtherFees'
import type { Target } from '../components/calc/PriceTab'
import { DEFAULT_RATES, defaultRate } from '../../lib/kalkulator/defaults'
import { CLUSTERS, type CalcInput, type Cluster } from '../../lib/kalkulator/types'

export const STORAGE_KEY = 'mulashopee-kalkulator'

export type Saved = { input: CalcInput; cluster: Cluster; target: Target; other: OtherState; rateTouched: boolean; ordersA: number; ordersB: number }

export const START: Saved = {
  input: { sellerType: 'mp', price: 49.9, qty: 1, voucher: 5, ship: 4.9, cogs: 20, pack: 1, ratePct: defaultRate(DEFAULT_RATES, 'mp', 'Fashion', false), scp: false, campaign: false, preorder: false, newSeller: false, exempt: false, msme: false, roas: 0 },
  cluster: 'Fashion',
  target: { kind: 'pct', value: 20 },
  other: { actual: 10.5, rebate: 4.5, returnFee: 6, withdrawals: 5 },
  rateTouched: false,
  ordersA: NaN,
  ordersB: NaN,
}

// JSON menukar NaN (medan kosong) kepada null; kembalikan sebagai NaN.
const nums = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === null ? NaN : v])) as T

const ord = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : NaN)

/** Baca simpanan pelayar dengan selamat: nilai tidak sah → nilai permulaan. */
export function parseSaved(raw: string | null): Saved {
  if (!raw) return START
  try {
    const s = JSON.parse(raw) as Partial<Saved>
    const input = { ...START.input, ...nums(s.input ?? {}) }
    if (input.sellerType !== 'mp' && input.sellerType !== 'mall') input.sellerType = START.input.sellerType
    const cluster = CLUSTERS.includes(s.cluster as Cluster) ? (s.cluster as Cluster) : START.cluster
    const target = { ...START.target, ...nums(s.target ?? {}) }
    if (target.kind !== 'rm' && target.kind !== 'pct') target.kind = START.target.kind
    return { input, cluster, target, other: { ...START.other, ...nums(s.other ?? {}) }, rateTouched: !!s.rateTouched, ordersA: ord(s.ordersA), ordersB: ord(s.ordersB) }
  } catch {
    return START
  }
}
