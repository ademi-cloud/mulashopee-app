import { useEffect, useState } from 'react'
import { loadFeeRates, toSettingsRow } from '../lib/feeRates'
import { supabase } from '../lib/supabase'
import { FIELDS, validateSettings } from '../../lib/kalkulator/validate'
import { CLUSTERS, type CommissionRate, type FeeSettings } from '../../lib/kalkulator/types'

const COLS: { sellerType: 'mp' | 'mall'; scp: boolean; label: string }[] = [
  { sellerType: 'mp', scp: false, label: 'Marketplace' },
  { sellerType: 'mp', scp: true, label: 'Marketplace SCP' },
  { sellerType: 'mall', scp: false, label: 'Mall' },
  { sellerType: 'mall', scp: true, label: 'Mall SCP' },
]

const parse = (v: string) => (v === '' ? NaN : Number(v))
const show = (v: number) => (Number.isFinite(v) ? v : '')

/** Kad dashboard: kemas kini kadar caj Kalkulator Caj Shopee. */
export default function FeeRatesForm() {
  const [settings, setSettings] = useState<FeeSettings | null>(null)
  const [rates, setRates] = useState<CommissionRate[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    loadFeeRates(supabase).then((r) => {
      setSettings(r.settings)
      setRates(r.rates)
      if (r.fallback) setMsg({ type: 'error', text: 'Kadar dari database tidak dapat dibaca — borang memaparkan kadar simpanan. Pastikan migrasi 0004 sudah dijalankan.' })
    })
  }, [])

  if (!settings) return <section className="mt"><h2 className="section-label">Kadar Caj Shopee</h2><p className="muted">Memuatkan…</p></section>

  const rateOf = (c: string, t: 'mp' | 'mall', scp: boolean) => rates.find((r) => r.cluster === c && r.sellerType === t && r.scp === scp)
  const setRate = (c: CommissionRate['cluster'], t: 'mp' | 'mall', scp: boolean, v: number) =>
    setRates((rs) => (rs.some((r) => r.cluster === c && r.sellerType === t && r.scp === scp)
      ? rs.map((r) => (r.cluster === c && r.sellerType === t && r.scp === scp ? { ...r, defaultPct: v } : r))
      : [...rs, { cluster: c, sellerType: t, scp, defaultPct: v }]))

  async function save() {
    if (!settings) return
    setMsg(null)
    const errs = validateSettings(settings, rates)
    setErrors(errs)
    if (errs.length) return
    setBusy(true)
    const s = await supabase.from('fee_settings').update(toSettingsRow(settings)).eq('id', 1).select('id')
    const r = s.error
      ? null
      : await supabase.from('commission_rates').upsert(
          rates.map((x) => ({ seller_type: x.sellerType, cluster: x.cluster, scp: x.scp, default_pct: x.defaultPct })),
          { onConflict: 'seller_type,cluster,scp' },
        )
    setBusy(false)
    if (s.error || r?.error) setMsg({ type: 'error', text: `Gagal simpan: ${(s.error ?? r?.error)?.message}` })
    else if (!s.data?.length) setMsg({ type: 'error', text: 'Gagal simpan: tiada kebenaran admin, atau migrasi 0004 belum dijalankan.' })
    else setMsg({ type: 'ok', text: 'Kadar disimpan. Kalkulator kini menggunakan kadar baharu.' })
  }

  return (
    <section className="mt">
      <h2 className="section-label">Kadar Caj Shopee</h2>
      <div className="card fee-form">
        <p className="muted">Kadar untuk <a href="/kalkulator" target="_blank" rel="noreferrer">Kalkulator Caj</a>. Semak di Seller Education Hub setiap kali Shopee mengumumkan perubahan.</p>
        <div className="fee-grid">
          {FIELDS.map((f) => (
            <label key={f.key}>
              {f.label}{f.unit && ` (${f.unit})`}
              <input type="number" min={f.min} max={f.max} step={f.int ? '1' : '0.01'} value={show(settings[f.key])} onChange={(e) => setSettings({ ...settings, [f.key]: parse(e.target.value) })} />
            </label>
          ))}
          <label>
            Tarikh disemak
            <input type="date" value={settings.reviewedOn} onChange={(e) => setSettings({ ...settings, reviewedOn: e.target.value })} />
          </label>
        </div>

        <h3 className="mt">Kadar komisen anggaran (% sebelum SST)</h3>
        <p className="muted calc-note">Diisi secara automatik bila pengguna memilih kluster. Pengguna masih boleh menukar kepada kadar sebenar.</p>
        <div className="guide-table">
          <table>
            <thead><tr><th>Kluster</th>{COLS.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
            <tbody>
              {CLUSTERS.map((cl) => (
                <tr key={cl}>
                  <td>{cl}</td>
                  {COLS.map((c) => (
                    <td key={c.label}>
                      <input aria-label={`${cl} ${c.label}`} className="fee-rate" type="number" min="0" max="40" step="0.1" value={show(rateOf(cl, c.sellerType, c.scp)?.defaultPct ?? NaN)} onChange={(e) => setRate(cl, c.sellerType, c.scp, parse(e.target.value))} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {errors.length > 0 && <ul className="alert error fee-errors">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        {msg && <p className={`alert ${msg.type}`}>{msg.text}</p>}
        <button className="btn btn-primary mt" onClick={() => void save()} disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan kadar'}</button>
      </div>
    </section>
  )
}
