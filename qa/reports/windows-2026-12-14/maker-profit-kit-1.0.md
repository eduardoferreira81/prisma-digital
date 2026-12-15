# Maker Profit Kit 1.0

Data: 14/12/2026. Commit de referência: `cd4862141f2fd37cea56437894bfe4c7df807241`.

Classificação: **REPROVADO no arquivo original**.

Demo/Clean e comparador verificados em Excel e Calc. O painel original exibiu yyyy nas datas em Excel em português. A fórmula corrigida passou em cópias QA. Reconstrução pelo gerador bloqueada pela dependência ausente.

Evidências: evidence/excel-print/ e windows-validation.md. Consulte [a matriz completa](windows-validation.md) para procedimentos, limitações e suplementos históricos.

## Casos registrados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| XLSX-MAKER-UI-* | Abrir no Excel as cópias Demo/Clean Maker e validar cenários com valores esperados | Cálculos demonstráveis na GUI do Excel | Auditoria estática passou; cenários interativos e screenshot não executados nesta sessão | Sem evidência ainda | Bloqueado | Não avaliada |
| XLSX-MAKER-UI-01 | Abrir cópia Demo e selecionar Dashboard | Lucro Market 80, Online 110, total 190 | Valores exibidos, zero flags de dados | cópia `Prisma-Maker-Profit-Kit-Demo.xlsx` na pasta QA; inspeção visual | Aprovado no Calc | Informativo |
| XLSX-PRICE-UI-01 | Abrir cópia do comparador de preço/break-even | Contribuição 11, break-even Market 8 unidades, resultados 80/110 | Calc exibiu esses valores e status Ready em ambos | cópia `Prisma-Pricing-and-Break-Even.xlsx` na pasta QA; inspeção visual | Aprovado no Calc | Informativo |
| XLSX-EXCEL-MAKER-01 | Abrir cópia Maker Demo e avançar ao Dashboard | Market 80, Online 110, total 190; nenhuma inconsistência | Valores exibidos; quatro contadores de dados em zero | Aprovado | Informativo |
| XLSX-EXCEL-MAKER-02 | Abrir Maker limpo e avançar ao Dashboard | Sem vendas nem resultados calculados; sem flags | Resultados em branco/traço, margem n.a. e quatro contadores em zero | Aprovado | Informativo |
| XLSX-EXCEL-PRICE-01 | Abrir comparador e navegar até resultados | Contribuição 11 por unidade, equilíbrio 8/0, resultado 80/110 | Excel exibiu esses valores e status Ready nos dois canais | Aprovado | Informativo |
| XLSX-MAKER-LOCALE-01 | Abrir Maker Demo no Excel em português e verificar Dashboard C7 | Datas ISO 2026-12-05 a 2026-12-06 | `yyyy-12-05 to yyyy-12-06`. A fórmula original usa `TEXT` com `yyyy-mm-dd` | evidence/excel-print/maker-dashboard.png | Reprovado no arquivo original | Média |
| XLSX-MAKER-LOCALE-02 | Substituir somente C7 em cópia QA pela fórmula da fonte corrigida, testar datas com zeros, vazias e reabrir o arquivo salvo | Datas ISO completas e totais inalterados | Datas 2026 e 2025 e campos vazios passaram. Demo manteve 80, 110 e 190. Clean manteve 0, 0 e 0. Comparação de células nos dois arquivos encontrou apenas C7 alterada | evidence/excel-print/maker-dashboard-corrected.png; candidatos em `C:\PrismaDigital\QA\Work\Maker-ISO-date-QA` | Aprovado na cópia QA | Informativo |
| XLSX-MAKER-BUILD-01 | Executar teste da fórmula e verificar dependência do gerador | Teste passa e gerador disponível | Teste Node passou. `@oai/artifact-tool` ausente e não disponível no registro npm público. O gerador completo não pôde ser recompilado nesta máquina | date-formula.test.mjs, build-maker-profit-kit.mjs | Bloqueado para build completo | Média |

