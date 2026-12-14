var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// desktop/validators.entry.mjs
var validators_entry_exports = {};
__export(validators_entry_exports, {
  activatePurchasing: () => activatePurchasing,
  assertCurrencyChange: () => assertCurrencyChange,
  collectLocalAlerts: () => collectLocalAlerts,
  isWorkspaceCurrency: () => isWorkspaceCurrency,
  validateAnalyticsSettings: () => validateAnalyticsSettings,
  validateAssurance: () => validateAssurance,
  validatePurchaseManifest: () => validatePurchaseManifest,
  validateQuoteManifest: () => validateQuoteManifest,
  validateReportBuilder: () => validateReportBuilder
});
module.exports = __toCommonJS(validators_entry_exports);

// src/domain/finance.mjs
var expenseKinds = ["labor", "material", "equipment", "travel", "subcontractor", "other", "overhead"];
var catalogKinds = ["service", "labor", "material", "equipment"];
var own = (value, message) => {
  if (!value) throw new Error(message);
  return value;
};
var find = (rows, id, label2) => own(rows.find((r) => r.id === id), label2 + " not found.");
var whole = (n, label2, min = 0) => {
  if (!Number.isSafeInteger(n) || n < min) throw new Error(label2 + " must be a safe whole number" + (min === 0 ? " at least 0." : "."));
  return n === 0 ? 0 : n;
};
var checked = (n) => {
  if (n > BigInt(Number.MAX_SAFE_INTEGER) || n < BigInt(Number.MIN_SAFE_INTEGER)) throw new Error("Financial or stock total exceeds its supported range.");
  return Number(n);
};
var sum = (values) => checked(values.reduce((a, b) => a + BigInt(b), 0n));
var product = (a, b) => checked(BigInt(a) * BigInt(b));
var str = (value, label2, optional = false, max2 = 240) => {
  if (value == null && optional) return "";
  if (typeof value !== "string" || value.length > max2 || !optional && !value.trim()) throw new Error(label2 + " must be valid text.");
  return value.trim();
};
var dateOnly = (n) => {
  if (n == null || n === "") return null;
  if (typeof n !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(n)) throw new Error("Due date must be YYYY-MM-DD.");
  const parsed = /* @__PURE__ */ new Date(n + "T00:00:00Z");
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== n) throw new Error("Due date must be a valid calendar date.");
  return n;
};
function ref(rows, d, predicates = () => true) {
  const reference = str(d.reference, "Reference", true);
  if (reference && rows.some((r) => predicates(r) && r.reference?.toLowerCase() === reference.toLowerCase())) throw new Error("Reference is already recorded.");
  return reference;
}
function push(s, table, type, payload, ctx, note = "") {
  const record = { ...payload, id: ctx.id(), at: ctx.now() };
  if (s[table].some((r) => r.id === record.id)) throw new Error("Duplicate record identity.");
  const event = { id: ctx.id(), at: record.at, type, entityId: record.id, note };
  s[table].push(record);
  s.history.push(event);
}
var billable = (j) => j.status === "completed" || j.status === "billed";
var job = (s, id) => find(s.jobs, id, "Work order");
var byJob = (rows, id) => rows.filter((x) => x.jobId === id);
var invNet = (s, id) => {
  const invoice = find(s.invoices, id, "Invoice");
  own(invoice.kind === "invoice", "Credit is not a billing document.");
  const credits = s.invoices.filter((r) => r.sourceId === id);
  return sum([invoice.amountCents, ...credits.map((r) => -r.amountCents)]);
};
var received = (s, id) => sum(s.receipts.filter((r) => r.invoiceId === id).map((r) => r.kind === "reversal" ? -r.amountCents : r.amountCents));
var lineNet = (r) => r.kind === "credit" ? -r.amountCents : r.amountCents;
var sumBilled = (s, id) => sum(byJob(s.invoices, id).map(lineNet));
var group = (rows, key) => {
  const groups2 = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const k = key(row);
    const existing = groups2.get(k);
    if (existing) existing.push(row);
    else groups2.set(k, [row]);
  }
  return groups2;
};
function activeDiscounts(invoices) {
  const credits = group(invoices.filter((r) => r.kind === "credit"), (r) => r.sourceId);
  return sum(invoices.filter((r) => r.kind === "invoice" && sum((credits.get(r.id) ?? []).map((c) => c.amountCents)) < r.amountCents).map((r) => r.discountCents ?? 0));
}
var stockKey = (label2 = "Main") => str(label2, "Storage location", false, 80);
var movementAt = (s, catalogId, storage) => s.movements.filter((m) => m.catalogId === catalogId && m.storage === storage);
var runningUnits = (movements) => sum(movements.map((m) => m.quantity));
var rate = (data, label2) => data == null ? null : whole(data, label2);
function saveCatalog(s, type, d, ctx) {
  const old = type === "catalog.update" ? find(s.catalog, d.id, "Catalog item") : null;
  const fields = { ...old, ...d };
  const kind = fields.kind;
  own(catalogKinds.includes(kind), "Invalid catalog item kind.");
  if (old && old.kind !== kind) throw new Error("Catalog kind cannot be changed; create a new item.");
  const sku = str(fields.sku, "SKU", true, 80);
  if (sku && s.catalog.some((c) => c.id !== old?.id && c.sku.toLowerCase() === sku.toLowerCase())) throw new Error("SKU is already recorded.");
  const record = {
    kind,
    name: str(fields.name, "Name"),
    sku,
    unit: str(fields.unit, "Unit", true, 80) || "each",
    costCents: rate(fields.costCents, "Unit cost"),
    priceCents: rate(fields.priceCents, "Selling price"),
    minimum: whole(fields.minimum ?? 0, "Minimum stock"),
    estimatedMinutes: whole(fields.estimatedMinutes ?? 0, "Estimated minutes"),
    category: str(fields.category, "Category", true),
    archived: old?.archived ?? false
  };
  if (old) {
    Object.assign(old, record);
    s.history.push({ id: ctx.id(), at: ctx.now(), type, entityId: old.id, note: "" });
  } else push(s, "catalog", type, record, ctx);
}
function move(s, type, d, ctx) {
  const c = find(s.catalog, d.catalogId, "Material");
  own(c.kind === "material", "Only materials have stock movements.");
  const kind = d.kind;
  own(["receipt", "consume", "return", "adjustment"].includes(kind), "Invalid stock movement kind.");
  if (c.archived && kind !== "return" && kind !== "adjustment") throw new Error("Catalog item is archived.");
  const place = stockKey(d.storage);
  const storage = s.movements.find((m) => m.storage.toLowerCase() === place.toLowerCase())?.storage ?? place;
  let quantity = whole(d.quantity, "Quantity", kind === "adjustment" ? Number.MIN_SAFE_INTEGER : 1);
  own(quantity !== 0, "Stock movement quantity cannot be zero.");
  const note = str(d.note, "Explanation", kind !== "adjustment", 500);
  const movements = movementAt(s, c.id, storage);
  const reference = ref(s.movements, d, (m) => m.catalogId === c.id);
  let jobId = null, sourceId = null, cost = null;
  if (kind === "consume") {
    const j = job(s, d.jobId);
    own(j.status !== "cancelled", "Cannot record consumption on a cancelled work order.");
    own(!hasMaterialDuplicate(s, j.id, reference), "This material reference is already recorded as stock or an expense.");
    jobId = j.id;
    quantity = -quantity;
    cost = rate(d.unitCostCents ?? c.costCents, "Standard unit cost");
    own(!d.sourceId, "Consumption cannot link a return source.");
  } else if (kind === "return") {
    const source2 = find(movements, d.sourceId, "Original stock consumption");
    own(source2.kind === "consume" && (!d.jobId || d.jobId === source2.jobId), "Return must match a job consumption at this storage location.");
    own(d.unitCostCents == null, "Return uses the original cost snapshot.");
    const returned = sum(movements.filter((m) => m.sourceId === source2.id).map((m) => m.quantity));
    own(quantity <= -source2.quantity - returned, "Return quantity exceeds remaining consumption.");
    jobId = source2.jobId;
    sourceId = source2.id;
    cost = source2.unitCostCents;
  } else {
    own(!d.jobId && !d.sourceId, "Stock receipts and adjustments cannot be posted as work-order costs.");
    cost = rate(d.unitCostCents ?? c.costCents, "Standard unit cost");
  }
  own(sum([runningUnits(movements), quantity]) >= 0, "Stock cannot become negative. Review or record a documented adjustment.");
  const costCents = jobId && cost !== null ? product(-quantity, cost) : null;
  if (jobId && costCents !== null) sum([...knownCosts(s, jobId), costCents]);
  push(s, "movements", type, { kind, catalogId: c.id, storage, quantity, unitCostCents: cost, costCents, jobId, sourceId, reference, note }, ctx, note);
}
function hasMaterialDuplicate(s, jobId, reference) {
  if (!reference) return false;
  const key = reference.toLowerCase();
  return s.costs.some((r) => r.jobId === jobId && r.kind === "material" && r.reference?.toLowerCase() === key) || s.movements.some((r) => r.jobId === jobId && r.reference?.toLowerCase() === key);
}
function knownCosts(s, id) {
  return [
    ...byJob(s.costs, id).filter((c) => c.kind !== "completeness" && c.amountCents != null).map((c) => c.amountCents),
    ...byJob(s.movements, id).filter((m) => m.costCents != null).map((m) => m.costCents)
  ];
}
function addCost(s, type, d, ctx) {
  const j = job(s, d.jobId);
  const note = str(d.note, "Explanation", true, 500);
  own(j.status !== "cancelled" || type === "cost.reverse", "Cannot enter new costs for a cancelled work order.");
  let kind = d.kind, amountCents = d.amountCents, sourceId = null;
  let professionalId = d.professionalId ?? null, minutes = d.minutes ?? null, rateCents = d.rateCents ?? null;
  let reference = "", visitId = null;
  if (type === "cost.complete" || type === "cost.incomplete") {
    kind = "completeness";
    amountCents = null;
    own(!professionalId && minutes == null && rateCents == null, "Completeness does not accept labor details.");
  } else if (type === "cost.reverse") {
    const source2 = find(s.costs, d.sourceId, "Original cost");
    own(source2.kind !== "completeness" && !source2.sourceId && source2.jobId === j.id, "Correction must refer to an original cost on the same work order.");
    own(note, "Cost correction requires an explanation.");
    own(!s.costs.some((c) => c.sourceId === source2.id), "Original cost has already been reversed.");
    own(!professionalId && minutes == null && rateCents == null, "A reversal preserves the original details.");
    kind = source2.kind;
    sourceId = source2.id;
    amountCents = -source2.amountCents;
    professionalId = source2.professionalId;
    visitId = source2.visitId ?? null;
    reference = ref(s.costs, d, (c) => c.jobId === j.id);
  } else {
    own(expenseKinds.includes(kind), "Invalid cost category.");
    own(!s.movements.some((m) => m.id === d.sourceId), "Inventory consumption posts its own cost. It cannot also be entered as an expense.");
    own(!d.sourceId, "Use cost.reverse for linked corrections.");
    if (d.visitId != null) {
      const visit = find(s.visits, d.visitId, "Visit");
      own(
        kind === "labor" && visit.jobId === j.id && visit.status !== "cancelled" && visit.teamId && (visit.status === "completed" || billable(j)),
        "Visit costing requires an assigned, uncanceled visit on this work order and confirmation that the visit or work order is complete."
      );
      own(!professionalId || professionalId === visit.teamId, "Visit professional does not match.");
      own(visit.rateCents != null, "Visit has no historical hourly cost; enter an explicitly sourced non-visit expense instead.");
      own(rateCents == null || rateCents === visit.rateCents, "Visit hourly cost must match its snapshot.");
      own(!s.costs.some((c) => c.visitId === visit.id && !c.sourceId && !s.costs.some((r) => r.sourceId === c.id)), "This visit already has a labor cost.");
      visitId = visit.id;
      professionalId = visit.teamId;
      rateCents = visit.rateCents;
      if (minutes != null && visit.actualMinutes != null && minutes !== visit.actualMinutes) own(note, "Explain why labor minutes differ from completed visit actuals.");
      minutes ??= visit.actualMinutes;
      own(minutes != null, "Enter actual worked minutes. Scheduled duration is not substituted.");
    }
    if (professionalId) {
      own(kind === "labor", "Only labor costs can reference a professional.");
      const person = find(s.team, professionalId, "Professional");
      rateCents ??= person.rateCents ?? person.costRateCents ?? null;
    }
    if (minutes != null) {
      own(kind === "labor", "Only labor costs support time-based calculation.");
      minutes = whole(minutes, "Minutes", 1);
      rateCents = whole(rateCents, "Hourly cost");
      const computed = checked((BigInt(minutes) * BigInt(rateCents) + 30n) / 60n);
      if (amountCents != null) own(amountCents === computed, "Entered amount does not match the historical hourly rate.");
      amountCents = computed;
    }
    amountCents = whole(amountCents, "Expense");
    reference = ref(s.costs, d, (c) => c.jobId === j.id);
    if (kind === "material") own(!hasMaterialDuplicate(s, j.id, reference), "This material reference is already recorded as stock or an expense.");
  }
  if (amountCents != null) sum([...knownCosts(s, j.id), amountCents]);
  push(s, "costs", type, { kind, jobId: j.id, amountCents, reference, note, professionalId, minutes, rateCents, sourceId, visitId, complete: type === "cost.complete" }, ctx, note);
}
function reduce(s, { type, data: d = {} }, { id, now }) {
  const ctx = { id, now };
  switch (type) {
    case "catalog.add":
    case "catalog.update":
      saveCatalog(s, type, d, ctx);
      break;
    case "catalog.archive": {
      const row = find(s.catalog, d.id, "Catalog item");
      row.archived = d.archived !== false;
      s.history.push({ id: id(), at: now(), type, entityId: row.id, note: "" });
      break;
    }
    case "stock.move":
      move(s, type, d, ctx);
      break;
    case "cost.add":
    case "cost.complete":
    case "cost.incomplete":
    case "cost.reverse":
      addCost(s, type, d, ctx);
      break;
    case "invoice.add": {
      const j = job(s, d.jobId);
      own(billable(j), "Only completed work orders can be billed.");
      const amount2 = whole(d.amountCents, "Billing amount", 1);
      const discount = whole(d.discountCents ?? 0, "Discount");
      own(amount2 > discount, "Net billed amount must be positive.");
      const capacity2 = whole(j.amountCents, "Work order amount");
      own(amount2 <= sum([capacity2, -sumBilled(s, j.id), -activeDiscounts(byJob(s.invoices, j.id))]), "Billing exceeds the remaining work order amount.");
      push(s, "invoices", type, {
        kind: "invoice",
        jobId: j.id,
        customerId: j.customerId,
        locationId: j.locationId,
        amountCents: amount2 - discount,
        grossCents: amount2,
        discountCents: discount,
        dueDate: dateOnly(d.dueDate),
        reference: ref(s.invoices, d)
      }, ctx);
      break;
    }
    case "invoice.credit": {
      const inv = find(s.invoices, d.invoiceId, "Invoice");
      own(inv.kind === "invoice", "Only invoices can be credited.");
      const amount2 = whole(d.amountCents, "Credit amount", 1);
      own(amount2 <= invNet(s, inv.id) - received(s, inv.id), "Credit exceeds outstanding; reverse the relevant receipt first if money was returned.");
      const note = str(d.note, "Explanation", false, 500);
      push(s, "invoices", type, {
        kind: "credit",
        sourceId: inv.id,
        jobId: inv.jobId,
        customerId: inv.customerId,
        locationId: inv.locationId,
        amountCents: amount2,
        reference: ref(s.invoices, d),
        note
      }, ctx, note);
      break;
    }
    case "receipt.add": {
      const inv = find(s.invoices, d.invoiceId, "Invoice");
      own(inv.kind === "invoice", "Receipts must be associated with an invoice.");
      const amount2 = whole(d.amountCents, "Receipt amount", 1);
      own(amount2 <= invNet(s, inv.id) - received(s, inv.id), "Receipt exceeds outstanding.");
      push(s, "receipts", type, {
        kind: "receipt",
        invoiceId: inv.id,
        jobId: inv.jobId,
        customerId: inv.customerId,
        locationId: inv.locationId,
        amountCents: amount2,
        reference: ref(s.receipts, d)
      }, ctx);
      break;
    }
    case "receipt.reverse": {
      const source2 = find(s.receipts, d.receiptId, "Receipt");
      own(source2.kind === "receipt", "A receipt reversal must refer to the original receipt.");
      const amount2 = whole(d.amountCents, "Reversal amount", 1);
      const prior = sum(s.receipts.filter((r) => r.sourceId === source2.id).map((r) => r.amountCents));
      own(amount2 <= source2.amountCents - prior, "Reversal exceeds available receipt balance.");
      const note = str(d.note, "Explanation", false, 500);
      push(s, "receipts", type, {
        kind: "reversal",
        sourceId: source2.id,
        invoiceId: source2.invoiceId,
        jobId: source2.jobId,
        customerId: source2.customerId,
        locationId: source2.locationId,
        amountCents: amount2,
        reference: ref(s.receipts, d),
        note
      }, ctx, note);
      break;
    }
    default:
      return false;
  }
  return true;
}
function inventory(s) {
  const totals = /* @__PURE__ */ new Map();
  for (const m of s.movements) {
    const key = JSON.stringify([m.catalogId, m.storage]);
    totals.set(key, sum([totals.get(key) ?? 0, m.quantity]));
  }
  const perCatalog = group([...totals].map(([key, quantity]) => {
    const [catalogId, storage] = JSON.parse(key);
    return { catalogId, storage, quantity };
  }), (r) => r.catalogId);
  const out = [];
  for (const c of s.catalog) {
    if (c.kind !== "material") continue;
    const rows = perCatalog.get(c.id) ?? [{ storage: "Main", quantity: 0 }];
    for (const { storage, quantity } of rows) {
      out.push({
        catalogId: c.id,
        name: c.name,
        sku: c.sku,
        storage,
        quantity,
        minimum: c.minimum,
        lowStock: quantity <= c.minimum && !c.archived,
        currentStandardValueCents: c.costCents == null ? null : product(quantity, c.costCents)
      });
    }
  }
  return out;
}

// src/domain/stock-control.mjs
var locKey = (x) => x.toLowerCase();
var rowKey = (sku, loc) => JSON.stringify([sku, locKey(loc)]);
var safe = (n) => {
  requireRule(n >= 0n && n <= BigInt(Number.MAX_SAFE_INTEGER), "Stock total is out of range.");
  return Number(n);
};
var max = BigInt(Number.MAX_SAFE_INTEGER);
var kinds = ["transfer-out", "transfer-in", "reserve", "release", "reserved-consumption", "count"];
var stockControlKind = (x) => kinds.includes(x);
function scanStockControls(s) {
  const rows = /* @__PURE__ */ new Map(), reservations = /* @__PURE__ */ new Map(), ids = /* @__PURE__ */ new Set(), xfers = /* @__PURE__ */ new Map(), origins = /* @__PURE__ */ new Set();
  const materials = new Set(s.catalog.filter((x) => x.kind === "material").map((x) => x.id)), jobs = new Set(s.jobs.map((x) => x.id));
  const available = (catalogId, storage) => rows.get(rowKey(catalogId, storage)) ?? { physical: 0n, held: 0n };
  for (const m of s.movements) {
    requireRule(!ids.has(m.id), "Duplicate stock movement.");
    ids.add(m.id);
    const x = m.procurement, k = rowKey(m.catalogId, m.storage), old = available(m.catalogId, m.storage);
    let physical = old.physical + BigInt(m.quantity), held = old.held;
    if (stockControlKind(x?.kind)) {
      requireRule(validKey(x.originKey) && !origins.has(x.originKey) && materials.has(m.catalogId), "Invalid or repeated stock-control origin.");
      origins.add(x.originKey);
      if (x.kind === "transfer-out" || x.kind === "transfer-in") {
        requireRule(validKey(x.transferId) && m.kind === "adjustment" && m.costCents == null && m.unitCostCents == null && !m.jobId && !m.sourceId && (x.kind === "transfer-out" ? m.quantity < 0 : m.quantity > 0), "Invalid inventory transfer leg.");
        const prior = xfers.get(x.transferId);
        if (x.kind === "transfer-out") {
          requireRule(!prior, "Repeated transfer identity.");
          xfers.set(x.transferId, { m, completed: false });
        } else {
          requireRule(prior && !prior.completed && prior.m.catalogId === m.catalogId && prior.m.quantity === -m.quantity && locKey(prior.m.storage) !== locKey(m.storage), "Transfer legs do not reconcile.");
          prior.completed = true;
        }
      } else if (x.kind === "count") {
        requireRule(m.kind === "adjustment" && m.costCents == null && m.unitCostCents == null && !m.jobId && !m.sourceId && whole2(x.expectedOnHand) && whole2(x.counted) && BigInt(x.expectedOnHand) === old.physical && BigInt(x.counted) === physical && typeof m.note === "string" && m.note.trim().length > 0, "Stock count no longer matches its recorded baseline.");
      } else if (x.kind === "reserve") {
        requireRule(m.kind === "reservation" && m.quantity === 0 && m.costCents == null && m.unitCostCents == null && !m.sourceId && jobs.has(m.jobId) && whole2(x.units, 1), "Invalid stock reservation.");
        held += BigInt(x.units);
        reservations.set(m.id, { id: m.id, jobId: m.jobId, catalogId: m.catalogId, storage: m.storage, remaining: BigInt(x.units) });
      } else {
        const r = reservations.get(x.reservationId), use = x.kind === "reserved-consumption";
        requireRule(
          r && r.catalogId === m.catalogId && r.jobId === m.jobId && locKey(r.storage) === locKey(m.storage) && whole2(x.units, 1) && r.remaining >= BigInt(x.units),
          "Reservation link or available reserve is invalid."
        );
        if (use) requireRule(m.kind === "consume" && m.quantity === -x.units && whole2(m.unitCostCents) && whole2(m.costCents) && BigInt(x.units) * BigInt(m.unitCostCents) === BigInt(m.costCents) && typeof m.reference === "string" && m.reference.trim() && !m.sourceId, "Invalid reserved material cost.");
        else requireRule(m.kind === "reservation" && m.quantity === 0 && m.costCents == null && m.unitCostCents == null && !m.sourceId, "Invalid reservation release.");
        r.remaining -= BigInt(x.units);
        held -= BigInt(x.units);
      }
    }
    requireRule(physical >= 0n && physical <= max && held >= 0n && held <= physical, "Not enough unreserved stock; review available quantity.");
    rows.set(k, { physical, held });
  }
  requireRule([...xfers.values()].every((t) => t.completed), "Transfer is incomplete; no changes saved.");
  return {
    reservations: [...reservations.values()].map((r) => ({ ...r, remaining: safe(r.remaining) })),
    at: (catalogId, storage) => {
      const { physical, held } = available(catalogId, storage);
      return { physical: safe(physical), held: safe(held), available: safe(physical - held) };
    }
  };
}
function onOrderByLocation(s) {
  const totals = /* @__PURE__ */ new Map();
  for (const m of s.movements) {
    const x = m.procurement;
    if (!x?.orderId) continue;
    const k = JSON.stringify([x.orderId, x.lineId]);
    totals.set(k, (totals.get(k) ?? 0n) + BigInt(m.quantity));
  }
  const rows = /* @__PURE__ */ new Map();
  for (const o of s.purchaseOrders ?? []) if (o.status === "issued") for (const l of o.lines) {
    const k = rowKey(l.catalogId, o.storage), remaining = BigInt(l.quantity) - (totals.get(JSON.stringify([o.id, l.id])) ?? 0n);
    rows.set(k, (rows.get(k) ?? 0n) + remaining);
  }
  return (catalogId, storage) => safe(rows.get(rowKey(catalogId, storage)) ?? 0n);
}

// src/domain/purchase-manifest.mjs
var bad = (m) => {
  throw new Error(m);
};
var requireRule = (x, m) => x || bad(m);
var validKey = (x) => typeof x === "string" && x.length > 0 && x.length <= 140 && !/[\x00-\x1f\x7f]/.test(x);
var whole2 = (n, min = 0) => Number.isSafeInteger(n) && n >= min;
var str2 = (x, max2 = 180) => typeof x === "string" && !!x.trim() && x === x.trim() && x.length <= max2;
var field = (x, k) => Object.hasOwn(x, k);
function unique(rows, label2) {
  const found = /* @__PURE__ */ new Map();
  requireRule(Array.isArray(rows) && rows.length <= 15e4, "Invalid " + label2 + " table.");
  for (const row of rows) {
    requireRule(row && validKey(row.id) && !found.has(row.id), "Duplicate or invalid " + label2 + " ID.");
    found.set(row.id, row);
  }
  return found;
}
function validatePurchaseManifest(s) {
  const vendors = unique(s.vendors, "supplier"), orders = unique(s.purchaseOrders, "purchase order");
  const materials = new Set(s.catalog.filter((x) => x.kind === "material").map((x) => x.id)), jobs = new Set(s.jobs.map((x) => x.id));
  const lines = /* @__PURE__ */ new Map(), names = /* @__PURE__ */ new Set(), references = /* @__PURE__ */ new Set();
  for (const v of vendors.values()) {
    requireRule(str2(v.name) && !names.has(v.name.toLowerCase()), "Invalid or repeated supplier name.");
    names.add(v.name.toLowerCase());
  }
  for (const p of orders.values()) {
    const ref2 = JSON.stringify([p.vendorId, p.reference?.toLowerCase?.()]);
    requireRule(vendors.has(p.vendorId) && str2(p.vendorName) && str2(p.storage, 80) && str2(p.reference, 80) && !references.has(ref2) && ["draft", "issued"].includes(p.status) && (!p.jobId || jobs.has(p.jobId)), "Invalid supplier, storage, order status, reference or work order.");
    references.add(ref2);
    requireRule(Array.isArray(p.lines) && p.lines.length >= 1 && p.lines.length <= 100, "Invalid purchase lines.");
    const byLine = unique(p.lines, "purchase line");
    let total = 0n;
    for (const [id, l] of byLine) {
      requireRule(materials.has(l.catalogId) && str2(l.name, 240) && whole2(l.quantity, 1) && whole2(l.unitCostCents), "Invalid order material, quantity or cost.");
      total += BigInt(l.quantity) * BigInt(l.unitCostCents);
      lines.set(JSON.stringify([p.id, id]), { p, l, net: 0n });
    }
    requireRule(whole2(p.orderedCents) && total === BigInt(p.orderedCents), "Purchase totals do not reconcile.");
  }
  const materialExpenses = new Set(s.costs.filter((c) => c.kind === "material" && typeof c.reference === "string" && c.reference).map((c) => JSON.stringify([c.jobId, c.reference.toLowerCase()])));
  const ids = /* @__PURE__ */ new Map(), origins = /* @__PURE__ */ new Set(), deliveries = /* @__PURE__ */ new Set(), balances = /* @__PURE__ */ new Map(), returned = /* @__PURE__ */ new Map(), returnRefs = /* @__PURE__ */ new Set();
  for (const m of s.movements) {
    requireRule(m && validKey(m.id) && !ids.has(m.id) && materials.has(m.catalogId) && str2(m.storage, 80) && Number.isSafeInteger(m.quantity) && (m.quantity !== 0 || ["count", "reserve", "release"].includes(m.procurement?.kind)), "Invalid historical stock movement.");
    const stock = JSON.stringify([m.catalogId, m.storage]);
    const next = (balances.get(stock) ?? 0n) + BigInt(m.quantity);
    requireRule(next >= 0n && next <= BigInt(Number.MAX_SAFE_INTEGER), "Stock ledger does not reconcile.");
    balances.set(stock, next);
    if (field(m, "procurement")) {
      const x = m.procurement;
      requireRule(x && (["receipt", "vendor-return", "consumption"].includes(x.kind) || stockControlKind(x.kind)) && validKey(x.originKey) && !origins.has(x.originKey), "Duplicate or invalid procurement origin.");
      origins.add(x.originKey);
      if (x.kind === "consumption" || x.kind === "reserved-consumption") {
        requireRule(m.kind === "consume" && m.quantity < 0 && jobs.has(m.jobId) && str2(m.reference, 160) && whole2(m.unitCostCents) && whole2(m.costCents) && BigInt(-m.quantity) * BigInt(m.unitCostCents) === BigInt(m.costCents) && !m.sourceId, "Invalid integrated material cost.");
        requireRule(!materialExpenses.has(JSON.stringify([m.jobId, m.reference.toLowerCase()])), "An inventory cost is also recorded as a direct expense.");
      } else if (!stockControlKind(x.kind)) {
        const found = lines.get(JSON.stringify([x.orderId, x.lineId]));
        requireRule(found && found.p.status === "issued" && m.catalogId === found.l.catalogId && m.storage.toLowerCase() === found.p.storage.toLowerCase() && m.jobId == null && m.sourceId == null && m.costCents == null && whole2(m.unitCostCents) && whole2(x.amountCents) && BigInt(Math.abs(m.quantity)) * BigInt(m.unitCostCents) === BigInt(x.amountCents), "Invalid receipt link, warehouse or cost.");
        if (x.kind === "receipt") {
          requireRule(m.kind === "receipt" && m.quantity > 0 && str2(x.deliveryRef, 80) && ["ordered", "recorded"].includes(x.costBasis) && (x.costBasis !== "ordered" || m.unitCostCents === found.l.unitCostCents), "Invalid purchase receipt.");
          const key = JSON.stringify([x.orderId, x.lineId, x.deliveryRef.toLowerCase()]);
          requireRule(!deliveries.has(key), "Repeated delivery reference for the order line.");
          deliveries.add(key);
        } else {
          const src = ids.get(x.receiptId), already = returned.get(x.receiptId) ?? 0n;
          requireRule(src?.procurement?.kind === "receipt" && src.procurement.orderId === x.orderId && src.procurement.lineId === x.lineId && src.unitCostCents === m.unitCostCents && src.procurement.costBasis === x.costBasis && m.kind === "adjustment" && m.quantity < 0 && str2(x.returnRef, 80) && str2(m.note, 500) && already - BigInt(m.quantity) <= BigInt(src.quantity), "Invalid or excessive vendor return.");
          const retKey = JSON.stringify([x.receiptId, x.returnRef.toLowerCase()]);
          requireRule(!returnRefs.has(retKey), "Repeated return reference.");
          returnRefs.add(retKey);
          returned.set(x.receiptId, already - BigInt(m.quantity));
        }
        found.net += BigInt(m.quantity);
        requireRule(found.net >= 0n && found.net <= BigInt(found.l.quantity), "Purchase receipt total exceeds the ordered quantity.");
      }
    }
    ids.set(m.id, m);
  }
  scanStockControls(s);
  return s;
}
function activatePurchasing(s) {
  requireRule(s?.schema === 1 && !field(s, "vendors") && !field(s, "purchaseOrders"), "Expected an untouched schema 1 workspace.");
  requireRule(!s.movements.some((m) => field(m, "procurement")), "Unexpected purchase metadata in a legacy workspace.");
  const upgraded = { ...s, schema: 2, vendors: [], purchaseOrders: [] };
  return validatePurchaseManifest(upgraded);
}

// src/domain/quote-scenarios.mjs
var nonneg = (v) => Number.isSafeInteger(v) && v >= 0;
var isId = (v) => typeof v === "string" && /^[A-Za-z0-9_:-]{1,80}$/.test(v);
var check = (ok, reason) => {
  if (!ok) throw new Error(reason);
};
var array = (x) => Array.isArray(x) && x.length <= 1e3;
function safe2(x) {
  const n = Number(x);
  check(Number.isSafeInteger(n) && BigInt(n) === x, "Amount exceeds the supported range.");
  return n;
}
function priceScenario(quote, selection = {}, { computeMargin = true } = {}) {
  const { lines = [], groups: groups2 = [] } = quote ?? {}, { options = [], extras = [] } = selection ?? {};
  check([lines, groups2, options, extras].every(array), "Invalid scenario arrays.");
  const chosen = new Set(options), added = new Set(extras);
  check(chosen.size === options.length && added.size === extras.length, "Duplicate selections.");
  const groupIds = /* @__PURE__ */ new Set(), optionIds = /* @__PURE__ */ new Set(), lineIds = /* @__PURE__ */ new Set(), selected = [];
  function visit(rows, enabled) {
    check(array(rows), "Invalid option lines.");
    for (const r of rows) {
      check(lineIds.size < 1e3 && isId(r?.id) && !lineIds.has(r.id) && nonneg(r.qty) && r.qty > 0 && (r.quantityThousandths === void 0 || nonneg(r.quantityThousandths) && r.quantityThousandths > 0) && nonneg(r.unitPriceCents) && (r.unitCostCents == null || nonneg(r.unitCostCents)) && (r.optional === void 0 || typeof r.optional === "boolean"), "Invalid or duplicate quote line.");
      lineIds.add(r.id);
      if (enabled && (!r.optional || added.delete(r.id))) selected.push(r);
    }
  }
  visit(lines, true);
  for (const g of groups2) {
    check(isId(g?.id) && !groupIds.has(g.id) && (g.required === void 0 || typeof g.required === "boolean") && array(g.options) && g.options.length >= 2, "Invalid or duplicate option group.");
    groupIds.add(g.id);
    let picked = 0;
    for (const o of g.options) {
      check(optionIds.size < 1e3 && isId(o?.id) && !optionIds.has(o.id) && array(o.lines) && o.lines.length > 0, "Invalid or duplicate option.");
      optionIds.add(o.id);
      const enabled = chosen.delete(o.id);
      picked += Number(enabled);
      visit(o.lines, enabled);
    }
    check(picked <= 1 && (!g.required || picked === 1), "Choose one alternative per required group and at most one per optional group.");
  }
  check(!chosen.size && !added.size, "Unknown option or ineligible optional line.");
  check(selected.length > 0, "Select at least one line.");
  let gross = 0n, knownCost = 0n, unknownCostLines = 0;
  const breakdown = selected.map((r) => {
    const quantity = r.quantityThousandths === void 0 ? BigInt(r.qty) * 1000n : BigInt(r.quantityThousandths);
    const amount2 = (unit) => (BigInt(unit) * quantity + 500n) / 1000n;
    const value = amount2(r.unitPriceCents), cost = r.unitCostCents == null ? null : amount2(r.unitCostCents);
    gross += value;
    if (cost === null) unknownCostLines++;
    else knownCost += cost;
    return { id: r.id, qty: r.qty, priceCents: safe2(value), costCents: cost === null ? null : safe2(cost) };
  });
  const net = unknownCostLines ? null : gross - knownCost;
  const scaled = net === null ? null : (net < 0n ? -net : net) * 10000n;
  const marginBps = !computeMargin || scaled === null || gross === 0n ? null : safe2((net < 0n ? -1n : 1n) * ((scaled * 2n + gross) / (gross * 2n)));
  return { priceCents: safe2(gross), knownCostCents: safe2(knownCost), costCents: unknownCostLines ? null : safe2(knownCost), unknownCostLines, resultCents: net === null ? null : safe2(net), marginBps, lines: breakdown };
}

// src/domain/work.mjs
var statuses = {
  draft: ["scheduled", "in_progress", "cancelled"],
  scheduled: ["assigned", "in_progress", "cancelled"],
  assigned: ["in_progress", "on_hold", "cancelled"],
  in_progress: ["on_hold", "completed", "cancelled"],
  on_hold: ["in_progress", "cancelled"],
  completed: [],
  billed: [],
  cancelled: []
};
var lineKinds = ["labor", "material", "equipment", "subcontractor", "travel", "other"];
var clean = (x, name, required = false, max2 = 1e4) => {
  if (x == null && !required) return "";
  if (typeof x !== "string" || x.trim().length > max2 || required && !x.trim()) throw Error("Invalid " + name);
  return x.trim();
};
var label = (x, n) => clean(x, n, true, 250);
var integer = (x, n, max2 = Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(x) || x < 0 || x > max2) throw Error("Invalid " + n);
  return x;
};
var optionalInt = (x, n, max2) => x == null ? null : integer(x, n, max2);
var exact = (x, n) => {
  if (x > BigInt(Number.MAX_SAFE_INTEGER) || x < 0n) throw Error(n + " exceeds supported range");
  return Number(x);
};
var norm = (x) => x.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
var find2 = (s, t, id) => {
  const row = s[t].find((r) => r.id === id);
  if (!row) throw Error("Unknown " + t + " reference");
  return row;
};
var enumValue = (x, list, n) => {
  if (!list.includes(x)) throw Error("Invalid " + n);
  return x;
};
var date = (x, n) => {
  if (x == null || x === "") return null;
  if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x) || !Number.isFinite(Date.parse(x)) || new Date(x).toISOString().slice(0, 10) !== x) throw Error("Invalid " + n);
  return x;
};
var instant = (x, n) => {
  if (x == null || x === "") return null;
  if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/.test(x) || !Number.isFinite(Date.parse(x))) throw Error("Invalid " + n);
  date(x.slice(0, 10), n);
  if (Number(x.slice(11, 13)) > 23 || Number(x.slice(14, 16)) > 59) throw Error("Invalid " + n);
  return new Date(x).toISOString();
};
var flagRecord = (s, c, type, entityId, note, extra = {}) => s.history.push({ id: c.id(), at: c.now(), type, entityId, note, ...extra });
var optionalRef = (s, table, id) => id == null ? null : find2(s, table, id).id;
var array2 = (x, n, max2) => {
  if (!Array.isArray(x) || x.length > max2) throw Error("Invalid " + n);
  return x;
};
var refs = (s, ids = []) => [...new Set(array2(ids, "attachment references", 500).map((id) => find2(s, "attachments", id).id))];
function customerPlace(s, d, { allowArchived = false } = {}) {
  const customer = find2(s, "customers", d.customerId);
  const location = find2(s, "locations", d.locationId);
  if (location.customerId !== customer.id) throw Error("Location does not belong to customer");
  if (!allowArchived && (customer.archivedAt || location.archivedAt)) throw Error("Customer or location is archived");
  return { customerId: customer.id, locationId: location.id };
}
function contacts(input = []) {
  return array2(input, "contacts", 100).map((r) => {
    const name = label(r?.name, "contact name"), email = clean(r.email, "contact email", false, 250);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error("Invalid contact email");
    return { name, email, phone: clean(r.phone, "contact phone", false, 80), role: clean(r.role, "contact role", false, 120) };
  });
}
function duplicateCustomer(s, name, billingAddress, people, except = null) {
  const duplicate = s.customers.some((r) => {
    if (r.id === except) return false;
    const sameName = norm(r.name) === norm(name);
    const sameAddress = billingAddress && r.billingAddress && norm(r.billingAddress) === norm(billingAddress);
    const overlap = people.some((c) => c.email && (r.contacts ?? []).some((p) => norm(p.email || "") === norm(c.email)));
    return sameName && (overlap || sameAddress || !billingAddress || !r.billingAddress);
  });
  if (duplicate) throw Error("Possible duplicate customer; check active and archived customer records");
}
function line(s, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Invalid estimate line");
  const stock = input.catalogId ? find2(s, "catalog", input.catalogId) : null;
  if (stock?.archived || stock?.archivedAt || stock?.active === false) throw Error("Catalog entry is archived");
  const catalogId = stock?.id ?? input.catalogId ?? null;
  const description = label(input.description ?? stock?.name ?? stock?.title ?? stock?.description, "line description");
  const rawKind = input.kind ?? stock?.kind ?? "other";
  const kind = enumValue({ service: "other", materials: "material", subcontractors: "subcontractor" }[rawKind] ?? rawKind, lineKinds, "line type");
  const qty = input.quantity ?? 1;
  if (!["string", "number"].includes(typeof qty) || !/^\d{1,7}(?:\.\d{1,3})?$/.test(String(qty))) throw Error("Invalid quantity (maximum three decimal places)");
  const [whole3, decimal = ""] = String(qty).split(".");
  const quantityThousandths = Number(whole3) * 1e3 + Number(decimal.padEnd(3, "0"));
  if (!quantityThousandths || quantityThousandths > 1e9) throw Error("Line quantity must be positive and at most 1,000,000");
  const quantity = quantityThousandths / 1e3;
  const extended = (unitPrice) => (BigInt(unitPrice) * BigInt(quantityThousandths) + 500n) / 1000n;
  const unitCostCents = optionalInt(Object.hasOwn(input, "unitCostCents") ? input.unitCostCents : stock?.unitCostCents ?? stock?.costCents, "unit cost");
  const unitPriceCents = integer(input.unitPriceCents ?? stock?.unitPriceCents ?? stock?.priceCents ?? stock?.sellCents, "unit selling price");
  const unit = label(input.unit ?? stock?.unit ?? "each", "line unit");
  if (input.taxable != null && typeof input.taxable !== "boolean") throw Error("Invalid line taxability");
  return {
    catalogId,
    description,
    kind,
    unit,
    quantity,
    quantityThousandths,
    unitCostCents,
    unitPriceCents,
    taxable: input.taxable ?? true,
    costCents: unitCostCents == null ? null : exact(extended(unitCostCents), "Line cost"),
    sellCents: exact(extended(unitPriceCents), "Line price")
  };
}
function priceEstimate(lines, { discountCents = 0, taxBps = 0, contingencyCents = 0 } = {}) {
  array2(lines, "line items", 1e3);
  integer(discountCents, "discount");
  integer(contingencyCents, "contingency");
  integer(taxBps, "tax rate in basis points", 1e4);
  const sum2 = (key, rows = lines) => rows.reduce((a, r) => a + BigInt(integer(r[key], key)), 0n);
  const subtotal = sum2("sellCents"), beforeDiscount = subtotal + BigInt(contingencyCents);
  if (BigInt(discountCents) > beforeDiscount) throw Error("Discount exceeds price before tax");
  const preTax = beforeDiscount - BigInt(discountCents);
  const taxableBefore = sum2("sellCents", lines.filter((r) => r.taxable)) + BigInt(contingencyCents);
  const taxDenominator = 10000n * beforeDiscount;
  const taxNumerator = taxableBefore * preTax * BigInt(taxBps);
  const tax = beforeDiscount ? (taxNumerator + taxDenominator / 2n) / taxDenominator : 0n;
  const estimatedCostCents = !lines.length || lines.some((r) => r.costCents == null) ? null : exact(sum2("costCents"), "Estimated cost");
  const amountCents = exact(preTax, "Pre-tax price");
  const estimatedResultCents = estimatedCostCents == null ? null : amountCents - estimatedCostCents;
  return {
    subtotalCents: exact(subtotal, "Subtotal"),
    discountCents,
    taxBps,
    contingencyCents,
    amountCents,
    taxCents: exact(tax, "Tax"),
    totalCents: exact(preTax + tax, "Total"),
    estimatedCostCents,
    estimatedResultCents,
    margin: amountCents && estimatedResultCents != null ? estimatedResultCents / amountCents : null,
    markup: estimatedCostCents && estimatedResultCents != null ? estimatedResultCents / estimatedCostCents : null
  };
}
function pricing(s, d, prior = null) {
  const lines = Object.hasOwn(d, "lines") ? array2(d.lines, "line items", 1e3).map((r) => line(s, r)) : prior?.lines ?? [];
  const get = (k) => Object.hasOwn(d, k) ? d[k] ?? 0 : prior?.[k];
  return { lines, ...priceEstimate(lines, { taxBps: get("taxBps"), discountCents: get("discountCents"), contingencyCents: get("contingencyCents") }) };
}
function configuredQuote(s, d, baseLines) {
  if (Object.hasOwn(d, "groups")) {
    if (Object.hasOwn(d, "options")) throw Error("Specify quote groups or legacy alternatives, not both.");
    const groups2 = array2(d.groups, "quote groups", 3), extras2 = array2(d.extras ?? [], "quote extras", 50);
    if (!groups2.length) throw Error("Enter an alternative group.");
    const out = groups2.map((g, i) => {
      const options2 = array2(g?.options, "quote alternatives", 6);
      if (options2.length < 2) throw Error("Enter at least two alternatives in every group.");
      return { id: "group-" + i, label: label(g?.label, "group name"), options: options2.map((o, j) => {
        const rows = array2(o?.lines ?? [o?.line], "option lines", 250);
        if (!rows.length) throw Error("Each alternative needs at least one line.");
        return { id: "g" + i + "-option-" + j, label: label(o?.label, "alternative label"), lines: rows.map((r, k) => ({ id: "g" + i + "-o" + j + "-line-" + k, entry: line(s, r) })) };
      }) };
    });
    return {
      format: 2,
      base: baseLines.map((entry, i) => ({ id: "base-" + i, entry })),
      groups: out,
      extras: extras2.map((input, i) => ({ id: "extra-" + i, entry: line(s, input) }))
    };
  }
  const options = array2(d.options, "quote alternatives", 6), extras = array2(d.extras ?? [], "quote extras", 50);
  if (options.length < 2) throw Error("Enter at least two alternatives.");
  const choices = options.map((o, i) => {
    const rows = array2(o?.lines ?? [o?.line], "option lines", 250);
    if (!rows.length) throw Error("Each alternative needs at least one line.");
    return {
      id: "option-" + i,
      label: label(o?.label, "alternative label"),
      lines: rows.map((r, j) => ({ id: j === 0 ? "choice-" + i : "choice-" + i + "-" + j, entry: line(s, r) }))
    };
  });
  if (new Set(choices.map((o) => norm(o.label))).size !== choices.length) throw Error("Alternative labels must be distinct.");
  return {
    format: 1,
    base: baseLines.map((entry, i) => ({ id: "base-" + i, entry })),
    choices,
    extras: extras.map((input, i) => ({ id: "extra-" + i, entry: line(s, input) }))
  };
}
function quoteGroups(q) {
  return q?.format === 1 ? [{ id: "main", label: "Alternatives", options: q.choices }] : q?.format === 2 ? q.groups : [];
}
function scenarioPrice(q, selection, terms) {
  const groups2 = quoteGroups(q);
  if (!groups2?.length || !selection || !Array.isArray(selection.options) || !Array.isArray(selection.extras)) throw Error("Explicit quote selections are required.");
  const usable = (r, optional = false) => ({
    id: r.id,
    qty: 1,
    quantityThousandths: r.entry.quantityThousandths,
    unitPriceCents: r.entry.unitPriceCents,
    unitCostCents: r.entry.unitCostCents,
    optional
  });
  const priced = priceScenario({
    lines: [...q.base.map((r) => usable(r)), ...q.extras.map((r) => usable(r, true))],
    groups: groups2.map((g) => ({ id: g.id, required: true, options: g.options.map((o) => ({ id: o.id, lines: o.lines.map((r) => usable(r)) })) }))
  }, selection, { computeMargin: false });
  const all = new Map([...q.base, ...q.extras, ...groups2.flatMap((g) => g.options.flatMap((o) => o.lines))].map((r) => [r.id, r.entry]));
  const lines = priced.lines.map((r) => all.get(r.id)), totals = priceEstimate(lines, terms);
  if (totals.subtotalCents !== priced.priceCents || totals.estimatedCostCents !== priced.costCents) throw Error("Quote amount failed reconciliation.");
  return { lines, ...totals };
}
function quoteCombinations(q) {
  return quoteGroups(q).reduce((rows, g) => rows.flatMap((r) => g.options.map((o) => [...r, o])), [[]]);
}
function verifyQuoteTerms(q, terms) {
  if (q.format === 1) {
    for (const o of q.choices) scenarioPrice(q, { options: [o.id], extras: [] }, terms);
    return;
  }
  const entries = (a) => a.map((x) => x.entry);
  const base = entries(q.base), extra = entries(q.extras), groups2 = quoteGroups(q);
  for (const choices of quoteCombinations(q)) {
    const mandatory = [...base, ...choices.flatMap((o) => entries(o.lines))];
    priceEstimate(mandatory, terms);
    const all = [...mandatory, ...extra];
    priceEstimate(all, terms);
    if (all.reduce((n, x) => n + BigInt(x.costCents ?? 0), 0n) > BigInt(Number.MAX_SAFE_INTEGER))
      throw Error("Quote known costs exceed supported range.");
  }
}
function cleanQuoteRevision(r, c, before, reason, values) {
  r.revisions.push({ version: r.version, at: c.now(), reason, snapshot: structuredClone(before) });
  Object.assign(r, values, { status: "draft", version: r.version + 1, acceptedAt: null });
}
function verifyQuoteLine(entry) {
  const normalized = line({ catalog: [] }, { ...entry, catalogId: null });
  normalized.catalogId = entry.catalogId;
  if (JSON.stringify(normalized) !== JSON.stringify(entry) || entry.catalogId != null && typeof entry.catalogId !== "string") throw Error("Invalid historical quote line.");
}
function verifyQuoteStructure(q) {
  if (![1, 2].includes(q.format) || !Array.isArray(q.base) || q.base.length > 1e3 || !Array.isArray(q.extras) || q.extras.length > 50) throw Error("Invalid saved quote options.");
  const groups2 = quoteGroups(q);
  const labels = /* @__PURE__ */ new Set();
  if (!Array.isArray(groups2) || !groups2.length || groups2.length > 3) throw Error("Invalid saved quote groups.");
  let count = q.base.length + q.extras.length;
  for (const [i, g] of groups2.entries()) {
    const name = norm(label(g?.label, "group name"));
    if (labels.has(name) || g.id !== (q.format === 1 ? "main" : "group-" + i) || !Array.isArray(g.options) || g.options.length < 2 || g.options.length > 6) throw Error("Invalid or duplicate quote group.");
    labels.add(name);
    const names = /* @__PURE__ */ new Set();
    for (const [j, o] of g.options.entries()) {
      const title = norm(label(o?.label, "alternative label"));
      if (names.has(title) || o.id !== (q.format === 1 ? "option-" + j : "g" + i + "-option-" + j) || !Array.isArray(o.lines) || !o.lines.length || o.lines.length > 250 || o.lines.some((l, k) => l?.id !== (q.format === 1 ? k === 0 ? "choice-" + j : "choice-" + j + "-" + k : "g" + i + "-o" + j + "-line-" + k)))
        throw Error("Invalid saved quote option identifiers or duplicate alternative names.");
      names.add(title);
      count += o.lines.length;
    }
  }
  if (count > 1e3 || q.base.some((a, i) => a?.id !== "base-" + i) || q.extras.some((a, i) => a?.id !== "extra-" + i))
    throw Error("Invalid quote lines or more than 1,000 lines across alternatives.");
  for (const { entry } of [...q.base, ...q.extras, ...groups2.flatMap((g) => g.options.flatMap((o) => o.lines))]) verifyQuoteLine(entry);
}
function verifyQuoteRecord(r) {
  if (r.quote == null) {
    if (r.quoteSelection != null) throw Error("Quote selection has no options.");
    return;
  }
  const q = r.quote;
  verifyQuoteStructure(q);
  verifyQuoteTerms(q, r);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const selected = ["accepted", "converted"].includes(r.status);
  if (!(selected || r.status === "draft") || selected !== (r.quoteSelection != null)) throw Error("Invalid saved quote acceptance.");
  const expected = selected ? scenarioPrice(q, r.quoteSelection, r) : { lines: q.base.map((x) => x.entry), ...priceEstimate(q.base.map((x) => x.entry), { ...r, discountCents: 0 }) };
  for (const [k, v] of Object.entries(expected)) {
    if (!selected && k === "discountCents") continue;
    if (!same(r[k], v)) throw Error("Saved quote totals or selected lines do not reconcile.");
  }
}
function validateQuoteManifest(s) {
  const bundles = s.settings?.estimatePackages;
  if (bundles !== void 0) {
    array2(bundles, "estimate packages", 100);
    const names = /* @__PURE__ */ new Set(), ids = /* @__PURE__ */ new Set();
    for (const b of bundles) {
      if (typeof b?.id !== "string" || !b.id || ids.has(b.id) || names.has(norm(label(b.name, "package name")))) throw Error("Invalid or duplicate estimate package.");
      ids.add(b.id);
      names.add(norm(b.name));
      array2(b.lines, "package lines", 250);
      if (!b.lines.length) throw Error("Empty estimate package.");
      for (const entry of b.lines) verifyQuoteLine(entry);
      priceEstimate(b.lines);
    }
  }
  const jobs = /* @__PURE__ */ new Map();
  for (const j of s.jobs) if (j.estimateId) {
    const group2 = jobs.get(j.estimateId) ?? [];
    group2.push(j);
    jobs.set(j.estimateId, group2);
  }
  for (const r of s.estimates) {
    verifyQuoteRecord(r);
    for (const h of r.revisions ?? []) if (h?.snapshot) verifyQuoteRecord(h.snapshot);
    if (r.quote == null) continue;
    const group2 = jobs.get(r.id) ?? [];
    if (r.status === "converted") {
      const j = group2[0];
      if (group2.length !== 1 || j.id !== r.jobId || j.estimateVersion !== r.version || j.amountCents !== r.amountCents || j.estimatedCostCents !== r.estimatedCostCents || JSON.stringify(j.estimateLines) !== JSON.stringify(r.lines)) throw Error("Converted quote does not match its only work order.");
    } else if (group2.length || r.jobId) throw Error("Unconverted quote has a work order.");
  }
  return s;
}
function addEstimate(s, c, d, request = null) {
  const place = customerPlace(s, d);
  const row = {
    id: c.id(),
    ...place,
    title: label(d.title, "estimate title"),
    scope: clean(d.scope, "scope"),
    createdAt: c.now(),
    status: "draft",
    version: 1,
    revisions: [],
    requestId: request?.id ?? null,
    jobId: null,
    ...pricing(s, d)
  };
  s.estimates.push(row);
  flagRecord(s, c, "estimate.add", row.id, "Estimate created");
  return row;
}
function addJob(s, c, d, { request = null, estimate = null } = {}) {
  const place = customerPlace(s, d);
  const assetId = optionalRef(s, "assets", d.assetId);
  if (assetId) {
    const a = find2(s, "assets", assetId);
    if (a.locationId !== place.locationId || a.customerId && a.customerId !== place.customerId) throw Error("Asset does not belong to service location");
  }
  const maintenancePlanId = optionalRef(s, "plans", d.maintenancePlanId), maintenanceDate = date(d.maintenanceDate, "maintenance date");
  const maintenanceDueDate = date(d.maintenanceDueDate, "maintenance due date");
  if (Boolean(maintenancePlanId) !== Boolean(maintenanceDate) || maintenanceDueDate && !maintenancePlanId) throw Error("Maintenance plan and occurrence date are required together");
  if (maintenancePlanId) {
    const p = find2(s, "plans", maintenancePlanId);
    if (p.customerId !== place.customerId || p.locationId !== place.locationId || p.assetId && p.assetId !== assetId) throw Error("Maintenance plan does not match work order");
    if (s.jobs.some((j) => j.maintenancePlanId === maintenancePlanId && j.maintenanceDate === maintenanceDate)) throw Error("Duplicate maintenance occurrence");
  }
  const row = {
    id: c.id(),
    ...place,
    title: label(d.title, "work order title"),
    status: "draft",
    createdAt: c.now(),
    scope: clean(d.scope, "scope"),
    notes: clean(d.notes, "notes"),
    category: clean(d.category, "category", false, 120) || null,
    amountCents: optionalInt(estimate ? estimate.amountCents : d.amountCents, "estimated revenue"),
    estimatedCostCents: optionalInt(estimate ? estimate.estimatedCostCents : d.estimatedCostCents, "estimated cost"),
    estimatedMinutes: optionalInt(d.estimatedMinutes, "estimated minutes", 1e7),
    actualMinutes: null,
    assetId,
    maintenancePlanId,
    maintenanceDate,
    maintenanceDueDate,
    requestId: request?.id ?? null,
    estimateId: estimate?.id ?? null,
    estimateVersion: estimate?.version ?? null,
    estimateLines: estimate ? estimate.lines.map((r) => ({ ...r })) : [],
    attachmentIds: refs(s, d.attachmentIds),
    checklist: checklist(d.checklist),
    startedAt: null,
    completedAt: null,
    acknowledgment: null,
    completionNote: "",
    statusHistory: []
  };
  row.statusHistory.push({ status: "draft", at: row.createdAt, note: "Created" });
  s.jobs.push(row);
  flagRecord(s, c, "job.add", row.id, "Work order created");
  return row;
}
function checklist(input = []) {
  return array2(input, "checklist", 150).map((r) => {
    if (typeof r === "string") return { label: label(r, "checklist item"), required: false, done: false };
    if (!r || typeof r !== "object" || r.required != null && typeof r.required !== "boolean" || r.done != null && typeof r.done !== "boolean") throw Error("Invalid checklist item");
    return { label: label(r.label, "checklist item"), required: r.required ?? false, done: r.done ?? false };
  });
}
function getJobVisits(s, jobId) {
  return s.visits.filter((v) => v.jobId === jobId);
}
function transition(s, c, job2, status, note = "", completion = null) {
  if (!Object.hasOwn(statuses, status) || !statuses[job2.status]?.includes(status)) throw Error("Invalid work order transition");
  if (status === "cancelled" || status === "on_hold") note = label(note, "transition reason");
  if (status === "scheduled" && !getJobVisits(s, job2.id).some((v) => v.status !== "cancelled")) throw Error("Schedule an active visit first");
  if (status === "assigned" && !getJobVisits(s, job2.id).some((v) => v.status !== "cancelled" && v.teamId)) throw Error("Assign a professional to an active visit first");
  const before = job2.status, at = c.now();
  if (status === "in_progress" && !job2.startedAt) job2.startedAt = at;
  if (status === "completed") {
    if (job2.checklist.some((i) => i.required && !i.done)) throw Error("Complete required checklist items before closing work");
    job2.completedAt = at;
    if (completion) Object.assign(job2, completion);
  }
  job2.status = status;
  job2.statusHistory.push({ status, at, note });
  flagRecord(s, c, "job.transition", job2.id, note || before + " \u2192 " + status, { before, after: status });
}
function requestRow(s, c, d) {
  return {
    id: c.id(),
    ...customerPlace(s, d),
    title: label(d.title, "request title"),
    description: clean(d.description, "description"),
    priority: enumValue(d.priority ?? "normal", ["low", "normal", "high", "urgent"], "request priority"),
    source: clean(d.source, "source", false, 120),
    preferredAt: instant(d.preferredAt, "preferred appointment"),
    followUpDate: date(d.followUpDate, "follow-up date"),
    createdAt: c.now(),
    status: "open",
    attachmentIds: refs(s, d.attachmentIds),
    estimateId: null,
    jobId: null
  };
}
function acknowledgment(c, input) {
  if (input == null) return null;
  return { name: label(input.name, "acknowledgment name"), note: clean(input.note, "acknowledgment note"), recordedAt: c.now(), method: "manual_record" };
}
function reduce2(s, { type, data: d = {} }, c) {
  switch (type) {
    case "customer.add": {
      const name = label(d.name, "customer name"), billingAddress = clean(d.billingAddress, "billing address"), people = contacts(d.contacts);
      duplicateCustomer(s, name, billingAddress, people);
      const row = {
        id: c.id(),
        name,
        kind: enumValue(d.kind ?? "residential", ["residential", "commercial"], "customer type"),
        contacts: people,
        notes: clean(d.notes, "customer notes"),
        billingAddress,
        attachmentIds: refs(s, d.attachmentIds),
        createdAt: c.now(),
        archivedAt: null
      };
      s.customers.push(row);
      flagRecord(s, c, type, row.id, "Customer created");
      return true;
    }
    case "customer.edit": {
      const r = find2(s, "customers", d.customerId);
      if (r.archivedAt) throw Error("Customer is archived");
      const name = d.name === void 0 ? r.name : label(d.name, "customer name");
      const billingAddress = d.billingAddress === void 0 ? r.billingAddress : clean(d.billingAddress, "billing address");
      const people = d.contacts === void 0 ? r.contacts : contacts(d.contacts);
      duplicateCustomer(s, name, billingAddress, people, r.id);
      Object.assign(r, {
        name,
        billingAddress,
        contacts: people,
        kind: d.kind === void 0 ? r.kind : enumValue(d.kind, ["residential", "commercial"], "customer type"),
        notes: d.notes === void 0 ? r.notes : clean(d.notes, "customer notes"),
        attachmentIds: d.attachmentIds === void 0 ? r.attachmentIds : refs(s, d.attachmentIds)
      });
      flagRecord(s, c, type, r.id, "Customer details edited");
      return true;
    }
    case "customer.archive":
    case "customer.restore": {
      const r = find2(s, "customers", d.customerId), reason = label(d.reason, "reason");
      if (Boolean(r.archivedAt) !== (type === "customer.restore")) throw Error("Customer already has that state");
      r.archivedAt = type === "customer.archive" ? c.now() : null;
      flagRecord(s, c, type, r.id, reason);
      return true;
    }
    case "location.add": {
      const customer = find2(s, "customers", d.customerId);
      if (customer.archivedAt) throw Error("Customer is archived");
      const name = label(d.name, "location name"), address = label(d.address, "address");
      if (s.locations.some((r) => r.customerId === customer.id && norm(r.name) === norm(name) && norm(r.address) === norm(address))) throw Error("Duplicate service location");
      const row = { id: c.id(), customerId: customer.id, name, address, notes: clean(d.notes, "location notes"), archivedAt: null, createdAt: c.now() };
      s.locations.push(row);
      flagRecord(s, c, type, row.id, "Service location created");
      return true;
    }
    case "request.add": {
      const row = requestRow(s, c, d);
      s.requests.push(row);
      flagRecord(s, c, type, row.id, "Request received");
      return true;
    }
    case "request.update": {
      const r = find2(s, "requests", d.requestId);
      if (!["open", "follow_up", "closed"].includes(r.status)) throw Error("Converted request cannot be edited");
      if (d.status != null) {
        const status = enumValue(d.status, ["open", "follow_up", "closed"], "request status");
        if (status === "closed") label(d.reason, "closure reason");
        r.status = status;
      }
      if (Object.hasOwn(d, "description")) r.description = clean(d.description, "description");
      if (Object.hasOwn(d, "priority")) r.priority = enumValue(d.priority, ["low", "normal", "high", "urgent"], "request priority");
      if (Object.hasOwn(d, "followUpDate")) r.followUpDate = date(d.followUpDate, "follow-up date");
      if (Object.hasOwn(d, "preferredAt")) r.preferredAt = instant(d.preferredAt, "preferred appointment");
      if (Object.hasOwn(d, "attachmentIds")) r.attachmentIds = refs(s, d.attachmentIds);
      flagRecord(s, c, type, r.id, clean(d.reason, "reason") || "Request updated");
      return true;
    }
    case "request.convert": {
      const r = find2(s, "requests", d.requestId);
      if (r.estimateId || r.jobId || !["open", "follow_up"].includes(r.status)) throw Error("Request cannot be converted twice or after closure");
      const to = enumValue(d.to, ["estimate", "job"], "conversion target");
      const common = { ...d, customerId: r.customerId, locationId: r.locationId, title: r.title, scope: d.scope ?? r.description, attachmentIds: r.attachmentIds };
      if (to === "estimate") r.estimateId = addEstimate(s, c, common, r).id;
      else r.jobId = addJob(s, c, common, { request: r }).id;
      r.status = "converted";
      flagRecord(s, c, type, r.id, "Converted to " + to);
      return true;
    }
    case "estimate.add":
      addEstimate(s, c, d);
      return true;
    case "estimate.save-package": {
      const r = find2(s, "estimates", d.estimateId);
      if (d.version !== r.version) throw Error("Reopen the current estimate before saving a package.");
      const lines = r.quote?.base.map((x) => x.entry) ?? r.lines, name = label(d.name, "package name");
      const packages = s.settings.estimatePackages ?? [];
      if (!lines.length || lines.length > 250 || packages.length >= 100) throw Error("A package needs 1\u2013250 lines; the workspace limit is 100 packages.");
      if (packages.some((x) => norm(x.name) === norm(name))) throw Error("A package already uses this name.");
      s.settings.estimatePackages = [...packages, { id: c.id(), name, lines: structuredClone(lines) }];
      flagRecord(s, c, type, r.id, "Reusable package saved: " + name);
      return true;
    }
    case "estimate.apply-package": {
      const r = find2(s, "estimates", d.estimateId);
      if (r.status !== "draft" || r.quote || r.jobId || d.version !== r.version) throw Error("Apply packages only to a current standard draft before adding alternatives.");
      const b = (s.settings.estimatePackages ?? []).find((x) => x.id === d.packageId);
      if (!b) throw Error("Choose an existing estimate package.");
      const lines = [...r.lines, ...structuredClone(b.lines)], totals = priceEstimate(lines, r);
      const { revisions, ...before } = r, reason = "Package added: " + b.name;
      cleanQuoteRevision(r, c, before, reason, { lines, ...totals });
      flagRecord(s, c, type, r.id, reason);
      return true;
    }
    case "estimate.options": {
      const r = find2(s, "estimates", d.estimateId);
      if (r.jobId || !["draft", "accepted"].includes(r.status) || d.version !== r.version) throw Error("This estimate version cannot be revised.");
      const reason = label(d.reason, "revision reason");
      const q = configuredQuote(s, d, r.quote?.base.map((x) => x.entry) ?? r.lines);
      const terms = Object.fromEntries(["discountCents", "taxBps", "contingencyCents"].map((k) => [k, Object.hasOwn(d, k) ? d[k] : r[k]]));
      verifyQuoteStructure(q);
      verifyQuoteTerms(q, terms);
      const { revisions, ...before } = r, lines = q.base.map((x) => x.entry);
      const totals = priceEstimate(lines, { ...terms, discountCents: 0 });
      const scope = Object.hasOwn(d, "scope") ? clean(d.scope, "scope") : r.scope;
      cleanQuoteRevision(r, c, before, reason, { ...totals, discountCents: terms.discountCents, scope, lines, quote: q, quoteSelection: null });
      flagRecord(s, c, type, r.id, reason);
      return true;
    }
    case "estimate.accept-options": {
      const r = find2(s, "estimates", d.estimateId);
      if (r.status !== "draft" || r.jobId || !r.quote || d.version !== r.version) throw Error("Only the current, unconverted draft may be accepted.");
      const selected = scenarioPrice(r.quote, d.selection, r);
      Object.assign(r, selected, { status: "accepted", acceptedAt: c.now(), quoteSelection: structuredClone(d.selection) });
      flagRecord(s, c, type, r.id, "Option acceptance recorded manually", { version: r.version, selection: structuredClone(d.selection) });
      return true;
    }
    case "estimate.revise": {
      const r = find2(s, "estimates", d.estimateId);
      if (r.jobId || r.status === "converted") throw Error("Converted estimate is locked");
      if (r.quote) throw Error("Use the option revision action for this estimate.");
      const reason = label(d.reason, "revision reason"), price = pricing(s, d, r);
      const scope = d.scope === void 0 ? r.scope : clean(d.scope, "scope"), title = d.title === void 0 ? r.title : label(d.title, "estimate title");
      const { revisions, ...before } = r;
      const at = c.now();
      r.revisions.push({ version: r.version, at, reason, snapshot: { ...before, lines: r.lines.map((i) => ({ ...i })) } });
      Object.assign(r, price, { scope, title, status: "draft", version: r.version + 1, acceptedAt: null });
      flagRecord(s, c, type, r.id, reason);
      return true;
    }
    case "estimate.accept": {
      const r = find2(s, "estimates", d.estimateId);
      if (r.quote || r.status !== "draft" || r.jobId || r.lines.length === 0) throw Error("Only an unconverted draft with line items can be accepted");
      r.status = "accepted";
      r.acceptedAt = c.now();
      flagRecord(s, c, type, r.id, "Acceptance recorded manually");
      return true;
    }
    case "estimate.convert": {
      const r = find2(s, "estimates", d.estimateId);
      if (r.status !== "accepted" || r.jobId) throw Error("Estimate must be accepted and not already converted");
      if (r.quote) verifyQuoteRecord(r);
      const request = r.requestId ? find2(s, "requests", r.requestId) : null;
      if (request?.jobId) throw Error("Source request is already linked to a work order");
      const j = addJob(s, c, { ...d, customerId: r.customerId, locationId: r.locationId, title: r.title, scope: d.scope ?? r.scope, attachmentIds: d.attachmentIds ?? request?.attachmentIds }, { request, estimate: r });
      r.status = "converted";
      r.jobId = j.id;
      if (request) request.jobId = j.id;
      flagRecord(s, c, type, r.id, "Accepted estimate converted to work order");
      return true;
    }
    case "job.add":
      addJob(s, c, d);
      return true;
    case "job.transition": {
      const j = find2(s, "jobs", d.jobId);
      if (d.status === "billed") throw Error("Billing status comes from billing records");
      transition(s, c, j, d.status, clean(d.reason, "transition reason"));
      return true;
    }
    case "job.complete": {
      const j = find2(s, "jobs", d.jobId);
      transition(s, c, j, "completed", "Work completion recorded", {
        actualMinutes: d.actualMinutes === void 0 ? j.actualMinutes : optionalInt(d.actualMinutes, "actual minutes", 1e7),
        completionNote: clean(d.completionNote, "completion note"),
        acknowledgment: acknowledgment(c, d.acknowledgment)
      });
      return true;
    }
    case "job.correct": {
      const j = find2(s, "jobs", d.jobId), reason = label(d.reason, "correction reason");
      if (j.status === "cancelled") throw Error("Cancelled work order is locked");
      const keys = ["scope", "notes", "actualMinutes", "completionNote", "checklist", "attachmentIds", "acknowledgment"];
      const patch = {};
      for (const key of keys) if (Object.hasOwn(d, key)) {
        if (key === "actualMinutes") patch[key] = optionalInt(d[key], "actual minutes", 1e7);
        else if (key === "checklist") patch[key] = checklist(d[key]);
        else if (key === "attachmentIds") patch[key] = refs(s, d[key]);
        else if (key === "acknowledgment") patch[key] = acknowledgment(c, d[key]);
        else patch[key] = clean(d[key], key);
      }
      if (!Object.keys(patch).length) throw Error("No supported correction supplied");
      if (j.completedAt && patch.checklist?.some((i) => i.required && !i.done)) throw Error("Completed work cannot have incomplete required checklist items");
      const before = Object.fromEntries(Object.keys(patch).map((k) => [k, j[k]]));
      Object.assign(j, patch);
      flagRecord(s, c, type, j.id, reason, { before, after: patch });
      return true;
    }
    default:
      return false;
  }
}

// src/domain/schedule.mjs
var datePattern = /^\d{4}-\d{2}-\d{2}$/;
var int = (n, label2, min = 0, max2 = Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(n) || n < min || n > max2) throw Error(`Invalid ${label2}.`);
  return n;
};
var normalizeDate = (s, label2 = "date") => {
  if (typeof s !== "string" || !datePattern.test(s) || s < "1900-01-01" || s > "9998-12-31" || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s) throw Error(`Invalid ${label2}.`);
  return s;
};
var isoDate = (x) => x.toISOString().slice(0, 10);
function recurrenceDate(anchor, interval, unit, index) {
  normalizeDate(anchor);
  int(interval, "recurrence interval", 1, 366);
  int(index, "occurrence index", 0, 1e4);
  if (!["days", "weeks", "months"].includes(unit)) throw Error("Invalid recurrence unit.");
  const amount2 = interval * index;
  const date2 = new Date(anchor);
  if (unit === "months") {
    const day2 = date2.getUTCDate();
    date2.setUTCDate(1);
    date2.setUTCMonth(date2.getUTCMonth() + amount2);
    const eom = new Date(date2);
    eom.setUTCMonth(eom.getUTCMonth() + 1);
    eom.setUTCDate(0);
    date2.setUTCDate(Math.min(day2, eom.getUTCDate()));
  } else date2.setUTCDate(date2.getUTCDate() + amount2 * (unit === "weeks" ? 7 : 1));
  return normalizeDate(isoDate(date2), "occurrence date");
}
var terminal = /* @__PURE__ */ new Set(["completed", "billed", "cancelled"]);
var planDate = (p, index) => recurrenceDate(p.startDate, p.interval, p.unit, index);
function maintenanceSummary(state, today) {
  normalizeDate(today);
  const groups2 = /* @__PURE__ */ new Map();
  for (const j of state.jobs) if (j.maintenancePlanId) {
    if (!groups2.has(j.maintenancePlanId)) groups2.set(j.maintenancePlanId, []);
    groups2.get(j.maintenancePlanId).push(j);
  }
  return state.plans.map((p) => {
    const jobs = groups2.get(p.id) ?? [];
    let index = p.cursor, next = planDate(p, index);
    for (; ; ) {
      const exception = p.exceptions.find((x) => x.date === next);
      if (!exception || exception.nextDate) {
        next = exception?.nextDate ?? next;
        break;
      }
      next = planDate(p, ++index);
    }
    const pending = jobs.filter((j) => !terminal.has(j.status)).map((j) => j.maintenanceDueDate ?? j.maintenanceDate).sort()[0];
    const lastCompletedAt = jobs.filter((j) => j.completedAt && ["completed", "billed"].includes(j.status)).map((j) => j.completedAt).sort().at(-1) ?? null;
    const nextDate = p.status === "active" ? pending && pending < next ? pending : next : pending ?? null;
    return { ...p, nextDate, lastCompletedAt, overdue: nextDate != null && nextDate < today };
  });
}

// src/domain/service-assurance-020.mjs
var ensure = (condition, message) => {
  if (!condition) throw Error(message);
};
var txt = (v, n, max2, required = true) => {
  if (v == null && !required) return "";
  ensure(typeof v === "string" && v.trim().length <= max2 && (!required || v.trim()), "Invalid " + n + ".");
  return v.trim();
};
var day = (v, n) => {
  ensure(typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "1900-01-01" && v <= "9998-12-30" && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v, "Invalid " + n + ".");
  return v;
};
var integer2 = (v, n, min = 0, max2 = Number.MAX_SAFE_INTEGER) => {
  ensure(Number.isSafeInteger(v) && v >= min && v <= max2, "Invalid " + n + ".");
  return v;
};
var usageKey = (v) => v.normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
var isDone = (j) => ["completed", "billed"].includes(j.status);
var assertKeys = (x, allowed, message) => {
  ensure(x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).length === allowed.length && allowed.every((k) => Object.hasOwn(x, k)), message);
};
var isoStamp = (v) => ensure(typeof v === "string" && /Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v, "Invalid audit timestamp.");
var belongs = (a, b) => a.customerId === b.customerId && a.locationId === b.locationId && (!a.assetId || !b.assetId || a.assetId === b.assetId);
var termFor = (record, due) => record.terms.find((t) => t.start <= due && t.end >= due);
var planned = (j) => j.maintenanceDueDate ?? j.maintenanceDate;
function agreementTerm(d, ctx) {
  const start = day(d.start, "agreement start date"), end = day(d.end, "agreement end date");
  ensure(end >= start, "Agreement end cannot precede its start.");
  return {
    start,
    end,
    services: txt(d.services, "included services", 2e3),
    conditions: txt(d.conditions, "recorded conditions", 3e3, false),
    maxOrders: d.maxOrders == null ? null : integer2(d.maxOrders, "maximum orders", 1, 1e4),
    recordedAt: ctx.now()
  };
}
function warrantyFields(d, job2, ctx) {
  const start = day(d.start, "warranty start date"), end = day(d.end, "warranty end date");
  ensure(end >= start, "Warranty end cannot precede its start.");
  return {
    id: ctx.id(),
    jobId: job2.id,
    reference: txt(d.reference, "warranty reference", 100),
    start,
    end,
    scope: txt(d.scope, "warranty note", 2500),
    recordedAt: ctx.now()
  };
}
function checkAgreementCaps(jobs, a) {
  const counts = /* @__PURE__ */ new Map();
  for (const j of jobs) if (j.status !== "cancelled") {
    const term = termFor(a, planned(j));
    if (term?.maxOrders != null) {
      const count = (counts.get(term) ?? 0) + 1;
      ensure(count <= term.maxOrders, "This action exceeds the recorded agreement order limit. No work orders were saved.");
      counts.set(term, count);
    }
  }
}
function validateAssurance(s) {
  if (!Object.hasOwn(s, "serviceAssurance")) return s;
  const d = s.serviceAssurance;
  assertKeys(d, ["format", "agreements", "warranties", "returns"], "Invalid service assurance workspace.");
  ensure(d.format === 1 && [d.agreements, d.warranties, d.returns].every((x) => Array.isArray(x) && x.length <= 15e4), "Invalid service assurance workspace.");
  const jobs = new Map(s.jobs.map((j) => [j.id, j])), plans = new Map(s.plans.map((p) => [p.id, p])), byPlan = /* @__PURE__ */ new Map();
  for (const j of s.jobs) if (j.maintenancePlanId) {
    if (!byPlan.has(j.maintenancePlanId)) byPlan.set(j.maintenancePlanId, []);
    byPlan.get(j.maintenancePlanId).push(j);
  }
  const idset = /* @__PURE__ */ new Set(), planIds = /* @__PURE__ */ new Set(), refs2 = /* @__PURE__ */ new Set(), linked = /* @__PURE__ */ new Set();
  const idCheck = (id) => {
    txt(id, "service assurance ID", 100);
    ensure(!idset.has(id), "Duplicate assurance record.");
    idset.add(id);
  };
  for (const a of d.agreements) {
    assertKeys(a, ["id", "planId", "title", "terms"], "Invalid maintenance agreement.");
    idCheck(a.id);
    txt(a.title, "agreement title", 150);
    ensure(plans.has(a.planId) && !planIds.has(a.planId) && Array.isArray(a.terms) && a.terms.length > 0 && a.terms.length <= 200, "Invalid agreement plan or terms.");
    planIds.add(a.planId);
    for (const [i, t] of a.terms.entries()) {
      assertKeys(t, ["start", "end", "services", "conditions", "maxOrders", "recordedAt"], "Invalid agreement term.");
      isoStamp(t.recordedAt);
      agreementTerm(t, { now: () => t.recordedAt });
      if (i) ensure(recurrenceDate(a.terms[i - 1].end, 1, "days", 1) === t.start, "Agreement terms must be consecutive.");
    }
    checkAgreementCaps(byPlan.get(a.planId) ?? [], a);
  }
  for (const w of d.warranties) {
    assertKeys(w, ["id", "jobId", "reference", "start", "end", "scope", "recordedAt"], "Invalid warranty record.");
    idCheck(w.id);
    isoStamp(w.recordedAt);
    const job2 = jobs.get(w.jobId);
    ensure(job2 && isDone(job2), "Warranty original work order is missing.");
    warrantyFields(w, job2, { id: () => w.id, now: () => w.recordedAt });
    const ref2 = "w:" + usageKey(w.reference);
    ensure(!refs2.has(ref2), "Duplicate warranty reference.");
    refs2.add(ref2);
  }
  const warrantyMap = new Map(d.warranties.map((w) => [w.id, w]));
  for (const r of d.returns) {
    assertKeys(r, ["id", "jobId", "originalJobId", "warrantyId", "reference", "reportedOn", "reason", "recordedAt"], "Invalid service return record.");
    idCheck(r.id);
    isoStamp(r.recordedAt);
    day(r.reportedOn, "reported date");
    txt(r.reason, "return reason", 2500);
    txt(r.reference, "return reference", 100);
    const job2 = jobs.get(r.jobId), source2 = jobs.get(r.originalJobId);
    ensure(job2 && source2 && job2 !== source2 && isDone(source2) && belongs(source2, job2) && job2.assetId === source2.assetId && job2.category === "Service return", "Invalid original or return work order.");
    ensure(!r.warrantyId || warrantyMap.get(r.warrantyId)?.jobId === source2.id, "Invalid linked warranty record.");
    const ref2 = "r:" + usageKey(r.reference);
    ensure(!refs2.has(ref2), "Duplicate service return reference.");
    refs2.add(ref2);
    ensure(!linked.has(r.jobId), "Return work order already linked.");
    linked.add(r.jobId);
  }
  for (const r of d.returns) ensure(!linked.has(r.originalJobId), "A return order must point to an original service.");
  for (const w of d.warranties) ensure(!linked.has(w.jobId), "Warranty must point to an original service.");
  return s;
}

// src/domain/currency-030.mjs
var workspaceCurrencies = Object.freeze({
  USD: 2,
  EUR: 2,
  GBP: 2,
  BRL: 2,
  CAD: 2,
  AUD: 2,
  CHF: 2,
  JPY: 0,
  KRW: 0,
  CLP: 0,
  KWD: 3,
  BHD: 3,
  JOD: 3,
  OMR: 3,
  TND: 3
});
var isWorkspaceCurrency = (code) => typeof code === "string" && Object.hasOwn(workspaceCurrencies, code);
function currencyExponent(code) {
  if (!isWorkspaceCurrency(code)) throw new Error("Choose a supported operational currency.");
  return workspaceCurrencies[code];
}
function workspaceHasMoney(state) {
  if (!state) return false;
  const pending = [];
  for (const [key, value] of Object.entries(state)) {
    if (key === "settings") pending.push(value?.estimatePackages);
    else if (Array.isArray(value) && key !== "attachments") pending.push(value);
  }
  while (pending.length) {
    const v = pending.pop();
    if (v === null || typeof v !== "object") continue;
    for (const [k, val] of Object.entries(v)) {
      if (k.endsWith("Cents") && val != null) return true;
      if (val && typeof val === "object") pending.push(val);
    }
  }
  return false;
}
function assertCurrencyChange(state, next) {
  currencyExponent(next);
  if (state?.settings?.currency !== next && workspaceHasMoney(state))
    throw Error("A workspace with financial records cannot change currency. Use an empty workspace or a backup in the same currency.");
}

// src/domain/analytics-030.mjs
var widgets = Object.freeze({ capacity: "Working capacity used", conversion: "Quote conversion", returns: "Service returns reported", duration: "Paired visit duration variance" });
function validateAnalyticsSettings(s) {
  const list = s.settings.analyticsWidgets;
  if (list === void 0) return s;
  if (!Array.isArray(list) || list.length > Object.keys(widgets).length || list.some((k) => !Object.hasOwn(widgets, k)) || new Set(list).size !== list.length) throw Error("Invalid analytics widgets.");
  return s;
}

// src/domain/inspections-020.mjs
var fieldTypes = Object.freeze(["text", "number", "pass_fail", "yes_no", "not_applicable", "notes", "photos"]);
var photoTypes = Object.freeze(["image/png", "image/jpeg", "image/webp"]);
var conditionOperators = Object.freeze({
  eq: "Equals",
  ne: "Does not equal",
  gt: "Greater than",
  gte: "At least",
  lt: "Less than",
  lte: "At most",
  present: "Has an answer",
  absent: "Has no answer"
});

// src/domain/extras.mjs
var manifest = {
  "daily-dispatch": ["Daily Dispatch Schedule", "internal"],
  "weekly-schedule": ["Weekly Schedule", "internal"],
  "open-work-orders": ["Open Work Orders", "internal"],
  "completed-work-orders": ["Completed Work Orders", "internal"],
  "customer-history": ["Customer Service History", "customer"],
  "asset-history": ["Asset Maintenance History", "customer"],
  "upcoming-maintenance": ["Upcoming Maintenance", "internal"],
  "inspection-results": ["Inspection Results", "customer"],
  "inventory-balances": ["Inventory Balances", "internal"],
  "catalog": ["Service and Material Catalog", "internal"],
  "inventory-movements": ["Inventory Movements", "internal"],
  "job-costing": ["Job Costing", "internal"],
  "profitability": ["Profitability", "internal"],
  "receivables": ["Outstanding Receivables", "internal"],
  "unbilled": ["Unbilled Work", "internal"],
  "team-workload": ["Team Workload", "internal"],
  "expenses": ["Expense Summary", "internal"],
  "internal-inspections": ["Internal Inspections", "internal"]
};
var reportKeys = Object.freeze(Object.fromEntries(Object.entries(manifest).map(([k, [title]]) => [k, title])));
var reportAudiences = Object.freeze(Object.fromEntries(Object.entries(manifest).map(([k, [, audience]]) => [k, audience])));
var col = (key, label2, kind) => ({ key, label: label2, ...kind ? { kind } : {} });
var cJob = col("job", "Work order");
var cClient = col("customer", "Customer");
var cStatus = col("status", "Status");
var cDay = col("date", "Date");
var importSpec = {
  catalog: {
    table: "catalog",
    command: "catalog.add",
    reducer: reduce,
    required: ["kind", "name"],
    fields: ["name", "kind", "sku", "unit", "costCents", "priceCents", "currency", "estimatedMinutes", "minimum", "category"]
  },
  customers: {
    table: "customers",
    command: "customer.add",
    reducer: reduce2,
    required: ["name"],
    fields: ["name", "kind", "billingAddress", "contactName", "email", "phone", "role"]
  }
};
var csvImportFields = Object.freeze(Object.fromEntries(Object.entries(importSpec).map(([key, value]) => [key, Object.freeze([...value.fields])])));

// src/domain/reports-020.mjs
var newTitles = {
  "purchase-commitments": "Purchase Commitments",
  "supplier-stock-ledger": "Supplier Receipts & Returns",
  "stock-availability": "Stock Availability"
};
var reportKeys2 = Object.freeze({ ...reportKeys, ...newTitles });
var reportAudiences2 = Object.freeze({ ...reportAudiences, ...Object.fromEntries(Object.keys(newTitles).map((k) => [k, "internal"])) });
var newFilterKeys = Object.freeze({
  "purchase-commitments": ["from", "to", "vendorId", "storage", "jobId"],
  "supplier-stock-ledger": ["from", "to", "vendorId", "storage", "jobId"],
  "stock-availability": ["storage"]
});

// src/domain/report-builder-030.mjs
var text = (key, label2) => ({ key, label: label2 });
var amount = (key, label2) => ({ key, label: label2, kind: "cents" });
var integer3 = (key, label2) => ({ key, label: label2, kind: "integer" });
var definitions = {
  "service-performance": {
    label: "Service Performance and Settlement",
    audience: "internal",
    filters: ["from", "to", "customerId", "jobId"],
    columns: [
      text("date", "Completion date"),
      text("month", "Completion month"),
      text("job", "Work order"),
      text("customer", "Customer"),
      text("location", "Location"),
      text("category", "Category"),
      text("professional", "Completed by"),
      integer3("visitCount", "Completed visits"),
      integer3("plannedMinutes", "Planned minutes"),
      integer3("actualMinutes", "Actual minutes"),
      integer3("varianceMinutes", "Duration variance (min)"),
      amount("estimatedCents", "Estimated cost"),
      amount("costCents", "Reviewed direct cost"),
      amount("varianceCents", "Direct cost variance"),
      amount("revenueCents", "Recognized revenue"),
      amount("resultCents", "Gross result"),
      amount("billedCents", "Net billed for work"),
      amount("receiptsCents", "Net cash for work"),
      amount("balanceCents", "Current balance")
    ],
    group: ["month", "customer", "location", "category", "professional"],
    totals: ["visitCount", "plannedMinutes", "actualMinutes", "varianceMinutes", "estimatedCents", "costCents", "varianceCents", "revenueCents", "resultCents", "billedCents", "receiptsCents", "balanceCents"],
    note: "One row per completed work order. Related completed visits and lifetime net billing and cash are aggregated before joining. Shared and unassigned work are grouped once. Missing inputs suppress their dependent sums."
  },
  "work-economics": {
    label: "Work Order Economics",
    audience: "internal",
    filters: ["from", "to", "customerId", "jobId"],
    columns: [
      text("date", "Completion date"),
      text("job", "Work order"),
      text("customer", "Customer"),
      text("location", "Service location"),
      text("category", "Service category"),
      text("status", "Status"),
      amount("revenueCents", "Recognized revenue"),
      amount("costCents", "Actual direct cost"),
      amount("resultCents", "Gross result"),
      amount("unbilledCents", "Unbilled"),
      amount("balanceCents", "Balance currently outstanding")
    ],
    group: ["customer", "location", "category", "status"],
    totals: ["revenueCents", "costCents", "resultCents", "unbilledCents", "balanceCents"],
    note: "One row per completed work order. Date filters select the completion cohort; outstanding is the current balance for those jobs. Unknown financial values never become zero."
  },
  "open-procurement": {
    label: "Open Supplier Commitments",
    audience: "internal",
    filters: ["from", "to", "vendorId", "storage", "jobId"],
    columns: [
      text("date", "Issue date"),
      text("vendor", "Supplier"),
      text("reference", "PO reference"),
      text("storage", "Stock location"),
      text("material", "Material"),
      text("job", "Work order"),
      integer3("ordered", "Ordered units"),
      integer3("received", "Net received units"),
      integer3("remaining", "Remaining units"),
      amount("unitCostCents", "Ordered unit cost"),
      amount("outstandingCents", "Open commitment")
    ],
    group: ["vendor", "storage"],
    totals: ["outstandingCents"],
    note: "Open lines use the price recorded on the order. Commitment is not a payable or job cost; quantities across unlike materials are not totaled."
  },
  "customer-service": {
    label: "Customer Work Summary",
    audience: "customer",
    filters: ["from", "to", "customerId", "jobId"],
    columns: [text("date", "Completion date"), text("job", "Work order"), text("customer", "Customer"), text("location", "Service location"), text("status", "Status")],
    group: ["status"],
    totals: [],
    note: "Only completed work for the selected customer. Drafts, notes, prices, costs and files are not included."
  }
};
var source = (id) => Object.hasOwn(definitions, id) ? definitions[id] : null;
var check2 = (condition, message) => {
  if (!condition) throw new Error(message);
};
var cleanLabel = (v) => typeof v === "string" && v.trim() === v && v.length >= 1 && v.length <= 80 && !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(v);
var cleanId = (v) => typeof v === "string" && /^[A-Za-z0-9-]{1,100}$/.test(v);
var namedKeys = ["id", "name", "source", "columns", "groupBy", "sortBy", "sortDirection", "totals"];
var reportBuilderSources = Object.freeze(Object.fromEntries(Object.entries(definitions).map(([id, v]) => [id, v.label])));
function reportTemplates(s) {
  return s.settings.reportTemplates ?? [];
}
function validateTemplate(t) {
  check2(t && Object.keys(t).every((k) => namedKeys.includes(k) || k === "subtotalBy") && namedKeys.every((k) => Object.hasOwn(t, k)) && cleanId(t.id) && cleanLabel(t.name), "Invalid report template.");
  const d = source(t.source);
  check2(d, "Report source is not allowed.");
  const keys = new Set(d.columns.map((c) => c.key));
  check2(Array.isArray(t.columns) && t.columns.length > 0 && t.columns.length <= 12 && new Set(t.columns).size === t.columns.length && t.columns.every((k) => keys.has(k)), "Select unique permitted columns.");
  check2(typeof t.groupBy === "string" && (!t.groupBy || d.group.includes(t.groupBy)), "Grouping field is not allowed.");
  if (t.groupBy) check2(t.columns.length === 1 && t.columns[0] === t.groupBy, "Grouped reports use their category and approved sum columns only.");
  check2(Array.isArray(t.totals) && new Set(t.totals).size === t.totals.length && t.totals.every((k) => d.totals.includes(k) && (t.groupBy || t.columns.includes(k))), "Total field is not permitted.");
  check2(typeof t.sortBy === "string" && (!t.sortBy || (t.groupBy ? [t.groupBy, "rowCount", ...t.totals].includes(t.sortBy) : t.columns.includes(t.sortBy))) && ["asc", "desc"].includes(t.sortDirection), "Sort field is not allowed.");
  const subtotal = t.subtotalBy ?? "";
  check2(typeof subtotal === "string" && (!subtotal || !t.groupBy && d.audience === "internal" && d.group.includes(subtotal) && t.columns.includes(subtotal) && t.totals.length), "Subtotal requires a visible internal group column and at least one permitted total.");
  return d;
}
function validateReportBuilder(s) {
  const saved = reportTemplates(s);
  check2(Array.isArray(saved) && saved.length <= 100, "Invalid saved report list.");
  const ids = /* @__PURE__ */ new Set(), names = /* @__PURE__ */ new Set();
  for (const t of saved) {
    validateTemplate(t);
    const normalized = t.name.normalize("NFKC").toLocaleLowerCase("en-US");
    check2(!ids.has(t.id) && !names.has(normalized), "Duplicate report template.");
    ids.add(t.id);
    names.add(normalized);
  }
  return s;
}
var collator = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });

// src/domain/alerts-030.mjs
var groups = ["maintenance", "stock", "warranty", "pending"];
var dateStamp = (d) => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d + "T12:00:00Z")) && (/* @__PURE__ */ new Date(d + "T12:00:00Z")).toISOString().slice(0, 10) === d;
var inactive = /* @__PURE__ */ new Set(["closed", "converted", "cancelled", "completed", "billed"]);
function addDay(d, n) {
  const at = /* @__PURE__ */ new Date(d + "T12:00:00Z");
  at.setUTCDate(at.getUTCDate() + n);
  return at.toISOString().slice(0, 10);
}
function collectLocalAlerts(s, today, days = 14) {
  if (!dateStamp(today) || today < "1900-01-01" || today > "9998-12-01" || !Number.isInteger(days) || days < 0 || days > 90) throw Error("Invalid alert horizon.");
  const end = addDay(today, days), due = (d) => dateStamp(d) && d <= end, openJobs = new Set(s.jobs.filter((j) => !inactive.has(j.status)).map((j) => j.id));
  const out = [];
  const add = (group2, id, title, detail, date2, page, entity = null) => out.push({
    group: group2,
    id: String(id),
    title: String(title ?? "Untitled record"),
    detail,
    date: date2 ?? null,
    severity: date2 && date2 < today ? "overdue" : date2 === today ? "today" : date2 ? "upcoming" : "review",
    page,
    entity
  });
  for (const p of maintenanceSummary(s, today)) {
    if (p.status === "active" && due(p.nextDate)) add("maintenance", p.id, p.title, "Next service due", p.nextDate, "maintenance", "plans");
  }
  const stocks = s.schema === 2 ? scanStockControls(s) : null, onOrder = s.schema === 2 ? onOrderByLocation(s) : () => 0, liveMaterial = new Set(s.catalog.filter((x) => x.kind === "material" && !x.archived).map((x) => x.id));
  for (const row of inventory(s)) {
    if (!liveMaterial.has(row.catalogId)) continue;
    const held = stocks?.at(row.catalogId, row.storage).held ?? 0, free = row.quantity - held;
    if (free <= row.minimum) {
      const incoming = onOrder(row.catalogId, row.storage);
      add("stock", row.catalogId + " " + row.storage, row.name, row.storage + " \xB7 " + free + " available \xB7 " + held + " reserved \xB7 " + incoming + " on order \xB7 minimum " + row.minimum, null, "inventory");
    }
  }
  for (const w of s.serviceAssurance?.warranties ?? []) {
    if (w.start <= today && due(w.end)) add("warranty", w.id, "Warranty " + w.reference, "Recorded expiry; not a determination of coverage", w.end, "assurance");
  }
  const plans = new Map(s.plans.map((p) => [p.id, p]));
  for (const a of s.serviceAssurance?.agreements ?? []) {
    if (plans.get(a.planId)?.status === "cancelled") continue;
    const term = a.terms.at(-1);
    if (term && term.start <= today && due(term.end)) add("warranty", a.id, a.title, "Agreement term ends; review renewal", term.end, "assurance");
  }
  for (const r of s.requests) if (!inactive.has(r.status) && due(r.followUpDate)) add("pending", r.id, r.title, "Request follow-up", r.followUpDate, "requests", "requests");
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: s.settings.zone, year: "numeric", month: "2-digit", day: "2-digit" });
  for (const v of s.visits) {
    if (v.status !== "scheduled" || v.teamId || !openJobs.has(v.jobId)) continue;
    const d = local.format(new Date(v.start));
    if (due(d)) add("pending", v.id, "Unassigned visit", "Assign a professional", d, "schedule");
  }
  const priority = { overdue: 0, today: 1, review: 2, upcoming: 3 };
  out.sort((a, b) => priority[a.severity] - priority[b.severity] || (a.date ?? "").localeCompare(b.date ?? "") || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  return { rows: out, counts: Object.fromEntries(groups.map((g) => [g, out.filter((x) => x.group === g).length])) };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activatePurchasing,
  assertCurrencyChange,
  collectLocalAlerts,
  isWorkspaceCurrency,
  validateAnalyticsSettings,
  validateAssurance,
  validatePurchaseManifest,
  validateQuoteManifest,
  validateReportBuilder
});
