import { useState } from 'react'
import { Link } from 'react-router-dom'
import { rm } from '../../../lib/kalkulator/calc'
import type { Suggestion } from '../../../lib/kalkulator/extras'
import { shareMessage, whatsappUrl } from '../../../lib/kalkulator/share'
import { track } from '../../lib/track'
import type { CalcResult, FeeLine } from '../../../lib/kalkulator/types'

const COLORS: Record<FeeLine['key'] | 'cost' | 'ads' | 'profit', string> = {
  commission: '#E75224',
  transaction: '#F37421',
  platform: '#2C3688',
  scp: '#02749C',
  preorder: '#2D3E54',
  cost: '#a39b95',
  ads: '#7c3aed',
  profit: '#11785a',
}

const pct = (x: number | null) => (x === null ? '–' : `${Math.round(x * 10) / 10}%`)

export function Suggestions({ items, onTab }: { items: Suggestion[]; onTab: (hash: string) => void }) {
  if (!items.length) return null
  return (
    <div className="calc-suggest">
      <b>💡 Cadangan</b>
      <ul>
        {items.map((s) => (
          <li key={s.id}>
            {s.text}{' '}
            {s.action &&
              (s.action.to.startsWith('#') ? (
                <button type="button" className="btn-link" onClick={() => onTab(s.action!.to)}>{s.action.label} →</button>
              ) : (
                <Link to={s.action.to}>{s.action.label} →</Link>
              ))}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function ProfitTab({ r, roas, suggestions, onTab }: { r: CalcResult; roas?: number; suggestions: Suggestion[]; onTab: (hash: string) => void }) {
  const hasProfit = r.cost > 0 || r.adsCost > 0
  const afterCost = Math.max(r.payout - Math.min(r.cost, Math.max(r.payout, 0)), 0)
  const parts = [
    ...r.fees.filter((f) => f.amount > 0).map((f) => ({ k: f.label, c: COLORS[f.key], v: f.amount })),
    { k: 'Kos barang & lain', c: COLORS.cost, v: Math.min(r.cost, Math.max(r.payout, 0)) },
    { k: 'Kos iklan', c: COLORS.ads, v: Math.min(r.adsCost, afterCost) },
    { k: 'Untung', c: COLORS.profit, v: Math.max(r.profit, 0) },
  ].filter((p) => p.v > 0)
  const base = parts.reduce((a, p) => a + p.v, 0) || 1

  return (
    <div className="calc-receipt" aria-live="polite">
      <div className="calc-lbl">Anggaran yang anda terima</div>
      <div className="calc-big">{rm(r.payout)}</div>
      <div className="calc-lbl">daripada harga jualan {rm(r.selling)} ({r.qty} unit)</div>
      <div className="calc-bar">{parts.map((p) => <i key={p.k} style={{ width: `${(p.v / base) * 100}%`, background: p.c }} title={p.k} />)}</div>
      <div className="calc-legend">{parts.map((p) => <em key={p.k} style={{ ['--c' as string]: p.c }}>{p.k}</em>)}</div>
      <table className="calc-rows">
        <tbody>
          <tr><td>Harga jualan</td><td>{rm(r.selling)}</td></tr>
          {r.fees.map((f) => (
            <tr key={f.key}><td>{f.label}<small>{f.detail}</small></td><td className="calc-neg">−{rm(f.amount)}</td></tr>
          ))}
          <tr className="calc-tot"><td>Payout ke Seller Balance</td><td>{rm(r.payout)}</td></tr>
          {hasProfit && (
            <>
              {r.cost > 0 && <tr><td>Kos barang &amp; lain</td><td className="calc-neg">−{rm(r.cost)}</td></tr>}
              {r.adsCost > 0 && <tr><td>Kos iklan{roas ? ` (ROAS ${roas})` : ''}<small>Harga jualan ÷ ROAS</small></td><td className="calc-neg">−{rm(r.adsCost)}</td></tr>}
              <tr className="calc-tot"><td>Untung bersih</td><td className={r.profit < 0 ? 'calc-neg' : 'calc-pos'}>{rm(r.profit)}</td></tr>
            </>
          )}
        </tbody>
      </table>
      <div className="calc-kpi">
        <div><b>{rm(r.totalFees)}</b><span>Jumlah caj</span></div>
        <div><b>{pct(r.feePct)}</b><span>Caj / harga jualan</span></div>
        <div><b className={r.profit < 0 ? 'calc-neg' : 'calc-pos'}>{hasProfit ? rm(r.profit) : '–'}</b><span>Untung bersih</span></div>
      </div>
      <Suggestions items={suggestions} onTab={onTab} />
      <Share r={r} />
    </div>
  )
}

function Share({ r }: { r: CalcResult }) {
  const [copied, setCopied] = useState(false)
  const text = shareMessage(r, window.location.origin)
  async function copy() {
    track('share_wa', 'kalkulator')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Salin mesej ini:', text)
    }
  }
  return (
    <div className="calc-share">
      <span className="calc-lbl">Kongsi caj Shopee (tanpa kos &amp; untung anda)</span>
      <div className="calc-share-row">
        <a className="btn btn-wa btn-sm" href={whatsappUrl(text)} target="_blank" rel="noreferrer" onClick={() => track('share_wa', 'kalkulator')}>Kongsi ke WhatsApp</a>
        <button type="button" className="btn btn-outline btn-sm" onClick={copy}>{copied ? 'Disalin ✓' : 'Salin mesej'}</button>
      </div>
    </div>
  )
}
