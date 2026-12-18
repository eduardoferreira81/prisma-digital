# SRC-01 — reteste Windows, 15/12/2026

Correção de origem `c21e1ff` aplicada sobre `54dfc61` como `ee6bdae`.
Reteste em clone novo do commit `ee6bdae`, com `core.autocrlf=true` antes
do primeiro checkout. Windows 10 Home 22H2, build 19045, x64, Node 24.22.0.

- O bundle de validadores e o backup 0.1.0 ficaram com `text: unset`.
  Um arquivo de teste comum permaneceu CRLF no checkout.
- A regressão comparou os bytes protegidos com os blobs do Git.
- Suítes completas de FieldOps e Billable e regressão de checkout deram
  226 aprovados, zero falhas e um ignorado. O teste ignorado de IndexedDB
  em Chromium permanece sem aprovação.
- O verificador de integridade e os backups não foram alterados pelo reteste.

Evidências locais em QA/Reports/src01-win-ee6bdae. SHA-256 do log
`full-suites.txt`:
`0b4e707c76ccb43b30803e7b0443994c38d7e08e7993c5aebc389e9f7f52ae46`.
Os logs `eol.txt` e `node-version.txt` registram os atributos e a versão.
