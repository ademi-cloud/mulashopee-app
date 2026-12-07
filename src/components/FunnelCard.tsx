import { useEffect, useState } from 'react'
import { normalizeRef } from '../../lib/corong/ref'
import { conversionPct, hasOver100, loadFunnel, PERIODS, type FunnelData, type Period, type Stages } from '../lib/funnel'
import { supabase } from '../lib/supabase'

const STEPS: { key: keyof Stages; label: string }[] = [
  { key: 'visitors', label: 'Pelawat' },
  { key: 'signups', label: 'Daftar' },
  { key: 'readers', label: 'Baca panduan' },
  { key: 'paid', label: 'Berbayar' },
  { key: 'coaching', label: 'Coaching' },
]
const n = (v: number | undefined) => (v ?? 0).toLocaleString('ms-MY')

export default function FunnelCard() {
  const [period, setPeriod] = useState<Period>('7d')
  const [data, setData] = useState<FunnelData | null>(null)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let live = true
    setLoading(true)
    setFailed(false)
    setData(null) // jangan paparkan angka tempoh lama semasa memuatkan
    loadFunnel(supabase, period)
      .then((d) => live && setData(d))
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [period])

  const s = data?.stages
  const max = Math.max(s?.visitors ?? 0, 1)

  return (
    <section className="mt">
      <div className="funnel-head">
        <div>
          <h2 className="section-label">Perjalanan pelanggan (funnel)</h2>
          <p className="muted small funnel-desc">Berapa ramai pelawat yang daftar, baca panduan, dan akhirnya membeli.</p>
        </div>
        <div className="funnel-periods" role="group" aria-label="Tempoh perjalanan pelanggan">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" className={`tab${period === p.id ? ' active' : ''}`} aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>
          ))}
        </div>
      </div>
      <div className="card funnel-card">
        {failed ? (
          <p className="alert error">Data perjalanan pelanggan belum tersedia (jalankan 0008_corong.sql).</p>
        ) : !s ? (
          <p className="muted">{loading ? 'Memuatkan…' : 'Tiada data.'}</p>
        ) : (
          <>
            <ul className="funnel-steps">
              {STEPS.map((st, i) => {
                const v = s[st.key] ?? 0
                return (
                  <li key={st.key}>
                    <span className="funnel-label">{st.label}</span>
                    <span className="funnel-bar"><span style={{ width: `${Math.max((v / max) * 100, v > 0 ? 2 : 0)}%` }} /></span>
                    <strong className="funnel-num">{n(v)}</strong>
                    <span className="funnel-pct">{i === 0 ? '' : conversionPct(v, s[STEPS[i - 1].key] ?? 0)}</span>
                  </li>
                )
              })}
            </ul>
            <p className="muted small">Anggaran: setiap langkah dikira dalam tempoh dipilih (bukan mengikut kumpulan orang yang sama).</p>
            {hasOver100(s) && (
              <p className="muted small">Peratus melebihi 100% bermaksud ramai pengguna lama (daftar sebelum tempoh ini) juga aktif dalam tempoh ini — angka tetap betul.</p>
            )}

            <h3 className="funnel-sub">Ikut sumber</h3>
            {data.by_source.length === 0 ? (
              <p className="muted">Belum ada data.</p>
            ) : (
              <div className="table-scroll">
                <table className="funnel-table">
                  <thead>
                    <tr><th>Sumber</th><th className="num">Pelawat</th><th className="num">Daftar</th><th className="num">Panduan</th><th className="num">Berbayar</th><th className="num">Coaching</th></tr>
                  </thead>
                  <tbody>
                    {data.by_source.map((r) => (
                      <tr key={r.ref}>
                        <td>{r.ref}</td>
                        <td className="num">{n(r.visitors)}</td>
                        <td className="num">{n(r.signups)}</td>
                        <td className="num">{n(r.readers)}</td>
                        <td className="num">{n(r.paid)}</td>
                        <td className="num">{n(r.coaching)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h3 className="funnel-sub">Kalkulator</h3>
            <p>{n(data.calc.calc_use)} mengira · {n(data.calc.save)} simpan · {n(data.calc.share_wa)} kongsi WhatsApp</p>

            <h3 className="funnel-sub">Panduan popular</h3>
            {data.top_guides.length === 0 ? (
              <p className="muted">Belum ada bacaan dalam tempoh ini.</p>
            ) : (
              <ol className="funnel-guides">
                {data.top_guides.map((g) => (
                  <li key={g.id}>{g.title} <span className="muted">({n(g.readers)})</span></li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
      <ContentLink />
    </section>
  )
}

function ContentLink() {
  const [code, setCode] = useState('tiktok')
  const [copied, setCopied] = useState(false)
  const ref = normalizeRef(code)
  const url = ref ? `${window.location.origin}/kalkulator?ref=${ref}` : ''
  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Salin pautan ini:', url)
    }
  }
  return (
    <div className="card funnel-link mt-sm">
      <h3 className="funnel-sub">Pautan untuk konten</h3>
      <p className="muted small">Taip kod sumber (cth. tiktok, ig, wa, fb-ads). Huruf kecil, nombor, - atau _ sahaja.</p>
      <div className="funnel-link-row">
        <label className="sr-only" htmlFor="ref-code">Kod sumber</label>
        <input id="ref-code" value={code} maxLength={30} onChange={(e) => { setCode(e.target.value); setCopied(false) }} />
        <code className="funnel-url">{url || 'Kod tidak sah'}</code>
        <button type="button" className="btn btn-outline btn-sm" disabled={!url} onClick={copy}>{copied ? 'Disalin ✓' : 'Salin'}</button>
      </div>
    </div>
  )
}
