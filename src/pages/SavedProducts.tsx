import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { useFeeRates } from '../lib/feeRates'
import { deleteProduct, listProducts, sortProducts, updateProduct, type SavedProduct } from '../lib/savedProducts'
import { supabase } from '../lib/supabase'
import { rm } from '../../lib/kalkulator/calc'
import { DEFAULT_SETTINGS } from '../../lib/kalkulator/defaults'

export default function SavedProducts() {
  const navigate = useNavigate()
  const fee = useFeeRates(supabase)
  const settings = fee?.settings ?? DEFAULT_SETTINGS
  const [list, setList] = useState<SavedProduct[] | null>(null)
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    document.title = 'Produk saya — Kalkulator Caj Shopee'
    listProducts(supabase).then(setList).catch((e: Error) => {
      setError(e.message)
      setList([])
    })
  }, [])

  const rows = useMemo(() => (list ? sortProducts(list, settings) : []), [list, settings])

  async function saveOrders(p: SavedProduct) {
    const raw = drafts[p.id]
    if (raw === undefined) return
    const n = raw === '' ? null : Math.max(0, Math.round(Number(raw)))
    const monthlyOrders = n === null || !Number.isFinite(n) ? null : n
    setDrafts(({ [p.id]: _, ...rest }) => rest)
    if (monthlyOrders === p.monthlyOrders) return
    const before = list
    setList((l) => l && l.map((x) => (x.id === p.id ? { ...x, monthlyOrders } : x)))
    try {
      await updateProduct(supabase, p.id, { monthlyOrders })
      setError('')
    } catch (e) {
      setList(before)
      setError((e as Error).message)
    }
  }

  async function remove(p: SavedProduct) {
    if (!window.confirm(`Padam "${p.name}"?`)) return
    try {
      await deleteProduct(supabase, p.id)
      setList((l) => l && l.filter((x) => x.id !== p.id))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="calc-page">
      <header className="landing-nav container">
        <Logo />
        <span className="calc-nav">
          <Link to="/kalkulator" className="btn btn-outline btn-sm">Kalkulator</Link>
          <Link to="/ahli" className="btn btn-outline btn-sm">Ruang Ahli</Link>
        </span>
      </header>

      <main className="container prod-main">
        <h1>Produk saya</h1>
        <p className="muted">Disusun ikut untung sebulan. Isi pesanan sebulan untuk tahu produk mana paling menguntungkan.</p>
        {error && <p className="alert error">{error}</p>}
        {list === null ? (
          <p className="muted">Memuatkan…</p>
        ) : rows.length === 0 ? (
          <div className="card prod-empty">
            <p>Belum ada produk tersimpan.</p>
            <Link className="btn btn-primary btn-sm" to="/kalkulator">Buka kalkulator</Link>
          </div>
        ) : (
          <ul className="prod-list">
            {rows.map(({ product: p, result: r, monthly }, i) => (
              <li key={p.id} className="card prod-item">
                <div className="prod-head">
                  <b>{monthly !== null && i === 0 && rows.length > 1 ? '🏆 ' : ''}{p.name}</b>
                  <span className="muted">{p.input.sellerType === 'mall' ? 'Shopee Mall' : 'Marketplace'} · {p.cluster} · {rm(Number.isFinite(p.input.price) ? p.input.price : 0)}</span>
                </div>
                <div className="prod-nums">
                  <div><span className="calc-lbl">Untung sepesanan</span><b className={r.profit < 0 ? 'calc-neg' : ''}>{rm(r.profit)}</b></div>
                  <div>
                    <label className="calc-lbl" htmlFor={`orders-${p.id}`}>Pesanan sebulan</label>
                    <input
                      id={`orders-${p.id}`} type="number" min="0" step="1" inputMode="numeric" placeholder="–"
                      value={drafts[p.id] ?? (p.monthlyOrders ?? '')}
                      onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                      onBlur={() => saveOrders(p)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                    />
                  </div>
                  <div><span className="calc-lbl">Untung sebulan</span><b className={monthly !== null && monthly < 0 ? 'calc-neg' : 'calc-pos'}>{monthly === null ? '–' : rm(monthly)}</b></div>
                </div>
                <div className="prod-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/kalkulator', { state: { load: p } })}>Buka</button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('/kalkulator#banding', { state: { compareWith: p } })}>Banding</button>
                  <button type="button" className="btn-link prod-del" onClick={() => remove(p)}>Padam</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
