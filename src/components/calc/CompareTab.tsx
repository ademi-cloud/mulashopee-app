import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { rm } from '../../../lib/kalkulator/calc'
import { compareScenarios, toggleScp, toMall, withPrice, type Scenario } from '../../../lib/kalkulator/compare'
import { defaultRate } from '../../../lib/kalkulator/defaults'
import type { CalcResult, CommissionRate, FeeSettings } from '../../../lib/kalkulator/types'
import type { SavedCompare, SavedProduct } from '../../lib/savedProducts'

export type CompareMode = 'scp' | 'mall' | 'price' | 'saved'

type Props = {
  a: Scenario
  rates: CommissionRate[]
  settings: FeeSettings
  /** null = belum log masuk */
  saved: SavedProduct[] | null
  /** Senario B dari halaman Produk saya (butang Banding). */
  initialB?: Scenario
  /** Label A untuk banding yang dibuka semula. */
  initialALabel?: string
  /** Laporkan banding semasa (untuk butang Simpan banding). */
  onCurrent?: (c: Omit<SavedCompare, 'ordersB'> | null) => void
  ordersA: number
  ordersB: number
  onOrders: (p: { ordersA?: number; ordersB?: number }) => void
  onCampaign: (v: boolean) => void
}

const MODES: { id: CompareMode; label: string }[] = [
  { id: 'scp', label: 'Tukar SCP' },
  { id: 'mall', label: 'Tukar ke Mall' },
  { id: 'price', label: 'Tukar harga' },
  { id: 'saved', label: 'Produk tersimpan' },
]

const num = (v: string) => (v === '' ? NaN : Number(v))
const show = (v: number) => (Number.isFinite(v) ? v : '')

function Col({ title, r, orders, monthly, onOrders, id }: { title: string; r: CalcResult; orders: number; monthly: number | null; onOrders: (v: number) => void; id: string }) {
  return (
    <div className="calc-col">
      <h4>{title}</h4>
      <div className="calc-lbl">Untung sepesanan</div>
      <div className={`calc-mid ${r.profit < 0 ? 'calc-neg' : ''}`}>{rm(r.profit)}</div>
      <ul className="calc-mini">
        <li><span>Harga jualan</span><span>{rm(r.selling)}</span></li>
        {r.fees.map((f) => <li key={f.key}><span>{f.label}</span><span>−{rm(f.amount)}</span></li>)}
        {r.cost > 0 && <li><span>Kos barang &amp; lain</span><span>−{rm(r.cost)}</span></li>}
        {r.adsCost > 0 && <li><span>Kos iklan</span><span>−{rm(r.adsCost)}</span></li>}
      </ul>
      <label htmlFor={id} className="calc-lbl mt">Pesanan sebulan (pilihan)</label>
      <input id={id} type="number" min="0" step="1" inputMode="numeric" value={show(orders)} onChange={(e) => onOrders(num(e.target.value))} />
      {monthly !== null && <div className="calc-month">Sebulan: <b className={monthly < 0 ? 'calc-neg' : 'calc-pos'}>{rm(monthly)}</b></div>}
    </div>
  )
}

export default function CompareTab({ a, rates, settings, saved, initialB, initialALabel, onCurrent, ordersA, ordersB, onOrders, onCampaign }: Props) {
  const [mode, setMode] = useState<CompareMode>(initialB ? 'saved' : 'scp')
  const [price, setPrice] = useState<number>(() => Math.round(a.input.price * 0.9 * 100) / 100)
  const [savedId, setSavedId] = useState<string>('')

  const isMall = a.input.sellerType === 'mall'
  let left: Scenario = a
  let right: Scenario | null = null
  if (mode === 'scp') {
    left = { ...a, label: a.input.scp ? 'Dengan SCP' : 'Tanpa SCP' }
    right = toggleScp(a, rates)
  } else if (mode === 'mall') {
    left = { ...a, label: isMall ? 'Shopee Mall' : 'Marketplace' }
    right = isMall
      ? { label: 'Marketplace', cluster: a.cluster, input: { ...a.input, sellerType: 'mp', ratePct: defaultRate(rates, 'mp', a.cluster, a.input.scp) } }
      : toMall(a, rates)
  } else if (mode === 'price') {
    left = { ...a, label: `Harga ${rm(a.input.price)}` }
    right = Number.isFinite(price) && price > 0 ? withPrice(a, price) : null
  } else {
    const p = saved?.find((x) => x.id === savedId)
    left = { ...a, label: !p && initialB && initialALabel ? initialALabel : 'Produk semasa' }
    right = p ? { label: p.name, input: p.input, cluster: p.cluster } : savedId === '' && initialB ? initialB : null
  }

  const current = right ? { aLabel: left.label, bLabel: right.label, bInput: right.input, bCluster: right.cluster } : null
  const key = JSON.stringify(current)
  useEffect(() => {
    onCurrent?.(current)
    return () => onCurrent?.(null)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  const c = right ? compareScenarios(left, right, ordersA, ordersB, settings) : null
  const name = (w: 'a' | 'b') => (w === 'a' ? left.label : right!.label)

  return (
    <div className="calc-receipt">
      <h3>Banding dua pilihan</h3>
      <p className="muted">A ialah produk yang anda isi. Pilih B untuk dibandingkan.</p>
      <div className="calc-seg calc-modes" role="group" aria-label="Pilih senario B">
        {MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
            {m.id === 'mall' && isMall ? 'Tukar ke Marketplace' : m.label}
          </button>
        ))}
      </div>

      {mode === 'scp' && (
        <label className="calc-inline">
          <input type="checkbox" checked={a.input.campaign} onChange={(e) => onCampaign(e.target.checked)} /> Kira untuk hari kempen
        </label>
      )}
      {mode === 'price' && (
        <div className="calc-inline-field">
          <label htmlFor="cmp-price">Harga seunit B (RM)</label>
          <input id="cmp-price" type="number" min="0" step="0.01" inputMode="decimal" value={show(price)} onChange={(e) => setPrice(num(e.target.value))} />
        </div>
      )}
      {mode === 'saved' && (
        saved === null && !initialB ? (
          <p className="calc-inline"><Link to="/login?next=%2Fkalkulator">Log masuk untuk guna produk tersimpan</Link></p>
        ) : (
          <div className="calc-inline-field">
            <label htmlFor="cmp-saved">Produk B</label>
            <select id="cmp-saved" value={savedId} onChange={(e) => setSavedId(e.target.value)}>
              <option value="">{initialB ? initialB.label : saved && saved.length ? 'Pilih produk…' : 'Belum ada produk tersimpan'}</option>
              {(saved ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )
      )}

      {c && right ? (
        <>
          <div className="calc-compare">
            <Col id="orders-a" title={`A: ${left.label}`} r={c.a} orders={ordersA} monthly={c.monthlyA} onOrders={(v) => onOrders({ ordersA: v })} />
            <Col id="orders-b" title={`B: ${right.label}`} r={c.b} orders={ordersB} monthly={c.monthlyB} onOrders={(v) => onOrders({ ordersB: v })} />
          </div>
          <p className={`alert ${c.winner === 'sama' ? 'info' : 'ok'} mt calc-verdict`}>
            {c.needed ? (
              c.needed.orders === 0 ? (
                <>{name(c.needed.who === 'a' ? 'b' : 'a')} rugi sebulan ({rm(c.needed.who === 'a' ? c.monthlyB! : c.monthlyA!)}). {name(c.needed.who)} lebih baik selagi ia untung sepesanan.</>
              ) : c.needed.orders === null ? (
                <>{name(c.needed.who)} tidak untung sepesanan — tiada jumlah pesanan yang boleh menyamai {name(c.needed.who === 'a' ? 'b' : 'a')}.</>
              ) : (
                <>{name(c.needed.who)} perlu sekurang-kurangnya <b>{c.needed.orders.toLocaleString('en-MY')} pesanan</b> sebulan untuk sama untung dengan {name(c.needed.who === 'a' ? 'b' : 'a')} ({rm(c.needed.who === 'a' ? c.monthlyB! : c.monthlyA!)} sebulan).</>
              )
            ) : c.winner === 'sama' ? (
              <>Kedua-dua pilihan sama untung{c.diffMonthly !== null ? ' sebulan' : ' sepesanan'}.</>
            ) : c.diffMonthly !== null ? (
              <><b>{name(c.winner)}</b> untung lebih <b>{rm(c.diffMonthly)}</b> sebulan.</>
            ) : (
              <><b>{name(c.winner)}</b> untung lebih <b>{rm(c.diffPerOrder)}</b> sepesanan. Isi pesanan sebulan untuk banding jumlah untung.</>
            )}
          </p>
          <p className="muted calc-note">
            Anggaran; jualan sebenar bergantung pada banyak faktor.
            {mode === 'scp' && ' SCP boleh menarik lebih ramai pembeli melalui baucar cashback — pertimbangkan sama ada jualan tambahan menampung beza caj.'}
            {mode === 'mall' && ' Kadar komisen Mall ialah anggaran; semak tawaran Shopee untuk kedai anda.'}
          </p>
        </>
      ) : (
        <p className="muted mt">{mode === 'price' ? 'Masukkan harga B.' : 'Pilih produk untuk dibandingkan.'}</p>
      )}
    </div>
  )
}
