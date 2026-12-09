/** Modul panduan yang terbuka semasa halaman dibuka. */
export function initialOpen(modules: string[], buka: string | null): Set<string> {
  if (modules.length === 1) return new Set(modules)
  return new Set(buka && modules.includes(buka) ? [buka] : [])
}

/** Pautan ke senarai panduan dengan modul tertentu terbuka. */
export function panduanHref(module: string): string {
  return `/ahli/panduan?buka=${encodeURIComponent(module)}`
}
