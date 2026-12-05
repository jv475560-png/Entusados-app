export const ESTIMATED_NET_MARGIN = 0.5

export function estimatedNetProfit(income: number, expenses: number): number {
  return Math.round(income * ESTIMATED_NET_MARGIN - expenses)
}
