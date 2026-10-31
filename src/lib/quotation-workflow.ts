export type QuotationPriceInput = {
  quantity: number;
  unitPrice: string;
};

const maximumAmountInMinorUnits = 999_999_999_999;

function toMinorUnits(value: string) {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) {
    return null;
  }
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const minorUnits = whole * 100 + fraction;
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
}

function fromMinorUnits(value: number) {
  return `${Math.floor(value / 100)}.${(value % 100).toString().padStart(2, "0")}`;
}

export function calculateQuotationAmounts(items: QuotationPriceInput[]) {
  if (items.length === 0) {
    return null;
  }
  const lineTotals: string[] = [];
  let total = 0;

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10_000) {
      return null;
    }
    const unitPrice = toMinorUnits(item.unitPrice);
    if (unitPrice === null) {
      return null;
    }
    const lineTotal = unitPrice * item.quantity;
    total += lineTotal;
    if (
      !Number.isSafeInteger(lineTotal) ||
      lineTotal > maximumAmountInMinorUnits ||
      total > maximumAmountInMinorUnits
    ) {
      return null;
    }
    lineTotals.push(fromMinorUnits(lineTotal));
  }

  return { lineTotals, total: fromMinorUnits(total) };
}

export function getQuotationDecisionStatus(
  currentStatus: string,
  decision: "accept" | "reject",
) {
  if (currentStatus !== "offered") {
    return null;
  }
  return decision === "accept" ? "accepted" : "rejected";
}

export function canIssueQuotation(quoteRequestStatus: string) {
  return quoteRequestStatus === "submitted" ||
    quoteRequestStatus === "in_review" ||
    quoteRequestStatus === "responded";
}
