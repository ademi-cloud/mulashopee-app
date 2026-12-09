import { useSearchParams } from 'react-router-dom'
import LessonList from '../components/LessonList'
import { useCatalog } from '../lib/catalog'
import type { Lesson } from '../lib/supabase'

export default function Lessons({ kind }: { kind: Lesson['kind'] }) {
  const { lessons, products, error } = useCatalog()
  const [params] = useSearchParams()
  const items = (lessons ?? []).filter((l) => l.kind === kind)

  return (
    <>
      <h1 className="page-title">{kind === 'video' ? 'Video' : kind === 'panduan' ? 'Panduan' : 'Ebook & Template'}</h1>
      {error && <p className="alert error mt">{error}</p>}
      {lessons === null && <p className="muted">Memuatkan…</p>}
      {lessons && items.length === 0 && <p className="muted">Belum ada kandungan.</p>}
      {lessons && <LessonList key={kind} lessons={items} products={products} collapsible={kind === 'panduan'} buka={params.get('buka')} />}
    </>
  )
}
