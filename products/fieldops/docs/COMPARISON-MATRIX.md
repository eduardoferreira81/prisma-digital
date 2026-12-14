# FieldOps — comparative evaluation matrix

This matrix compares tasks, not entire businesses or platforms. The reference setup is a single operator managing a local service company. See [benchmark](BENCHMARK.md) for source links, plans and limits. Vendor columns use **D** (official workflow documentation), **O** (published plan/feature), **V** (public vendor tour/screenshot), and **NV** (not independently verifiable); D/O/V never mean hands-on. No competitor accounts were opened or tasks timed. The last column rates FieldOps for the stated task: **S** = superior with evidence, **E** = equivalent within the narrow stated scope, **I** = inferior against pertinent evidence, **A** = feature absent in FieldOps, **NV** = insufficient evidence to classify. FieldOps domain evidence below is limited to the independently repeated work/schedule/finance Node suites (33 passed, 0 failed), not visual comparison, desk workflows or native Windows acceptance.

| Common task | Jobber | Housecall Pro | ServiceM8 | FieldOps classification / scope |
|---|---|---|---|---|
| Find a customer and correct service location | D: client/property context | D: customer intake | D/V: clients and job cards | E in the narrow domain scope: distinct customer/location/contact records, duplicate checks and history preservation pass; search and UI speed NV. |
| Convert incoming request to estimate/served work | D: both paths | D: estimate/job creation | D: quote/job-card workflow; separate inbox equivalence NV | E in the narrow domain scope: direct request-to-job and request-to-estimate-to-job paths preserve lineage and reject duplicate conversions; UI speed NV. |
| Assign, schedule and reschedule a technician | D: schedule/visits | D: scheduling/undo | D: dispatch/job card | E in the narrow domain scope: add, move, assign, unassign and protect conflicts/buffers/time off; calendar gestures and task speed NV. |
| Multiple visits under one scope | D: visit separate from job | D: appointments/segments differentiated | D/V: booking from job card; accounting behavior NV | E in the narrow domain scope: one work order can own multiple visits without multiplying its revenue record; suite exercises time/rate snapshots, not every screen. |
| Recurring maintenance and exceptions | D: recurring jobs | D: recurring jobs/service plans | D/O: recurring work by plan | E in the narrow domain scope: generate, pause, skip, override and deduplicate maintenance occurrences; no automated messaging or route planning. |
| Customer asset history | NV for same scope | D/O: service plans, not proof of matching asset model | D: asset forms | NV — verify asset-specific access and exports |
| Document on-site checklist and photos | D: mobile checklists and attachment workflow | O: field documentation | D: asset forms/fields | NV — check historical versions and attachment integrity separately |
| Consume and return stock, review movements | NV for same movement/valuation scope | NV for same scope | NV for same scope | NV against three primary vendors: equivalent movement/valuation not reviewed. FieldOps domain: 100−12+2=90, historical cost snapshots, rejection of negative stock and mismatched returns tested. See FieldPulse for a documented alternate inventory benchmark. |
| Review estimated/actual profitability | D: job costing | D: setup and cost reports | O: back-costing on Premium+ | E for separate estimated/actual costs and earned result in the tested domain; profitability UI, effort and breadth NV. |
| Document partial billing/payment correction | D: invoicing/payments; complete equivalent reversal NV | D: invoicing/payments; full reversal semantics NV | O: partial/progress invoices from Starter | E for counting partial bills and receipts against amounts owed only; FieldOps additionally tests credits/receipt reversal in its own ledger; no claim of processor or audit-trail equivalence. |
| Export schedules, profitability and receivables | D: report families/receivables | D: reports and metric definitions | D/V: report availability; exact equivalence NV | NV — validate actual CSV/PDF, page breaks, privacy and filters |
| Operate disconnected without an account or sync dependency | D: selected mobile tasks, later sync | O: offline viewing | D: mobile offline/sync | NV — architecture difference is material but Windows end-to-end and restore remain separate checks |
| Portable local restore with attachments and integrity verification | NV for equivalent offline user-owned restore | NV | NV | NV — test interrupted/corrupt/large restore; do not assume vendor cannot export |
| Multi-device synchronization, online payment, live GPS | D/O: documented in relevant plans; not directly timed | D/O: related tools in relevant plans | D/O: mobile/cloud and payments; exact GPS scope varies | A — deliberate local-only boundary, not substitution for a connected field crew |
| Usability, privacy and reliability | Vendor workflow documented; equivalent testing pending | Same | Same | NV — no claim of visual/operational superiority with different test methods |

## Scope with respect to secondary references

| Competitor | Primary comparative task | Classification gate |
|---|---|---|
| ServiceTitan | Use a pricebook and send jobs to dispatch | E for the existence of catalog price snapshots only; cloud team automation outside scope. |
| Workiz | Take a request into agenda | NV; FieldOps phone-system integration is A. |
| FieldPulse | Account for parts and labor on a job | E for tracking parts/actual labor in a narrow domain; full end-to-end workflow/reportability NV. |
| Kickserv | Quote with reusable entries | E for reusing catalog entries with immutable estimate snapshots only; customer-facing document validation NV. |
| Zoho FSM | Schedule a multi-day service | E for multiple visits under one job at domain level; calendar interaction NV. |
| Service Fusion | Assign and review day workload | E for manual assignment and conflict enforcement; full dispatch workload interaction NV. |
| GorillaDesk | Find recurring customer services | E for recurring service exceptions and duplicate prevention; customer-specific visualization NV. |
| Markate | Schedule and quote for a solo operator | NV; online lead capture is A. |
| FieldEdge | Dispatch against service contracts | NV; integration and contract equivalence not implied. |
| ServiceTrade | Inspect an installed asset and report findings | NV until equivalent versioned checklist and output. |
| Zuper | Find installed asset and history | NV until implemented workflow is verified. |
| Connecteam | Assign employees and review availability | NV; chat and simultaneous field accounts are A. |

A difference in architecture, price or deployment model is not a comparative usability test. Run the paired task protocol in the benchmark before claiming S on quality, speed, privacy or reliability.
