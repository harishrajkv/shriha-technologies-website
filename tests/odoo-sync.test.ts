import assert from "node:assert/strict";
import test from "node:test";
import {
  hashOdooSyncRecord,
  mapIssuedInvoiceToOdooInvoice,
  mapProjectToOdooProject,
  mapQuotationToOdooOrder,
  mapQuoteRequestToOdooLead,
  mapSupportTicketToOdooTicket,
  syncOdooRecord,
  type OdooFieldValue,
  type OdooModel,
  type OdooSyncAudit,
  type OdooSyncAuditEvent,
  type OdooSyncGateway,
  type OdooSyncRecord,
} from "@/lib/integrations/odoo-sync";

class MockOdooGateway implements OdooSyncGateway {
  readonly records = new Map<string, { remoteId: string; model: OdooModel; contentHash: string }>();
  readonly requests: Array<{ sourceKey: string; model: OdooModel; values: Record<string, OdooFieldValue> }> = [];
  fail = false;
  returnInvalidId = false;

  async upsertBySourceKey(input: {
    sourceKey: string;
    model: OdooModel;
    values: Record<string, OdooFieldValue>;
    contentHash: string;
  }) {
    if (this.fail) {
      throw new Error("Mock Odoo provider failure.");
    }
    if (this.returnInvalidId) {
      return { remoteId: " ", outcome: "created" as const };
    }
    this.requests.push(input);

    const existing = this.records.get(input.sourceKey);
    if (!existing) {
      const created = {
        remoteId: `mock-${this.records.size + 1}`,
        model: input.model,
        contentHash: input.contentHash,
      };
      this.records.set(input.sourceKey, created);
      return { remoteId: created.remoteId, outcome: "created" as const };
    }
    if (existing.model !== input.model) {
      throw new Error("A source key cannot be reused for a different Odoo model.");
    }
    if (existing.contentHash === input.contentHash) {
      return { remoteId: existing.remoteId, outcome: "unchanged" as const };
    }

    existing.contentHash = input.contentHash;
    return { remoteId: existing.remoteId, outcome: "updated" as const };
  }
}

class MockOdooAudit implements OdooSyncAudit {
  readonly events: OdooSyncAuditEvent[] = [];

  async record(event: OdooSyncAuditEvent) {
    this.events.push(event);
  }
}

function sampleRecord(overrides: Partial<OdooSyncRecord> = {}): OdooSyncRecord {
  return {
    kind: "project",
    sourceId: "project-123",
    sourceKey: "shriha:project:project-123",
    model: "project.project",
    values: { name: "Portal refresh", description: "Approved scope" },
    ...overrides,
  };
}

test("mappers use namespaced source keys and the expected Odoo models", () => {
  const lead = mapQuoteRequestToOdooLead({
    id: "request-1",
    title: "Website refresh",
    description: "Improve the public site",
    organizationName: "Example Ltd",
  });
  const project = mapProjectToOdooProject({ id: "project-1", title: "Portal" });
  const ticket = mapSupportTicketToOdooTicket({
    id: "ticket-1",
    title: "Access issue",
    description: "Unable to access the client portal.",
  });

  assert.equal(lead.model, "crm.lead");
  assert.equal(lead.sourceKey, "shriha:lead:request-1");
  assert.equal(lead.values.partner_name, "Example Ltd");
  assert.equal(project.model, "project.project");
  assert.equal(ticket.model, "helpdesk.ticket");
});

test("quotation and invoice mappings validate references and use draft Odoo records", () => {
  const items = [{
    description: "Design and implementation",
    productId: 7,
    quantity: 2,
    unitPrice: "125.50",
  }];
  const quotation = mapQuotationToOdooOrder({
    id: "quotation-1",
    partnerId: 12,
    currencyId: 1,
    validUntil: "2026-12-31",
    items,
  });
  const invoice = mapIssuedInvoiceToOdooInvoice({
    id: "invoice-1",
    status: "issued",
    partnerId: 12,
    currencyId: 1,
    invoiceDate: "2026-10-30",
    dueDate: "2026-11-29",
    invoiceNumber: "ST-2026-001",
    items,
  });

  assert.equal(quotation.model, "sale.order");
  assert.deepEqual(quotation.values.order_line, [[
    0,
    0,
    {
      name: "Design and implementation",
      product_id: 7,
      product_uom_qty: 2,
      price_unit: 125.5,
    },
  ]]);
  assert.equal(invoice.model, "account.move");
  assert.equal(invoice.values.move_type, "out_invoice");
  assert.equal(invoice.values.invoice_date_due, "2026-11-29");
  assert.deepEqual(invoice.values.invoice_line_ids, [[
    0,
    0,
    {
      name: "Design and implementation",
      product_id: 7,
      quantity: 2,
      price_unit: 125.5,
    },
  ]]);
  assert.throws(
    () => mapIssuedInvoiceToOdooInvoice({
      id: "draft-invoice",
      status: "draft",
      partnerId: 12,
      currencyId: 1,
      invoiceDate: "2026-10-30",
      items,
    }),
    /Only issued invoices/,
  );
  assert.throws(
    () => mapQuotationToOdooOrder({
      id: "quotation-2",
      partnerId: 0,
      currencyId: 1,
      validUntil: "2026-12-31",
      items,
    }),
    /Partner identifier/,
  );
  assert.throws(
    () => mapQuotationToOdooOrder({
      id: "quotation-3",
      partnerId: 12,
      currencyId: 1,
      validUntil: "2026-02-31",
      items,
    }),
    /expiry date/,
  );
});

test("mappers reject unsafe identifiers, empty descriptions, and invalid money", () => {
  assert.throws(
    () => mapProjectToOdooProject({ id: "bad id", title: "Portal" }),
    /source record identifier/,
  );
  assert.throws(
    () => mapSupportTicketToOdooTicket({ id: "ticket-2", title: " ", description: "Details" }),
    /Ticket title/,
  );
  assert.throws(
    () => mapQuotationToOdooOrder({
      id: "quotation-3",
      partnerId: 12,
      currencyId: 1,
      validUntil: "2026-12-31",
      items: [{ description: "Work", productId: 7, quantity: 1, unitPrice: "1.239" }],
    }),
    /monetary amount/,
  );
});

test("record hashes are stable regardless of object key order", () => {
  const first = sampleRecord({
    values: { description: "Scope", name: "Portal" },
  });
  const second = sampleRecord({
    values: { name: "Portal", description: "Scope" },
  });

  assert.equal(hashOdooSyncRecord(first), hashOdooSyncRecord(second));
  assert.notEqual(hashOdooSyncRecord(first), hashOdooSyncRecord(sampleRecord()));
});

test("sync uses an idempotency key and records only safe audit metadata", async () => {
  const gateway = new MockOdooGateway();
  const audit = new MockOdooAudit();
  const record = sampleRecord();

  const first = await syncOdooRecord(record, gateway, audit);
  const retry = await syncOdooRecord(record, gateway, audit);

  assert.equal(first.outcome, "created");
  assert.equal(retry.outcome, "unchanged");
  assert.equal(gateway.records.size, 1);
  assert.equal(gateway.requests.length, 2);
  assert.deepEqual(
    audit.events.map(({ outcome }) => outcome),
    ["started", "created", "started", "unchanged"],
  );
  assert.equal("values" in audit.events[0], false);
  assert.equal("description" in audit.events[0], false);
});

test("sync updates changed records without changing the source key", async () => {
  const gateway = new MockOdooGateway();
  const audit = new MockOdooAudit();

  await syncOdooRecord(sampleRecord(), gateway, audit);
  const updated = await syncOdooRecord(
    sampleRecord({ values: { name: "Portal refresh", description: "Updated scope" } }),
    gateway,
    audit,
  );

  assert.equal(updated.outcome, "updated");
  assert.equal(gateway.records.size, 1);
  assert.equal(audit.events.at(-1)?.outcome, "updated");
});

test("sync failures are recorded as unknown without swallowing provider errors", async () => {
  const gateway = new MockOdooGateway();
  const audit = new MockOdooAudit();
  gateway.fail = true;

  await assert.rejects(syncOdooRecord(sampleRecord(), gateway, audit), /Mock Odoo provider failure/);
  assert.deepEqual(
    audit.events.map(({ outcome }) => outcome),
    ["started", "unknown"],
  );
});

test("invalid gateway results are recorded as unknown", async () => {
  const gateway = new MockOdooGateway();
  const audit = new MockOdooAudit();
  gateway.returnInvalidId = true;

  await assert.rejects(syncOdooRecord(sampleRecord(), gateway, audit), /invalid upsert result/);
  assert.deepEqual(
    audit.events.map(({ outcome }) => outcome),
    ["started", "unknown"],
  );
});

test("sync rejects identities inconsistent with their source record", async () => {
  const gateway = new MockOdooGateway();
  const audit = new MockOdooAudit();

  await assert.rejects(
    syncOdooRecord(
      sampleRecord({ sourceKey: "shriha:project:another-project" }),
      gateway,
      audit,
    ),
    /identity does not match/,
  );
  assert.equal(gateway.requests.length, 0);
  assert.equal(audit.events.length, 0);
});
