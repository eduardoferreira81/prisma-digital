# Inventário e rastreabilidade — 14/12/2026

Fonte: planning/PORTFOLIO.md do commit cd4862141f2fd37cea56437894bfe4c7df807241. A classificação indica evidência técnica disponível, não autorização comercial.

| Iniciativa | Tipo | Estado da validação |
|---|---|---|
| Maker Profit Kit | Planilha e ferramenta financeira | Reprovado no arquivo original pela exibição de datas no Excel em português. Fórmula corrigida e testada em cópia QA |
| ChangeOrder | Aplicativo | Bloqueado para homologação integral. Instalação corrigida e fluxos nativos e web passaram. Migração entre versões pendente |
| Billable | Aplicativo | Reprovado por arquivo de teste ausente. Instalação, persistência e 10 testes web passaram |
| FieldOps | Aplicativo | Bloqueado para homologação integral. Fluxos locais e simulação de escala e offline passaram. Faltam versões anteriores e ensaios físicos de rede e DPI |
| Small Contractor's Profit Handbook | Publicação e planilhas | Reprovado para liberação integral. Três anexos declarados ausentes, falha de codificação padrão e revisão jurídica pendente |
| Small Service Business Playbook | Projeto planejado | Não testado: sem manuscrito completo |
| Prisma Core | Biblioteca compartilhada | Piloto em desenvolvimento; não integrado a todos os produtos |
| Prisma Gaming / first independent game guide | Projeto planejado | Não testado: pesquisa e planejamento |
| Dracula | Projeto planejado | Não testado: planejamento de direitos |
| Frankenstein | Projeto planejado | Não testado: planejamento de direitos |
| Sherlock Holmes | Projeto planejado | Não testado: planejamento de direitos |
| Zorro | Projeto planejado | Não testado: direitos territoriais pendentes |
| John Carter | Projeto planejado | Não testado: direitos e marca pendentes |
| Alice in Wonderland | Projeto planejado | Não testado: planejamento de direitos |
| The Invisible Man | Projeto planejado | Não testado: direitos territoriais pendentes |
| Dr. Jekyll and Mr. Hyde | Projeto planejado | Não testado: planejamento de direitos |
| The Phantom of the Opera | Projeto planejado | Não testado: planejamento de direitos |
| The Three Musketeers | Projeto planejado | Não testado: planejamento de direitos |
| Shōjo romance | Projeto planejado | Não testado: sem edição completa verificada |
| Josei romance | Projeto planejado | Não testado: sem edição completa verificada |
| Original vertical romance comic | Projeto planejado | Não testado: sem edição completa verificada |
| Midnight Premium / institutional identity | Documentação institucional | Em desenvolvimento; identidade registrada |
| Commercial and promotional operations | Documentação institucional | Pesquisa em desenvolvimento; sem campanha executada |

## Matriz de cobertura

Os identificadores apontam para as linhas de windows-validation.md e logs adjacentes. Requisitos sem evidência permanecem abertos.

| Requisito | Casos/evidências | Cobertura |
|---|---|---|
| Ambiente, versão e integridade | PREP-01 a 04, INT-01, repo-checksum-audit.json | Executado; manifesto divergente |
| Suítes e builds dos três apps | FOPS-UNIT-01, APP-UNIT-01, DESKTOP-UNIT-01, FOPS-SETUP-01, CO-PKG-01, BILL-PKG-01 | Executado; falhas documentadas |
| FieldOps instalação, uso e persistência | FOPS-INSTALL-01, FOPS-START-01, FOPS-PERSIST-01, FOPS-DEMO-ISO-02 | Executado |
| FieldOps agenda, ordens, estoque e valores | FOPS-SCHED-CONFLICT-01, FOPS-JOB-COMPLETE-01, FOPS-COST-LABOR-01, FOPS-INV-01, FOPS-BILL-01 | Executado com dados fictícios |
| FieldOps anexos, exportação e recuperação | FOPS-ATTACH-01, FOPS-EXPORT-01, FOPS-REPORT-PDF-03, FOPS-BACKUP-RESTORE-02, FOPS-CUSTOMER-ARCHIVE-02 | Executado; impressão física não executada |
| FieldOps edição de cliente e catálogo | FOPS-CUSTOMER-CRUD-02, FOPS-CATALOG-CRUD-01 | Interface de edição incompleta |
| FieldOps desempenho e privacidade | FOPS-RESOURCE-02, FOPS-SEC-NET-STATIC-01, FOPS-SCALE-01 | Amostra ociosa, inspeção estática e navegação com rede simulada. Rede física pendente |
| FieldOps upgrade, rollback e outros DPI | FOPS-SCALE-01 | Escalas simuladas executadas. Atualização e reversão entre versões e DPI do Windows não executados |
| ChangeOrder alterações, aprovação, anexos e histórico | CO-WEB-01, CO-NATIVE-01, CO-SETUP-03, changeorder-browser-retest.txt e desktop | Fluxos web, persistência e instalação corrigida executados. Migração entre versões pendente |
| Billable horas, timer, faturamento e recibos | BILL-WEB-01, BILL-NATIVE-01, BILL-SETUP-02, billable-browser-retest.txt e desktop | Fluxos web, persistência e instalação executados. Arquivo de teste ausente |
| Cálculos e planilhas | XLSX-STATIC-01, XLSX-EXCEL-HB-01, XLSX-EXCEL-MAKER-01/02, XLSX-EXCEL-PRICE-01, XLSX-PRINT-01, XLSX-MAKER-LOCALE-01/02 | Cenários e exportação PDF executados. Falha de data corrigida em cópia QA. Extremos não exaustivos |
| Handbook formatos e conteúdo | PUB-STATIC-01, HANDBOOK-UNIT-01, publication-static-check.json | Estrutura e testes verificados; revisão visual e jurídica limitadas |
| Segurança | SEC-DEPS-01, SEC-OS-01, FOPS-SEC-NET-STATIC-01 | Parcial; vulnerabilidades de desenvolvimento e SO fora do suporte regular |
| Projetos planejados | planning/PORTFOLIO.md | Inventário apenas; não são produtos implementados |

