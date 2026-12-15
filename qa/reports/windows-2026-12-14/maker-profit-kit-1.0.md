# Maker Profit Kit 1.0

Data: 14/12/2026. Commit de referência: `cd4862141f2fd37cea56437894bfe4c7df807241`.

Classificação: **APROVADO COM RESSALVAS nos testes executados**.

Cenários Demo/Clean e comparador verificados em Excel e Calc. Impressão, extremos e cobertura integral de fórmulas pendentes.

Evidências: windows-validation.md, seções Excel e LibreOffice. Consulte [a matriz completa](windows-validation.md) para procedimentos, limitações e suplementos históricos.

## Casos registrados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| XLSX-MAKER-UI-* | Abrir no Excel as cópias Demo/Clean Maker e validar cenários com valores esperados | Cálculos demonstráveis na GUI do Excel | Auditoria estática passou; cenários interativos e screenshot não executados nesta sessão | Sem evidência ainda | Bloqueado | Não avaliada |
| XLSX-MAKER-UI-01 | Abrir cópia Demo e selecionar Dashboard | Lucro Market 80, Online 110, total 190 | Valores exibidos, zero flags de dados | cópia `Prisma-Maker-Profit-Kit-Demo.xlsx` na pasta QA; inspeção visual | Aprovado no Calc | Informativo |
| XLSX-PRICE-UI-01 | Abrir cópia do comparador de preço/break-even | Contribuição 11, break-even Market 8 unidades, resultados 80/110 | Calc exibiu esses valores e status Ready em ambos | cópia `Prisma-Pricing-and-Break-Even.xlsx` na pasta QA; inspeção visual | Aprovado no Calc | Informativo |
| XLSX-EXCEL-MAKER-01 | Abrir cópia Maker Demo e avançar ao Dashboard | Market 80, Online 110, total 190; nenhuma inconsistência | Valores exibidos; quatro contadores de dados em zero | Aprovado | Informativo |
| XLSX-EXCEL-MAKER-02 | Abrir Maker limpo e avançar ao Dashboard | Sem vendas nem resultados calculados; sem flags | Resultados em branco/traço, margem n.a. e quatro contadores em zero | Aprovado | Informativo |
| XLSX-EXCEL-PRICE-01 | Abrir comparador e navegar até resultados | Contribuição 11 por unidade, equilíbrio 8/0, resultado 80/110 | Excel exibiu esses valores e status Ready nos dois canais | Aprovado | Informativo |

