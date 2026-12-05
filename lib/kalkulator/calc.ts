import type { CalcInput, CalcResult, FeeLine, FeeSettings } from './types'

/** Bundar biasa ke 2 titik perpuluhan (sama seperti artifact). */
export const r2 = (x: number) => Math.round((x + 1e-9) * 100) / 100
/** Bundar ke atas ke 2 titik perpuluhan (fi transaksi, FSF, RSF). */
export const up2 = (x: number) => Math.ceil(Math.round(x * 1e6) / 1e4 - 1e-9) / 100

const n = (x: number) => (Number.isFinite(x) ? Math.max(0, x) : 0)
export const rm = (x: number) =>
  (x < 0 ? '-' : '') + 'RM' + Math.abs(x).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct = (x: number) => `${Math.round(x * 100) / 100}%`

export function sanitise(i: CalcInput): CalcInput {
  return { ...i, price: n(i.price), qty: Math.max(1, Math.round(n(i.qty))), voucher: n(i.voucher), ship: n(i.ship), cogs: n(i.cogs), pack: n(i.pack), ratePct: n(i.ratePct), roas: n(i.roas ?? 0) }
}

export function calculate(input: CalcInput, s: FeeSettings): CalcResult {
  const i = sanitise(input)
  const selling = Math.max(0, i.price * i.qty - i.voucher)
  const unit = selling / i.qty
  const noComm = (i.newSeller && i.sellerType === 'mp') || i.exempt
  const rate = noComm ? 0 : i.ratePct

  const fees: FeeLine[] = [
    {
      key: 'commission',
      label: 'Komisen',
      amount: r2((selling * rate) / 100 * (1 + s.commissionSstPct / 100)),
      detail: noComm ? 'Dikecualikan' : `${pct(rate)} + ${pct(s.commissionSstPct)} SST atas ${rm(selling)}`,
    },
    {
      key: 'transaction',
      label: 'Fi transaksi',
      amount: up2(((selling + i.ship) * s.transactionPct) / 100),
      detail: `${pct(s.transactionPct)} atas ${rm(selling + i.ship)} (termasuk pos)`,
    },
    { key: 'platform', label: 'Fi sokongan platform', amount: r2(s.platformFeeRm), detail: 'Tetap, sekali sepesanan' },
  ]
  if (i.scp) {
    const msme = !!i.msme && i.sellerType === 'mp'
    const fullPct = i.campaign ? s.scpCampaignPct : s.scpPct // sudah termasuk SST
    const cutPct = msme ? s.scpMsmeDiscountPct * (1 + s.commissionSstPct / 100) : 0
    const cr = Math.max(0, fullPct - cutPct) / 100
    fees.push({
      key: 'scp',
      label: 'Fi Cashback (SCP)',
      amount: r2(Math.min(unit * cr, s.scpCapRm) * i.qty),
      detail: `${pct(r2(cr * 100))}${i.campaign ? ' hari kempen' : ''}${msme ? ' (MSME)' : ''}, had ${rm(s.scpCapRm)} seunit`,
    })
  }
  if (i.preorder) {
    fees.push({ key: 'preorder', label: 'Fi pre-order', amount: r2((selling * s.preorderPct) / 100), detail: `${pct(s.preorderPct)} atas harga jualan` })
  }

  const totalFees = r2(fees.reduce((a, f) => a + f.amount, 0))
  const payout = r2(selling - totalFees)
  const cost = r2(i.cogs * i.qty + i.pack)
  const adsCost = i.roas && i.roas > 0 ? r2(selling / i.roas) : 0
  const profit = r2(payout - cost - adsCost)
  return {
    selling: r2(selling),
    qty: i.qty,
    fees,
    totalFees,
    payout,
    cost,
    adsCost,
    profit,
    feePct: selling > 0 ? (totalFees / selling) * 100 : null,
    marginPct: selling > 0 ? (profit / selling) * 100 : null,
  }
}
