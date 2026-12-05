import type { CalcInput, Cluster } from '../../lib/kalkulator/types'

export type SavedProduct = { id: string; name: string; input: CalcInput; cluster: Cluster; monthlyOrders: number | null; updatedAt: string }
