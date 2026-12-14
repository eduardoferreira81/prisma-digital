<p><img src="branding/prisma-digital-original.png" alt="Prisma Digital original mark" width="118"></p>

# Prisma Digital

Independent software, practical financial tools and editorial work. This is the central engineering and documentation repository. It is not a storefront and candidate files are not commercial releases.

| Product | Current identified version | Status |
|---|---|---|
| [Maker Profit Kit](products/maker-profit-kit/) | 1.0 | Published; workbooks, calculator and guide. |
| [Prisma ChangeOrder](products/changeorder/) | 1.1.1 | Release candidate; native Windows validation pending. |
| [Prisma Billable](products/billable/) | 0.3.0 | Release candidate; native Windows validation pending. |
| [Field service management application](products/fieldops/) | 0.4.1 QA | Frozen QA candidate. FieldOps is an internal codename, not an approved commercial name. |
| [The Small Contractor's Profit Handbook](products/profit-handbook/) | 0.4.1 RC | Editorial candidate; canonical PDF, EPUB and toolkits preserved. |
| The Small Service Business Playbook | Unversioned | Planned; no complete manuscript verified. |

[Full portfolio and roadmap](planning/PORTFOLIO.md) includes Prisma Core, Gaming, comics, romance lines and institutional materials.

## Preview

[![Billable profitability view, fictional data](products/billable/docs/evidence/screens/profitability.jpg)](products/billable/docs/evidence/screens/profitability.jpg)

These are product captures, not mockups or native Windows certification. Follow each product README for the environment and limitations.

## Build and validation

The desktop products use JavaScript and Electron with independently pinned build dependencies. The Handbook uses editable Markdown and a PDF/EPUB build pipeline; spreadsheet releases preserve formulas and versioned bytes.

- [Independent Windows validation on Dell G7](qa/DELL-G7.md)
- [Repository intake status](documentation/REPOSITORY-INTAKE.md)
- [Shared components](shared/)
- [Midnight Premium](branding/)
- [Rights notice](RIGHTS.md) and [quality and legal policy](documentation/QUALITY-AND-LEGAL-POLICY.md)

Keep releases, products and customer environments separate. Do not commit secrets, personal data, compiled installers, applications or distribution archives. Public repository access does not constitute an open-source license, trademark clearance or commercial release approval.
