import { calculateQuotationAmounts } from "@/lib/quotation-workflow";

export const clientVisibleInvoiceStatuses = ["issued", "paid"] as const;

export function calculateInvoiceAmount(amount: string) {
  const result = calculateQuotationAmounts([{ quantity: 1, unitPrice: amount }]);
  if (!result || result.total === "0.00") {
    return null;
  }
  return result.total;
}

export function canIssueInvoice(status: string) {
  return status === "draft";
}

export function isClientVisibleInvoiceStatus(status: string) {
  return status === "issued" || status === "paid";
}
