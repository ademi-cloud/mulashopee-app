export type SellerType = 'mp' | 'mall'
export type Cluster = 'Electronics' | 'Fashion' | 'FMCG' | 'Lifestyle'
export const CLUSTERS: Cluster[] = ['Electronics', 'Fashion', 'FMCG', 'Lifestyle']

export type FeeSettings = {
  transactionPct: number
  platformFeeRm: number
  commissionSstPct: number
  scpPct: number
  scpCampaignPct: number
  scpCapRm: number
  preorderPct: number
  uofSstPct: number
  withdrawFeeRm: number
  withdrawFreePerWeek: number
  newSellerDays: number
  newSellerOrders: number
  reviewedOn: string
}

export type CommissionRate = { sellerType: SellerType; cluster: Cluster; scp: boolean; defaultPct: number }

export type CalcInput = {
  sellerType: SellerType
  price: number
  qty: number
  voucher: number
  ship: number
  cogs: number
  pack: number
  ratePct: number
  scp: boolean
  campaign: boolean
  preorder: boolean
  newSeller: boolean
  exempt: boolean
}

export type FeeLine = {
  key: 'commission' | 'transaction' | 'platform' | 'scp' | 'preorder'
  label: string
  amount: number
  detail: string
}

export type CalcResult = {
  selling: number
  qty: number
  fees: FeeLine[]
  totalFees: number
  payout: number
  cost: number
  profit: number
  feePct: number | null
  marginPct: number | null
}
