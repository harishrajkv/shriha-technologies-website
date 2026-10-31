import { createHash } from "node:crypto";
import { calculateQuotationAmounts } from "@/lib/quotation-workflow";

export const odooEntityModels = {
  lead: "crm.lead",
  quotation: "sale.order",
  project: "project.project",
  supportTicket: "helpdesk.ticket",
  invoice: "account.move",
} as const;

export type OdooEntityKind = keyof typeof odooEntityModels;
export type OdooModel = (typeof odooEntityModels)[OdooEntityKind];

export type OdooFieldValue =
  | string
  | number
  | boolean
  | null
  | OdooFieldValue[]
  | { [key: string]: OdooFieldValue };

export type OdooSyncRecord = {
  kind: OdooEntityKind;
  sourceId: string;
  sourceKey: string;
  model: OdooModel;
  values: Record<string, OdooFieldValue>;
};

type OdooLineItemInput = {
  description: string;
  productId: number;
  quantity: number;
  unitPrice: string;
};

function requireSourceId(sourceId: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(sourceId)) {
    throw new TypeError("The source record identifier is invalid.");
  }
}

function requireText(value: string, label: string, maximumLength = 12_000) {
  const normalized = value.trim();
  if (
    normalized.length === 0 ||
    normalized.length > maximumLength ||
    normalized.includes("\u0000")
  ) {
    throw new TypeError(`${label} is invalid.`);
  }
  return normalized;
}

function requirePositiveInteger(value: number, label: string) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new TypeError(`${label} must be a positive integer.`);
  }
  return value;
}

function toOdooPrice(value: string) {
  const result = calculateQuotationAmounts([{ quantity: 1, unitPrice: value }]);
  if (!result) {
    throw new TypeError("The monetary amount is invalid.");
  }
  return Number(result.total);
}

function toOdooLines(
  items: OdooLineItemInput[],
  quantityField: "product_uom_qty" | "quantity",
) {
  if (items.length === 0 || items.length > 100) {
    throw new TypeError("At least one and no more than 100 line items are required.");
  }

  return items.map((item) => {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10_000) {
      throw new TypeError("A line item quantity is invalid.");
    }

    return [
      0,
      0,
      {
        name: requireText(item.description, "Line item description", 512),
        product_id: requirePositiveInteger(item.productId, "Product identifier"),
        [quantityField]: item.quantity,
        price_unit: toOdooPrice(item.unitPrice),
      },
    ] satisfies OdooFieldValue[];
  });
}

function isValidDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toISOString().slice(0, 10) === value;
}

function createRecord(
  kind: OdooEntityKind,
  sourceId: string,
  values: Record<string, OdooFieldValue>,
): OdooSyncRecord {
  requireSourceId(sourceId);
  return {
    kind,
    sourceId,
    sourceKey: `shriha:${kind}:${sourceId}`,
    model: odooEntityModels[kind],
    values,
  };
}

export function mapQuoteRequestToOdooLead(input: {
  id: string;
  title: string;
  description: string;
  organizationName?: string | null;
}) {
  const values: Record<string, OdooFieldValue> = {
    name: requireText(input.title, "Lead title", 512),
    description: requireText(input.description, "Lead description"),
  };
  if (input.organizationName) {
    values.partner_name = requireText(input.organizationName, "Organization name", 256);
  }
  return createRecord("lead", input.id, values);
}

export function mapQuotationToOdooOrder(input: {
  id: string;
  partnerId: number;
  currencyId: number;
  validUntil: string;
  items: OdooLineItemInput[];
}) {
  if (!isValidDate(input.validUntil)) {
    throw new TypeError("The quotation expiry date is invalid.");
  }

  return createRecord("quotation", input.id, {
    partner_id: requirePositiveInteger(input.partnerId, "Partner identifier"),
    currency_id: requirePositiveInteger(input.currencyId, "Currency identifier"),
    validity_date: input.validUntil,
    order_line: toOdooLines(input.items, "product_uom_qty"),
  });
}

export function mapProjectToOdooProject(input: {
  id: string;
  title: string;
  description?: string | null;
}) {
  const values: Record<string, OdooFieldValue> = {
    name: requireText(input.title, "Project title", 512),
  };
  if (input.description) {
    values.description = requireText(input.description, "Project description");
  }
  return createRecord("project", input.id, values);
}

export function mapSupportTicketToOdooTicket(input: {
  id: string;
  title: string;
  description: string;
}) {
  return createRecord("supportTicket", input.id, {
    name: requireText(input.title, "Ticket title", 512),
    description: requireText(input.description, "Ticket description"),
  });
}

export function mapIssuedInvoiceToOdooInvoice(input: {
  id: string;
  status: string;
  partnerId: number;
  currencyId: number;
  invoiceDate: string;
  dueDate?: string | null;
  invoiceNumber?: string | null;
  items: OdooLineItemInput[];
}) {
  if (input.status !== "issued") {
    throw new TypeError("Only issued invoices can be mapped to Odoo.");
  }
  if (!isValidDate(input.invoiceDate)) {
    throw new TypeError("The invoice date is invalid.");
  }
  if (input.dueDate && !isValidDate(input.dueDate)) {
    throw new TypeError("The invoice due date is invalid.");
  }

  const values: Record<string, OdooFieldValue> = {
    move_type: "out_invoice",
    partner_id: requirePositiveInteger(input.partnerId, "Partner identifier"),
    currency_id: requirePositiveInteger(input.currencyId, "Currency identifier"),
    invoice_date: input.invoiceDate,
    invoice_line_ids: toOdooLines(input.items, "quantity"),
  };
  if (input.dueDate) {
    values.invoice_date_due = input.dueDate;
  }
  if (input.invoiceNumber) {
    values.ref = requireText(input.invoiceNumber, "Invoice number", 128);
  }
  return createRecord("invoice", input.id, values);
}

function serializeCanonical(value: OdooFieldValue, ancestors = new Set<object>()): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("Odoo record values cannot contain non-finite numbers.");
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) {
      throw new TypeError("Odoo record values cannot contain circular references.");
    }
    ancestors.add(value);
    try {
      return `[${value.map((item) => serializeCanonical(item, ancestors)).join(",")}]`;
    } finally {
      ancestors.delete(value);
    }
  }
  if (typeof value === "object") {
    if (
      ancestors.has(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
    ) {
      throw new TypeError("Odoo record values must be plain, acyclic objects.");
    }
    ancestors.add(value);
    try {
      const entries = Object.keys(value)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${serializeCanonical(value[key], ancestors)}`);
      return `{${entries.join(",")}}`;
    } finally {
      ancestors.delete(value);
    }
  }
  throw new TypeError("Odoo record values must be JSON-compatible.");
}

export function hashOdooSyncRecord(record: OdooSyncRecord) {
  requireSourceId(record.sourceId);
  if (
    record.sourceKey !== `shriha:${record.kind}:${record.sourceId}` ||
    record.model !== odooEntityModels[record.kind]
  ) {
    throw new TypeError("The Odoo record identity does not match its source.");
  }
  const canonical = serializeCanonical({
    sourceKey: record.sourceKey,
    model: record.model,
    values: record.values,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export type OdooUpsertOutcome = "created" | "updated" | "unchanged";

export interface OdooSyncGateway {
  upsertBySourceKey(input: {
    sourceKey: string;
    model: OdooModel;
    values: Record<string, OdooFieldValue>;
    contentHash: string;
  }): Promise<{ remoteId: string; outcome: OdooUpsertOutcome }>;
}

export type OdooSyncAuditEvent = {
  sourceKey: string;
  model: OdooModel;
  outcome: OdooUpsertOutcome | "started" | "unknown";
  remoteId: string | null;
};

export interface OdooSyncAudit {
  record(event: OdooSyncAuditEvent): Promise<void>;
}

export async function syncOdooRecord(
  record: OdooSyncRecord,
  gateway: OdooSyncGateway,
  audit: OdooSyncAudit,
) {
  const contentHash = hashOdooSyncRecord(record);
  const auditContext = {
    sourceKey: record.sourceKey,
    model: record.model,
  };

  await audit.record({ ...auditContext, outcome: "started", remoteId: null });

  let result: Awaited<ReturnType<OdooSyncGateway["upsertBySourceKey"]>>;
  try {
    result = await gateway.upsertBySourceKey({
      sourceKey: record.sourceKey,
      model: record.model,
      values: record.values,
      contentHash,
    });
  } catch (error) {
    try {
      await audit.record({ ...auditContext, outcome: "unknown", remoteId: null });
    } catch (auditError) {
      throw new AggregateError(
        [error, auditError],
        "Odoo synchronization and uncertainty auditing both failed.",
      );
    }
    throw error;
  }

  if (
    !result ||
    typeof result.remoteId !== "string" ||
    result.remoteId.trim().length === 0 ||
    !["created", "updated", "unchanged"].includes(result.outcome)
  ) {
    await audit.record({ ...auditContext, outcome: "unknown", remoteId: null });
    throw new Error("The Odoo gateway returned an invalid upsert result.");
  }

  await audit.record({
    ...auditContext,
    outcome: result.outcome,
    remoteId: result.remoteId,
  });
  return result;
}
