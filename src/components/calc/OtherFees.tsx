import { rm } from '../../../lib/kalkulator/calc'
import { failedOrderFee, withdrawFee } from '../../../lib/kalkulator/extras'
import type { FeeSettings } from '../../../lib/kalkulator/types'

export type OtherState = { actual: number; rebate: number; returnFee: number; withdrawals: number }

const val = (v: number) => (Number.isFinite(v) ? v : '')
const parse = (s: string) => (s === '' ? NaN : Number(s))

export default function OtherFees({ s, state, onChange }: { s: FeeSettings; state: OtherState; onChange: (p: Partial<OtherState>) => void }) {
  const u = failedOrderFee(state.actual, state.rebate, state.returnFee, s)
  const w = withdrawFee(state.withdrawals, s)
  return (
    <section className="calc-other">
      <h2>Kalau pesanan gagal atau anda kerap tarik duit</h2>
      <p className="muted">Dua caj ini tidak berlaku pada setiap pesanan, jadi dikira berasingan.</p>
      <div className="calc-two">
        <div className="card">
          <h3>Fi pesanan tidak berjaya (Return/Refund)</h3>
          <div className="calc-grid">
            <div><label htmlFor="fsA">Caj pos sebenar (RM)</label><input id="fsA" type="number" min="0" step="0.01" value={val(state.actual)} onChange={(e) => onChange({ actual: parse(e.target.value) })} /></div>
            <div><label htmlFor="fsR">Rebat pos Shopee (RM)</label><input id="fsR" type="number" min="0" step="0.01" value={val(state.rebate)} onChange={(e) => onChange({ rebate: parse(e.target.value) })} /><div className="calc-hint">Bergantung pada penggunaan SSL</div></div>
            <div><label htmlFor="rsf">Caj pos pulangan (RM)</label><input id="rsf" type="number" min="0" step="0.01" value={val(state.returnFee)} onChange={(e) => onChange({ returnFee: parse(e.target.value) })} /><div className="calc-hint">0 jika refund sahaja</div></div>
          </div>
          <div className="calc-out">
            <div className="calc-lbl">Jumlah fi pesanan gagal</div>
            <b>{rm(u.total)}</b>
            <div className="calc-hint">Pos hantar {rm(u.fsf)} + pos pulangan {rm(u.rsf)} + SST {s.uofSstPct}% {rm(u.sst)}</div>
          </div>
        </div>
        <div className="card">
          <h3>Fi pengeluaran kerap (Seller Balance)</h3>
          <div className="calc-grid">
            <div><label htmlFor="wd">Pengeluaran manual seminggu</label><input id="wd" type="number" min="0" step="1" value={val(state.withdrawals)} onChange={(e) => onChange({ withdrawals: parse(e.target.value) })} /><div className="calc-hint">{s.withdrawFreePerWeek} kali pertama setiap minggu percuma</div></div>
          </div>
          <div className="calc-out">
            <div className="calc-lbl">Fi seminggu</div>
            <b>{rm(w.weekly)}</b>
            <div className="calc-hint">{w.paid} pengeluaran berbayar × {rm(s.withdrawFeeRm)} · anggaran setahun {rm(w.yearly)}</div>
          </div>
          <p className="calc-note muted">Pengeluaran automatik (tetapan dalam Shopee App) tidak dikira dalam had manual.</p>
        </div>
      </div>
    </section>
  )
}
