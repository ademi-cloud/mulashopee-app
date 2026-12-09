import { useState } from 'react'
import { Link } from 'react-router-dom'
import { initialOpen } from '../lib/panduanOpen'
import type { Lesson, Product } from '../lib/supabase'

export default function LessonList({ lessons, products, collapsible = false, buka = null }: { lessons: Lesson[]; products: Record<string, Product>; collapsible?: boolean; buka?: string | null }) {
  const groups = lessons.reduce<Record<string, Lesson[]>>((acc, l) => {
    ;(acc[l.module] ||= []).push(l)
    return acc
  }, {})
  const [open, setOpen] = useState<Set<string>>(() => initialOpen(Object.keys(groups), buka))
  const toggle = (m: string) =>
    setOpen((cur) => {
      const next = new Set(cur)
      if (next.has(m)) next.delete(m)
      else next.add(m)
      return next
    })

  return (
    <>
      {Object.entries(groups).map(([module, items]) => {
        const product = items[0].product ? products[items[0].product] : undefined
        const locked = items.every((l) => !l.unlocked)
        const isOpen = !collapsible || open.has(module)
        const badges = (
          <>
            {!items[0].product && <span className="badge free">Percuma</span>}
            {product && !locked && <span className="badge owned">Dimiliki</span>}
            {collapsible && product && locked && <span className="badge">🔒 Berbayar</span>}
          </>
        )
        return (
          <section key={module} className="mt">
            {collapsible ? (
              <button type="button" className="card module-toggle" aria-expanded={isOpen} onClick={() => toggle(module)}>
                <span className="module-caret" aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                <span className="module-name">{module}</span>
                {badges}
                <span className="module-count">{items.length} bab</span>
              </button>
            ) : (
              <div className="module-head">
                <h2 className="section-label">{module}</h2>
                {badges}
              </div>
            )}
            {isOpen && (
            <div className={collapsible ? 'module-body' : undefined}>
            {product && locked && (
              <div className="card upsell">
                <div>
                  <b>{product.title}</b>
                  {product.description && <span className="muted block">{product.description}</span>}
                </div>
                {product.available && product.checkout_url ? (
                  <a className="btn btn-primary btn-sm" href={product.checkout_url}>
                    Buka {product.price_label ? `· ${product.price_label}` : ''}
                  </a>
                ) : (
                  <span className="badge">Akan datang</span>
                )}
              </div>
            )}
            <div className="list">
              {items.map((l) =>
                l.unlocked && l.kind === 'panduan' ? (
                  <Link key={l.id} to={`/ahli/panduan/${l.id}`} className="card list-item">
                    <span className="list-icon">📖</span>
                    <span>
                      <b>{l.title}</b>
                      {l.description && <span className="muted block">{l.description}</span>}
                    </span>
                  </Link>
                ) : l.unlocked && l.url ? (
                  <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="card list-item">
                    <span className="list-icon">{l.kind === 'video' ? '▶' : '⬇'}</span>
                    <span>
                      <b>{l.title}</b>
                      {l.description && <span className="muted block">{l.description}</span>}
                    </span>
                  </a>
                ) : (
                  <div key={l.id} className="card list-item locked">
                    <span className="list-icon">🔒</span>
                    <span>
                      <b>{l.title}</b>
                      {l.description && <span className="muted block">{l.description}</span>}
                    </span>
                  </div>
                ),
              )}
            </div>
            </div>
            )}
          </section>
        )
      })}
    </>
  )
}
