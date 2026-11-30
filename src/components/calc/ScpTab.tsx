import { rm } from '../../../lib/kalkulator/calc'
import { compareScp } from '../../../lib/kalkulator/extras'
import type { CalcInput, CalcResult, Cluster, CommissionRate, FeeSettings } from '../../../lib/kalkulator/types'

function Col({ title, r }: { title: string; r: CalcResult }) {
  return (
    <div className="calc-col">
      <h4>{title}</h4>
      <div className="calc-lbl">Payout</div>
      <div className="calc-mid">{rm(r.payout)}</div>
      <ul className="calc-mini">
        {r.fees.map((f) => <li key={f.key}><span>{f.label}</span><span>−{rm(f.amount)}</span></li>)}
        <li className="calc-tot"><span>Untung bersih</span><span className={r.profit < 0 ? 'calc-neg' : 'calc-pos'}>{rm(r.profit)}</span></li>
      </ul>
    </div>
  )
}

export default function ScpTab({ input, settings, rates, cluster, onCampaign }: {
  input: CalcInput
  settings: FeeSettings
  rates: CommissionRate[]
  cluster: Cluster
  onCampaign: (v: boolean) => void
}) {
  const c = compareScp(input, settings, rates, cluster)
  const worse = c.diff < 0
  return (
    <div className="calc-receipt">
      <h3>Sertai SCP atau tidak?</h3>
      <p className="muted">Perbandingan untuk pesanan yang sama, dengan dan tanpa Shopee Cashback Programme.</p>
      <label className="calc-inline">
        <input type="checkbox" checked={input.campaign} onChange={(e) => onCampaign(e.target.checked)} /> Kira untuk hari kempen
      </label>
      <div className="calc-compare">
        <Col title="Tanpa SCP" r={c.without} />
        <Col title="Dengan SCP" r={c.with} />
      </div>
      <p className={`alert ${worse ? 'error' : 'ok'} mt`}>
        Jika sertai SCP, untung anda {worse ? 'berkurang' : 'bertambah'} <b>{rm(Math.abs(c.diff))}</b> sepesanan.
      </p>
      <p className="muted calc-note">SCP boleh menarik lebih ramai pembeli melalui baucar cashback. Pertimbangkan sama ada jualan tambahan dapat menampung beza ini.</p>
    </div>
  )
}
