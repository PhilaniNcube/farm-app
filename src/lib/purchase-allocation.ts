export const PURCHASE_ALLOCATION_TOLERANCE = 0.01;

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface PurchaseLineAmountInput {
  quantity: number;
  unitPriceNet: number;
  lineTotalNet?: number | null;
  taxRate?: number | null;
}

export interface PurchaseLineAmounts {
  net: number;
  tax: number;
  gross: number;
}

export interface PurchaseAllocationSummary {
  itemisedNet: number;
  itemisedGross: number;
  remainingGross: number;
  isFullyAllocated: boolean;
}

export function computePurchaseLineAmounts(
  line: PurchaseLineAmountInput
): PurchaseLineAmounts {
  const net = roundCurrency(line.lineTotalNet ?? line.quantity * line.unitPriceNet);
  const taxRate =
    line.taxRate != null && !Number.isNaN(line.taxRate) && line.taxRate >= 0
      ? line.taxRate
      : 0;
  const tax = roundCurrency(net * taxRate);
  const gross = roundCurrency(net + tax);
  return { net, tax, gross };
}

export function computePurchaseAllocation(
  totalGrossAmount: number,
  lines: PurchaseLineAmountInput[]
): PurchaseAllocationSummary {
  let netSum = 0;
  let grossSum = 0;

  for (const line of lines) {
    const amounts = computePurchaseLineAmounts(line);
    netSum += amounts.net;
    grossSum += amounts.gross;
  }

  const itemisedNet = roundCurrency(netSum);
  const itemisedGross = roundCurrency(grossSum);
  const rawRemaining = roundCurrency(totalGrossAmount - itemisedGross);
  const remainingGross = rawRemaining > 0 ? rawRemaining : 0;

  return {
    itemisedNet,
    itemisedGross,
    remainingGross,
    isFullyAllocated: remainingGross <= 0,
  };
}

export function doesLineExceedRemainingPurchaseValue(
  lineGross: number,
  remainingGross: number
): boolean {
  return roundCurrency(lineGross - remainingGross) > PURCHASE_ALLOCATION_TOLERANCE;
}
