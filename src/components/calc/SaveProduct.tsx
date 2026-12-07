import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { rm } from '../../../lib/kalkulator/calc'
import type { CalcInput, Cluster } from '../../../lib/kalkulator/types'
import { supabase } from '../../lib/supabase'
import { saveProduct, updateProduct, writePending, type SavedCompare, type SavedProduct } from '../../lib/savedProducts'
import { track } from '../../lib/track'

type Props = {
  input: CalcInput
  cluster: Cluster
  monthlyOrders: number
  compare?: SavedCompare | null
  loggedIn: boolean
  /** Produk yang dibuka dari Produk saya (boleh dikemas kini). */
  opened?: { id: string; name: string } | null
  loginNext: string
  onSaved: (p: SavedProduct) => void
  onUpdated: (p: Partial<SavedProduct> & { id: string }) => void
  onOpened: (o: { id: string; name: string }) => void
}

export default function SaveProduct({ input, cluster, monthlyOrders, compare, loggedIn, opened, loginNext, onSaved, onUpdated, onOpened }: Props) {
  const [step, setStep] = useState<'closed' | 'choose' | 'name'>('closed')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saved' | 'updated' | 'guest' | 'error'>('idle')
  const [error, setError] = useState('')
  const orders = Number.isFinite(monthlyOrders) ? monthlyOrders : null

  function start() {
    setStatus('idle')
    if (opened) return setStep('choose')
    askName()
  }
  function askName() {
    setName(compare ? `${compare.aLabel} vs ${compare.bLabel}`.slice(0, 80) : Number.isFinite(input.price) ? `Produk ${rm(input.price)}` : 'Produk saya')
    setStep('name')
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    try {
      await fn()
      setStep('closed')
    } catch (err) {
      setError((err as Error).message)
      setStatus('error')
    } finally {
      setBusy(false)
    }
  }

  async function saveNew(n: string) {
    const p = await saveProduct(supabase, { name: n, input, cluster, monthlyOrders: orders, compare: compare ?? null })
    onSaved(p)
    onOpened({ id: p.id, name: p.name })
    setStatus('saved')
    track('save', 'kalkulator')
  }

  function update() {
    if (!opened) return
    // Di tab Banding: simpan banding semasa. Di tab lain: banding lama dikekalkan.
    const patch = { input, cluster, monthlyOrders: orders, ...(compare ? { compare } : {}) }
    return run(async () => {
      const found = await updateProduct(supabase, opened.id, patch)
      if (!found) return saveNew(opened.name) // sudah dipadam di tempat lain → simpan sebagai baru
      onUpdated({ id: opened.id, ...patch })
      setStatus('updated')
      track('save', 'kalkulator')
    })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !name.trim()) return
    if (!loggedIn) {
      writePending({ name: name.trim(), input, cluster, monthlyOrders: orders, compare: compare ?? null })
      setStep('closed')
      setStatus('guest')
      track('save', 'kalkulator')
      return
    }
    run(() => saveNew(name.trim()))
  }

  const label = compare ? '💾 Simpan banding ini' : '💾 Simpan produk'
  return (
    <div className="calc-save">
      {step === 'name' ? (
        <form onSubmit={submit} className="calc-save-form">
          <label htmlFor="save-name">{compare ? 'Nama banding' : 'Nama produk'}</label>
          {compare && <small className="muted">A ({compare.aLabel}) dan B ({compare.bLabel}) serta pesanan sebulan akan disimpan bersama.</small>}
          <div className="calc-save-row">
            <input id="save-name" value={name} maxLength={80} required autoFocus onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep('closed')}>Batal</button>
          </div>
        </form>
      ) : step === 'choose' && opened ? (
        <div className="calc-save-form">
          <span className="calc-lbl">Anda membuka “{opened.name}”.</span>
          <div className="calc-save-row">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={update}>{busy ? 'Menyimpan…' : `Kemas kini “${opened.name}”`}</button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={askName}>Simpan sebagai baru</button>
            <button type="button" className="btn-link" onClick={() => setStep('closed')}>Batal</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-outline btn-sm" onClick={start}>{label}</button>
      )}
      {status === 'saved' && <p className="alert ok mt">Disimpan. <Link to="/kalkulator/produk">Lihat Produk saya →</Link></p>}
      {status === 'updated' && <p className="alert ok mt">Dikemas kini. <Link to="/kalkulator/produk">Lihat Produk saya →</Link></p>}
      {status === 'error' && <p className="alert error mt">{error}</p>}
      {status === 'guest' && (
        <div className="alert info mt calc-save-guest">
          <span>Daftar percuma untuk simpan produk anda di mana-mana peranti. Produk ini akan disimpan sebaik sahaja anda log masuk.</span>
          <span>
            <Link className="btn btn-primary btn-sm" to={loginNext.replace('/login?', '/login?daftar=1&')}>Daftar percuma</Link>{' '}
            <Link to={loginNext}>Dah ada akaun? Log masuk</Link>
          </span>
        </div>
      )}
    </div>
  )
}
