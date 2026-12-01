/** Returns the recorded cash balance after full-order refunds and manually entered costs. */
export function calculateRecordedBalanceCents(
  receivedEuros: number,
  refundedEuros: number,
  recordedExpensesCents: number
): number {
  return Math.round((receivedEuros - refundedEuros) * 100) - recordedExpensesCents;
}
