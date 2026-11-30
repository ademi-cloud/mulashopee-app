// Salinan TEPAT formula calc() dalam artifact "Kalkulator Caj Shopee" (tanpa DOM).
// Digunakan dalam ujian sahaja, sebagai rujukan angka.
import type { CalcInput } from './types'

const r2 = (x: number) => Math.round((x + 1e-9) * 100) / 100
const up2 = (x: number) => Math.ceil(Math.round(x * 1e6) / 1e4 - 1e-9) / 100

export function oracle(i: CalcInput) {
  const price = Math.max(0, i.price), qty = Math.max(1, Math.round(i.qty)), voucher = Math.max(0, i.voucher), ship = Math.max(0, i.ship)
  const items = price * qty, selling = Math.max(0, items - voucher), unit = selling / qty
  const noComm = (i.newSeller && i.sellerType === 'mp') || i.exempt
  const rate = noComm ? 0 : Math.max(0, i.ratePct)
  const fees: Record<string, number> = {
    commission: r2(selling * rate / 100 * 1.08),
    transaction: up2((selling + ship) * 0.0378),
    platform: 0.54,
  }
  if (i.scp) { const cr = i.campaign ? 0.081 : 0.0594; fees.scp = r2(Math.min(unit * cr, 108) * qty) }
  if (i.preorder) fees.preorder = r2(selling * 0.0216)
  const total = r2(Object.values(fees).reduce((a, f) => a + f, 0))
  const payout = r2(selling - total)
  const cost = Math.max(0, i.cogs) * qty + Math.max(0, i.pack)
  const profit = r2(payout - cost)
  return { fees, total, payout, profit, selling }
}
