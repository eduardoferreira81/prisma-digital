# Prisma Digital

Central repository for Prisma Digital products, shared components, documentation and quality assurance.

> Public repository. Never commit credentials, API keys, customer information, private commercial records, or unlicensed third-party material.

## Product portfolio

| Product | Current candidate identified | Source intake |
|---|---:|---|
| Prisma FieldOps | 0.4.1 QA | Pending repository import |
| Prisma ChangeOrder | 1.1.1 | Pending repository import |
| Prisma Billable | 0.3.0 | Pending repository import |
| The Small Contractor's Profit Handbook | 0.4.1 RC | Pending source and release-artifact review |

Versions above identify available private audit candidates, not commercial release approvals.

## Repository layout

- `products/fieldops/` — FieldOps application and product documentation.
- `products/changeorder/` — ChangeOrder application and product documentation.
- `products/billable/` — Billable application and product documentation.
- `products/profit-handbook/` — handbook source, workbook and publication assets.
- `shared/` — reusable components and utilities.
- `qa/` — test plans, evidence and validation reports.
- `documentation/` — architecture, security, legal and governance documents.

Each product must remain independently buildable and testable. Preserve its own versioning, dependencies, build instructions, tests and third-party notices.

## Release and legal gate

No product is considered approved for commercial release merely because it builds or installs. Release candidates require documented functional, security, privacy, mathematical, originality, licensing, accessibility and legal review as applicable.

Prisma Digital products are educational and analytical. They must explain assumptions, alternatives, limitations and possible consequences without prescribing individualized business decisions or promising outcomes.

See [repository intake status](documentation/REPOSITORY-INTAKE.md) and [quality and legal policy](documentation/QUALITY-AND-LEGAL-POLICY.md).

## Development

Use descriptive commits. Avoid committing generated installers, large build outputs, local databases, secrets, customer data or temporary files unless a specific release-artifact decision authorizes them.
## Portfolio and verification

- [Full portfolio and roadmap](planning/PORTFOLIO.md)
- [Windows validation on Dell G7](qa/DELL-G7.md)
- [Maker Profit Kit 1.0](products/maker-profit-kit/)
- [Midnight Premium](branding/) · [Rights notice](RIGHTS.md)
