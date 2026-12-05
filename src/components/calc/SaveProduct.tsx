import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { rm } from '../../../lib/kalkulator/calc'
import type { CalcInput, Cluster } from '../../../lib/kalkulator/types'
import { supabase } from '../../lib/supabase'
import { saveProduct, writePending, type SavedCompare, type SavedProduct } from '../../lib/savedProducts'

type Props = { input: CalcInput; cluster: Cluster; monthlyOrders: number; compare?: SavedCompare | null; loggedIn: boolean; onSaved: (p: SavedProduct) => void }

const NEXT = encodeURIComponent('/kalkulator')

export default function SaveProduct({ input, cluster, monthlyOrders, compare, loggedIn, onSaved }: Props) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saved' | 'guest' | 'error'>('idle')
  const [error, setError] = useState('')

  function start() {
    setName(compare ? `${compare.aLabel} vs ${compare.bLabel}`.slice(0, 80) : Number.isFinite(input.price) ? `Produk ${rm(input.price)}` : 'Produk saya')
    setStatus('idle')
    setOpen(true)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !name.trim()) return
    const p = { name: name.trim(), input, cluster, monthlyOrders: Number.isFinite(monthlyOrders) ? monthlyOrders : null, compare: compare ?? null }
    if (!loggedIn) {
      writePending(p)
      setOpen(false)
      setStatus('guest')
      return
    }
    setBusy(true)
    try {
      onSaved(await saveProduct(supabase, p))
      setOpen(false)
      setStatus('saved')
    } catch (err) {
      setError((err as Error).message)
      setStatus('error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="calc-save">
      {open ? (
        <form onSubmit={submit} className="calc-save-form">
          <label htmlFor="save-name">{compare ? 'Nama banding' : 'Nama produk'}</label>
          {compare && <small className="muted">A ({compare.aLabel}) dan B ({compare.bLabel}) serta pesanan sebulan akan disimpan bersama.</small>}
          <div className="calc-save-row">
            <input id="save-name" value={name} maxLength={80} required autoFocus onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(false)}>Batal</button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn btn-outline btn-sm" onClick={start}>{compare ? '💾 Simpan banding ini' : '💾 Simpan produk'}</button>
      )}
      {status === 'saved' && (
        <p className="alert ok mt">Disimpan. <Link to="/kalkulator/produk">Lihat Produk saya →</Link></p>
      )}
      {status === 'error' && <p className="alert error mt">{error}</p>}
      {status === 'guest' && (
        <div className="alert info mt calc-save-guest">
          <span>Daftar percuma untuk simpan produk anda di mana-mana peranti. Produk ini akan disimpan sebaik sahaja anda log masuk.</span>
          <span>
            <Link className="btn btn-primary btn-sm" to={`/login?daftar=1&next=${NEXT}`}>Daftar percuma</Link>{' '}
            <Link to={`/login?next=${NEXT}`}>Dah ada akaun? Log masuk</Link>
          </span>
        </div>
      )}
    </div>
  )
}
