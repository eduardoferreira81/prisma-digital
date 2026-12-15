# Relatório de preparação e validação Windows — Prisma Digital

**Consolidação:** 14/12/2026 às 22:33 (America/Sao_Paulo)
**Ambiente:** Dell G7 7588; Windows 10 Home Single Language 22H2, build 19045, x64.  
**Fonte auditada:** `eduardoferreira81/prisma-digital`, commit `cd4862141f2fd37cea56437894bfe4c7df807241`.  
**Escopo:** preparação, integridade, testes automatizados, compilação, instalação, interface, planilhas, documentos e análise de segurança. A matriz distingue testes executados, bloqueados e ainda não executados. A homologação integral permanece aberta nas condições descritas no resumo.

## Resumo do ambiente

| Item | Observação |
|---|---|
| Hardware | Dell G7 7588, Intel Core i7-8750H (6C/12T), 34,14 GB RAM, NVIDIA GTX 1060 + Intel UHD |
| Armazenamento | Aproximadamente 44,35 GB livres em C: no início da validação |
| Ferramentas | PowerShell 7.6.9 e Windows PowerShell, Python 3.13.1, Node 24.22.0/npm 11.19.1, Excel 2016 16.0.13628.20274, LibreOffice 24.8.3.1, Java 25.0.1, Git 2.46.2, 7-Zip 26.02 |
| Isolamento | Cópia de trabalho em `C:\PrismaDigital\QA\Work\prisma-digital-lf`, ramo `qa/windows-installer-path-fix`; evidência e relatórios em `C:\PrismaDigital\QA`. Nenhum pacote original foi modificado. |
| Segurança do host | Proteções globais não foram alteradas. `Get-MpComputerStatus` indisponível; estado do Defender não verificado por essa interface. |
| Suporte do SO | Windows 10 Home encerrou suporte regular em 14/10/2025; o Dell está em SO fora do suporte geral. Isso eleva o risco do ambiente para uma validação de segurança. |

## Versões e procedência

O repositório público não lista releases publicados na página [GitHub Releases](https://github.com/eduardoferreira81/prisma-digital/releases). A cópia recebida corresponde ao commit indicado acima; sem releases/tags e ativos oficiais não há base pública para confirmar que cada versão é a mais recente. Os números abaixo são os identificados no repositório, não uma afirmação de latest global:

- Prisma FieldOps 0.4.1 QA.
- Prisma ChangeOrder 1.1.1.
- Prisma Billable 0.3.0.
- The Small Contractor's Profit Handbook 0.4.1 (release candidate).
- Maker Profit Kit 1.0 e planilha auxiliar de preço/break-even.

SHA-256 de Electron 45.7.0 x64 conferido contra o manifesto oficial e o pin do build: `911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82`. Instaladores locais foram gerados a partir da cópia em QA e permanecem sem assinatura Authenticode. FieldOps foi instalado pela interface. ChangeOrder e Billable foram instalados por linha de comando e executados no Windows. Os resultados posteriores registram também a correção e o novo teste do ChangeOrder.

Auditoria de manifestos do repositório: 182 arquivos correspondem no caminho declarado; seis ativos correspondem ao hash, mas estão sob `Releases/0.4.1` em vez de no caminho listado; quatro entradas não foram encontradas (PDF de amostra privada, ZIP de auditoria, ZIP de adendo jurídico e documento de estoque); uma entrada README do FieldOps diverge do hash esperado. Total: 193 linhas/entradas consideradas. Detalhes em `C:\PrismaDigital\QA\Packages\sha256-manifest-audit.json`.

## Casos e resultados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| PREP-01 | Identificação de Windows e hardware por interfaces locais | Ambiente conhecido e documentado | Windows 10 22H2 build 19045 x64; Dell G7 7588 e recursos listados acima | este relatório; inventário local | Aprovado | Informativo |
| PREP-02 | Verificação de ferramentas de QA | PowerShell/Python/Excel e ferramentas de automação presentes | Ferramentas listadas presentes; Excel confirmado antes em uso visual. Estado do Defender não verificável via `Get-MpComputerStatus` | logs de preparação em `C:\PrismaDigital\QA\Reports` | Aprovado, com limitação Defender | Baixa |
| PREP-03 | Verificação de versão e release mais recente | Identificar release mais recente oficial | Nenhuma release publicada visível; só é possível identificar versões do commit-fonte | página GitHub Releases; inventário Git | Bloqueado | Média |
| PREP-04 | Verificação das chaves de desinstalação, diretórios de instalação e atalhos exatos dos três produtos | Confirmar instalação limpa sem sobrescrever versão existente | Nenhuma chave, pasta de destino ou atalho dos três produtos estava presente para a conta de teste observada | consulta limitada a três chaves e caminhos de produto | Aprovado como pré-requisito | Informativo |
| INT-01 | Checagem de manifesto SHA-256 | Todos os ativos listados presentes e correspondentes | 182 correspondências no caminho; seis correspondências realocadas; quatro ausentes; um README divergente | `C:\PrismaDigital\QA\Packages\sha256-manifest-audit.json` | Reprovado | Média |
| FOPS-UNIT-01 | `node --test tests/*.test.mjs` na cópia LF limpa | Suíte sem falhas | 156/156 passaram | `C:\PrismaDigital\QA\Reports\fieldops-unit-node24.txt` | Aprovado | Informativo |
| FOPS-SETUP-01 | Compilação Windows do script de instalação original | Gerar instalador offline | NSIS não resolvia caminhos relativos de marker/payload/ícone. Corrigido em ramo QA isolado e testes de regressão adicionados; o pacote corrigido compilou | logs `fieldops-build-win-regression.txt`; testes `desktop/test/installer-paths.test.cjs` | Reprovado no original; corrigido em QA | Alta |
| FOPS-PKG-01 | Inspeção estática do instalador corrigido: integridade 7-Zip, extração, conteúdo, arquitetura e Electron fuses | Pacote íntegro, x64 e igual ao stage | Passou: 62 arquivos/325.131.201 bytes idênticos; Electron x64 e fuses com restrições verificadas. Instalador sem certificado Authenticode | `fieldops-package-static.txt`; SHA-256 `154d7c4b208240c0c36858dbfddb7274743854f6e1d0ca4cdc6fdee3cf1202fd` | Aprovado estático | Média (assinatura ausente) |
| APP-UNIT-01 | Suítes de ChangeOrder e Billable | Sem falhas | ChangeOrder: 37 passaram, 1 ignorado. Billable: 66 passaram, 1 ignorado e 1 falhou: fixture `from-billable-020.pbak` ausente | `changeorder-unit-node24.txt`; `billable-unit-node24.txt` | ChangeOrder aprovado; Billable reprovado | Média |
| DESKTOP-UNIT-01 | Testes desktop automatizados por produto | Sem falhas de regressão nos scripts de empacotamento | FieldOps 12/12, ChangeOrder 4/4, Billable 4/4 passaram, incluindo testes recém-adicionados para caminhos NSIS | `*-desktop-node24.txt` e `*-regression-node24.txt` | Aprovado | Informativo |
| CO-PKG-01 | Integridade e extração estática do ChangeOrder 1.1.1 | Conteúdo extraído idêntico ao stage | 38 arquivos e 324.834.916 bytes correspondem exatamente; x64; sem certificado | `changeorder-build-win-regression.txt`, `changeorder-extract.txt`; SHA-256 `4f99af807500a35b6f979604719bacd5758d1478a24623abd66cb804598f957a` | Aprovado estático | Média (assinatura ausente) |
| BILL-PKG-01 | Integridade/extração estática do Billable 0.3.0 | Conteúdo extraído idêntico ao stage | 40 arquivos e 324.771.418 bytes correspondem exatamente; x64; sem certificado | `billable-package-static.txt`; SHA-256 `5bce7b3da36f903abe69c412c610cfc97d7f7b049c5a39d2ff2c03115716e225` | Aprovado estático | Média (assinatura ausente) |
| HANDBOOK-UNIT-01 | Unittest Python 3.13, UTF-8 ativado no processo QA | Casos do pacote sem falhas | 57/57 passaram com `PYTHONUTF8=1`; execução padrão anterior falhou por decodificação CP1252 em fontes UTF-8 | `handbook-tests-python313-utf8.txt`; `handbook-tests-python313.txt` | Aprovado com configuração; reprodutibilidade padrão reprovada | Baixa |
| XLSX-STATIC-01 | Auditoria OOXML de 5 arquivos Excel | Fórmulas sem erros, macros ou links externos suspeitos | 322 fórmulas em cada workbook Handbook; 3.436 em cada Maker demo/clean; 14 na auxiliar. Sem erros em fórmulas, macros, links externos ou folhas ocultas | `workbook-static-audit.json` | Aprovado estático | Informativo |
| SEC-DEPS-01 | `npm audit` em dependências instaladas e runtime production-only | Sem advisories de dependências | Cada lockfile reportou 12 vulnerabilidades em dependências de build/desenvolvimento (11 moderadas, 1 alta, 0 críticas); `npm audit --omit=dev` reportou 0 vulnerabilidades em produção nos três apps | `*-npm-audit.json`; `*-npm-audit-production.json` em `C:\PrismaDigital\QA\Reports` | Reprovado no grafo completo; aprovado em produção | Média (alta no grafo de build) |
| XLSX-EXCEL-01 | Abrir cópia Demo Handbook no Excel 2016 | Renderizar cálculos de exemplo | A captura mostra overhead mensal US$ 6.000, 200 h produtivas, US$ 30/h, margem 40%, break-even US$ 15.000 | [`evidence/handbook-demo-excel.png`](evidence/handbook-demo-excel.png); metadados na mesma pasta | Aprovado parcial | Informativo |
| PUB-STATIC-01 | Inspecionar PDF e estrutura EPUB Handbook 0.4.1 | PDF legível sem corrupção; EPUB ZIP íntegro com OPF e navegação | PDF abre estruturalmente: 149 páginas, 209 links, sem criptografia; EPUB íntegro, 95 membros, OPF, nav.xhtml e toc.ncx. Primeira página é capa ilustrada sem texto extraível (visível no render). Leitura profissional em leitor ainda não verificada | `publication-static-check.json`; `handbook-p1-preview.png` | Aprovado estrutural; bloqueado visual em leitor | Baixa |
| SEC-OS-01 | Avaliar suporte geral do SO | SO em suporte | Windows 10 Home fora de suporte geral desde 14/10/2025 | [ciclo de vida Microsoft](https://learn.microsoft.com/en-us/lifecycle/products/windows-10-home-and-pro) | Reprovado como requisito de segurança do ambiente | Alta |
| GUI-FOPS-* | Instalação/uso visual do FieldOps | Evidência de execução necessária | Testes discriminados na seção “Sessão visual FieldOps”; o restante segue não executado ou bloqueado | imagem Demo e backup local | Parcial | Alta/Não avaliada |
| GUI-CO-* / GUI-BILL-* | Instalação e execução dos instaladores auxiliares no Dell | Evidência visual dos fluxos | Não executados; mesma barreira de execução local e tela ocupada | Sem evidência ainda | Bloqueado | Não avaliada |
| XLSX-MAKER-UI-* | Abrir no Excel as cópias Demo/Clean Maker e validar cenários com valores esperados | Cálculos demonstráveis na GUI do Excel | Auditoria estática passou; cenários interativos e screenshot não executados nesta sessão | Sem evidência ainda | Bloqueado | Não avaliada |

## Sessão visual FieldOps 0.4.1 QA (14/12/2026)

Aplicativo instalado pelo instalador NSIS construído localmente em QA (sem assinatura), inicialmente no destino padrão do usuário. Uma primeira tentativa terminou sem instalar; repetição completou e criou o atalho, então o teste considera somente a segunda tentativa como instalação válida. Não foram aceitos prompts para reduzir proteções do Windows.

| ID | Procedimento executado | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| FOPS-INSTALL-01 | Instalação limpa da compilação QA, após confirmar ausência prévia das chaves/pastas/atalhos do produto | Instalar e iniciar sem modificar outros produtos | Primeira tentativa encerrou sem instalação; segunda instalou no destino padrão e abriu o app. Instalador e executável sem Authenticode | log de build e inspeção local; imagem de tela abaixo | Aprovado com observação; tentativa 1 inconclusiva | Média |
| FOPS-START-01 | Abrir e maximizar o app; inspecionar título e página Overview | Inicialização sem erro e navegação visível | Abriu como “Prisma FieldOps 0.4.1 QA”; workspace local | captura Demo Overview | Aprovado parcial | Baixa |
| FOPS-LIVE-01 | Inspecionar estado inicial em Live | Dados de teste isolados, sem semear clientes reais | Overview mostrou 0 agendamentos, solicitações, saldo e ordens; cliente fictício foi criado posteriormente com email `example.invalid` | árvore de acessibilidade da janela; report local | Aprovado parcial | Informativo |
| FOPS-DEMO-01 | Entrar em Open demo e observar aviso e indicadores | Dados de demonstração identificados e separados do Live | Aviso literal “Fictional demonstration. Changes cannot enter your live workspace.”; demo exibiu contagens de agenda e valores financeiros | [`FO-DEMO-OVERVIEW.png`](evidence/FO-DEMO-OVERVIEW.png) | Aprovado | Informativo |
| FOPS-CRUD-01 | Criar cliente sintético QA Fictitious Builder no Live | Persistir registro fictício sem dados pessoais reais | Interface confirmou “Saved locally.” e listou customer ativo; edição/exclusão não testadas | árvores de acessibilidade e screenshot atual de Demo; nenhuma imagem individual do formulário | Aprovado criação; edição/exclusão não executadas | Baixa |
| FOPS-BACKUP-01 | Exportar backup portátil do workspace fictício | Criar arquivo local e confirmar êxito | Interface confirmou “Portable backup saved.”; arquivo 945 bytes SHA-256 `794D5CA1B07ADE7206C4D14DEC53FF5CC135B0C2EF3E8AC6F1133FED49ED72F1`; fluxo salvou em `C:\PrismaDigital\QA\Reports\Prisma-FieldOps-live-2026-12-14.pfbak`. header de formato marca exportação sem senha (`encrypted=false`), apenas com dados sintéticos. Interface informa que a base ativa também não é criptografada | arquivo na pasta local Reports e estado acessível pós-save | Aprovado exportação; segurança/reimportação pendentes | Média |
| FOPS-RESOURCE-01 | Amostrar processos FieldOps após navegação | Registrar consumo sem threshold fornecido | 5 processos observados, incluindo setup residual; quatro processos do app somaram ~1.26 GB de working set, amostra momentânea; CPU acumulada variou por processo, sem baseline/intervalo de duração | amostra Get-Process em `C:\PrismaDigital\QA\Reports` | Medido, sem veredito de desempenho | Informativo |
| FOPS-UI-02 | Medir escala/contraste em resolução nativa observada | Legibilidade sem clipping | Interface em 1427x818, nav lateral rolável; escala do Windows não foi alterada. Fluxos em janelas menores e outros DPI não testados | screenshot | Parcial | Baixa |
| FOPS-REMAINING-* | Demo/Live mutation isolation; edit/delete; restore; upgrade/rollback; offline; other DPI; long stability; network privacy | Execute each with evidence in isolated QA | Still unexecuted. Agenda/conflict, attachments, work-order completion and financial flow were completed later; see final supplements. Offline was not tested to avoid disconnecting other active work | No evidence for remaining cases | Não executado | Não avaliada |

O app foi mantido aberto ao fim desta etapa, no desktop isolado de QA e na página Settings & backup. Não foi apagado o cliente de teste nem o backup: a exclusão da base local alteraria dados, e a restauração ainda não foi validada. Ambos devem ser considerados artefatos exclusivamente de QA.

## Defeitos e riscos encontrados

1. **Alta — build Windows do FieldOps original falha no instalador NSIS:** caminhos para marker e payload eram relativos ao arquivo `.nsi`, não à raiz do produto. Corrigido somente na cópia/ramo `qa/windows-installer-path-fix`; nenhuma alteração em `main`.
2. **Média — fixture ausente no Billable:** teste protegido referencia `products/billable/tests/fixtures/from-billable-020.pbak`, que não está presente. Não inventado nem substituído.
3. **Média — ativos do Handbook ausentes do commit de origem:** três anexos esperados no manifesto de release não estão no repositório; quatro planilhas/PDFs listados em caminhos raiz aparecem sob `Releases/0.4.1` com hashes compatíveis.
4. **Média — manifest do FieldOps:** hash declarado para `README.md` diverge. Documento de capacidade/estoque declarado não foi localizado.
5. **Média — instaladores sem assinatura Authenticode:** compilados da cópia oficial do código; essa evidência não substitui assinatura e reputação de distribuição.
6. **Alta — SO fora do suporte regular:** Windows 10 Home 22H2 no equipamento. Nenhuma proteção foi desativada.
7. **Baixa — ambiente default dos testes Python:** é necessário habilitar UTF-8 no processo para a suíte ler fontes UTF-8 no Windows; padrão CP1252 produziu erros antes da execução completa.
8. **Bloqueio de teste:** sessões de trabalho corporativas estavam abertas na tela capturada. Nenhuma ação foi feita sobre Teams, navegador, remote desktop ou arquivos pessoais.

## Próximos passos pendentes

- Prosseguir com testes restantes da GUI do FieldOps em sessão visual contínua, incluindo edição/exclusão e verificação de restore em cópia de dados. O conflito de agenda foi executado no complemento abaixo.
- Criar perfil/diretório separado de dados do FieldOps, se suportado, antes de testes de importação/restauração que sobrescrevam estado.
- Inspecionar CLI/logs de desempenho e registrar encerramento/reabertura do app; executar suites visuais restantes sem tocar nas sessões do desktop principal.
- Instalar visualmente ChangeOrder/Billable e abrir Maker no Excel em sessão contínua. Nenhum teste ainda sem evidência deve ser interpretado como aprovado.



| FOPS-REQUEST-NEG-01 | Tentar salvar solicitação sem selecionar cliente | Bloquear dados incompletos e preservar estado | Interface exibiu “Please select an item in the list.”; nenhum registro criado | `fieldops-gui-observations.txt` (transcrição da árvore UI) | Aprovado validação | Baixa |
| FOPS-SCHED-NEG-01 | Abrir calendário e tentar salvar visita sem ordem/profissional | Exigir ordem e rejeitar conflitos de horário | Calendário semanal visível; formulário informa “Overlaps are rejected.”; Save vazio exibiu “Please select an item in the list.”. Não foi criado conflito real | `fieldops-gui-observations.txt` (transcrição da árvore UI) | Aprovado validação básica; conflito não executado | Média |
| FOPS-INV-01 | Criar material fictício, conferir custo/preço/limite e lançar recebimento de 5 unidades a custo unitário US$ 10 | Atualizar estoque e valuation de modo consistente | Criado QA Synthetic Fastener: cost US$ 10, price US$ 18,50, threshold 2; antes da entrada 0/US$ 0/Low Stock. Após receipt 5: 5/US$ 50/In Stock; movement Receipt quantity 5 | `fieldops-gui-observations.txt` (transcrição da árvore UI) | Aprovado parcial | Baixa |
| FOPS-EXPORT-01 | Exportar Daily Dispatch Schedule como CSV | Gerar CSV local com cabeçalho/escopo da tela sem dados indevidos | `FieldOps-Report.csv` (82 bytes), cabeçalho de 7 colunas e nenhuma linha de dados, conforme preview 0 rows | arquivo local + `fieldops-gui-observations.txt` | Aprovado, conjunto vazio | Baixa |
| FOPS-PDF-01 | Gerar PDF/print para o mesmo relatório | Criar PDF local sem imprimir em papel | UI confirmou “PDF saved locally.”; arquivo PDF 1.4 de 111.586 bytes em QA Reports | `FieldOps-Daily-Dispatch-Schedule.pdf`; `fieldops-gui-observations.txt` | Aprovado geração local; impressão física não executada | Baixa |`r`n| FOPS-PERSIST-01 | Fechar com Alt+F4, relançar instalado e verificar customer + stock | Registros fictícios permanecem íntegros | Campo voltou ao Overview Live zerado; Customers manteve QA Fictitious Builder Active e Inventory manteve QA Synthetic Fastener qty 5/US$ 50/In Stock e Receipt 5 | `fieldops-gui-observations.txt` (transcrição da árvore UI pós-reinício) | Aprovado para reinício do app | Baixa |
## Complemento da sessão visual contínua FieldOps (14/12/2026)

Este complemento substitui a observação anterior de que o conflito de agenda ainda não havia sido executado. A sessão ocorreu em desktop virtual separado, sem operar a área de trabalho principal. Os resultados vieram da árvore de acessibilidade e da captura visual transitória do CUA. As capturas desta rodada não foram gravadas como arquivos; as transcrições do log abaixo são a evidência persistida. FO-DEMO-OVERVIEW.png continua sendo a única captura do app gravada em arquivo.

| ID | Procedimento executado | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| FOPS-TEAM-01 | Criar profissional fictício e salvar horário padrão de trabalho | Registro de planejamento persiste e fica disponível para atribuição | QA Technician 1 aparece com skill diagnostic, custo interno US$ 20/h e 0 afastamentos; salvar Working hours fechou o formulário e retornou à lista com “Saved locally.” | fieldops-gui-observations.txt, árvore UI/estado final Team | Aprovado para gravação local; limites de horário não medidos | Baixa |
| FOPS-SCHED-01 | Atribuir visita de QA Synthetic Service Call à QA Technician 1 em 14/12/2026 09:00, duração 60 min, fuso America/New_York | Salvar visita válida e atualizar contagem | UI confirmou “Saved locally.”; ordem mudou Draft → Assigned e Visits 0 → 1. Detalhe listou visita às 9:00 AM associada à profissional fictícia | fieldops-gui-observations.txt, árvore UI e captura transitória | Aprovado | Baixa |
| FOPS-SCHED-CONFLICT-01 | Repetir profissional e horário da visita e tentar salvar | Rejeitar sobreposição sem criar segunda visita | UI exibiu “Appointment or travel buffer conflicts with another visit.”; formulário permaneceu aberto. Depois do cancelamento, ordem continuou com 1 visita | fieldops-gui-observations.txt, árvore UI e captura transitória | Aprovado | Baixa |
| FOPS-JOB-ECON-02 | Conferir detalhe e lifecycle após atribuição | Mostrar status, visita e valores coerentes | Status assigned; receita prevista US$ 200; custo estimado US$ 50; resultado estimado US$ 150; custo direto real US$ 45; receita reconhecida e resultado bruto ainda —; outstanding US$ 0. Lifecycle mostrou Draft, Scheduled e Assigned | fieldops-gui-observations.txt, transcrição do diálogo de detalhe | Aprovado parcial; conclusão/faturamento não exercitados | Baixa |
| FOPS-ATTACH-01 | Anexar arquivo sintético permitido à ordem | Anexo aceito e listado após persistência | Não executado; sessão visual terminou antes de abrir seletor de arquivo | Sem evidência | Não executado | Não avaliada |

O workspace Live do QA contém somente registros sintéticos criados para validação: cliente/local, item de estoque/recebimento, ordem/visita e profissional fictício. O app ficou aberto na lista Work orders do desktop virtual de QA. Nenhum dado foi apagado.

## Complemento final da sessão visual FieldOps (14/12/2026)

Executado na janela QA isolada com dados fictícios. As novas capturas foram vistas em tempo real pelo CUA, mas não salvas como PNG. A evidência persistida é a transcrição em fieldops-gui-observations.txt; a captura FO-DEMO-OVERVIEW.png permanece como única imagem de produto salva em arquivo.

| ID | Procedimento executado | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| FOPS-ATTACH-01 | Anexar PDF sintético de 235 bytes à ordem e verificar lista | Aceitar e relacionar anexo | Lista de anexos mostrou synthetic-attachment.pdf, 1 KB; a UI mostrou Attachment stored / Saved locally | log textual da árvore UI; arquivo fonte e cópia em QA Reports com SHA-256 idêntico 40ACD3E0025AADE84132D016F77C54FACA807DFF9DED388D9B622ED2976B1EE6 | Aprovado para anexar e salvar cópia | Baixa |
| FOPS-VISIT-COMPLETE-01 | Concluir visita atribuindo 60 minutos reais | Registrar duração e estado Completed sem finalizar a ordem automaticamente | UI confirmou Saved locally; visita ficou Completed enquanto a ordem permaneceu Assigned até a transição separada | log textual da árvore UI e captura transitória | Aprovado | Baixa |
| FOPS-JOB-COMPLETE-01 | Avançar ordem Assigned → In Progress → Completed com 60 min, acknowledgment e nota sintéticos | Persistir lifecycle e refletir receita reconhecida | UI mostrou Completed Unbilled; detalhe mostrou revenue reconhecida US$ 200 e gross result US$ 155 antes de inserir custo de mão de obra | log textual da árvore UI e captura transitória | Aprovado | Baixa |
| FOPS-COST-LABOR-01 | Registrar labor na visita concluída: 60 min, QA Technician 1, rate snapshot $20/h, ref QA-LABOR-001 | Calcular US$ 20 e atualizar custo/margem | UI aceitou minutos, profissional e visita; actual direct cost mudou de US$ 45 para US$ 65 e gross result de US$ 155 para US$ 135. A hora é lançada explicitamente como custo, não automaticamente ao completar a visita | log textual da árvore UI; regras conferidas em finance.mjs e teste integrado work.test.mjs | Aprovado | Baixa |
| FOPS-BILL-01 | Registrar billing document fictício de US$ 200, referência QA-BILL-001, sem vencimento | Registrar cobrança sem executar pagamento externo | UI confirmou Saved locally e lista mostrou Completed Fully Billed. Outstanding passou a US$ 200; não foi registrado recebimento/pagamento. UI declara que esse registro não processa pagamento nem emite nota fiscal certificada | log textual da árvore UI e captura transitória; dados apenas sintéticos | Aprovado para registro local; recebimento/pagamento não testado | Baixa |
## Encerramento operacional da validação (14/12/2026)

A janela do Prisma FieldOps QA encerrou durante a preparação de uma rodada adicional de CRUD e isolamento Demo/Live. A enumeração do CUA não encontrou mais a janela do produto e apresentou outras janelas de trabalho/pessoais no desktop principal. Para evitar sobrepor essas atividades, não reabri o aplicativo nem interagi com as outras janelas. CRUD de edição/arquivamento e mutação de Demo/Live permanecem não executados; a instalação continua no equipamento, e o último estado de QA observado antes do encerramento era Work orders com QA Synthetic Service Call Completed / Fully Billed. Isso não é encerramento da homologação completa.
### Registro atualizado — interface do instalador

O usuário pediu registrar o aspecto visual antigo/pobre do instalador Prisma FieldOps como backlog de UI e continuar homologação/publicação. Gravidade de release: sem bloqueio técnico atribuído pela aparência visual. A assinatura Authenticode ausente permanece item de segurança distinto. Após autorização explícita, a reinstalação via interface foi concluída e a workspace fictícia Live sobreviveu.

### Rodada visual pós-reinstalação

FOPS-REINSTALL-01 aprovado para instalação/reabertura e preservação local dos dados de QA. FOPS-DEMO-LIVE-01 aprovado para alternância e verificação dos indicadores Live antes/depois; nenhum dado foi salvo no formulário Demo. O teste não demonstra isolamento de mutação persistida em Demo. FOPS-BACKUP-02 não executado: abrir o diálogo e acionar Save não gerou caminho/arquivo confirmável; não classificado como aprovado. A captura desta rodada foi examinada ao vivo e não persistida como arquivo.

| FOPS-REINSTALL-01 | Executar novamente setup QA após desinstalação manual; iniciar app e conferir estado | Instalação termina e dados existentes permanecem | Setup completou e abriu; Live recuperou a ordem QA concluída/faturada e saldo US$ 200 | log CUA e hash/setup em `fieldops-gui-observations.txt`; cópia local pré-instalação verificada por SHA-256 | Aprovado para reinstalação/persistência | Média (assinatura do setup ausente, item separado) |
| FOPS-DEMO-LIVE-01 | Abrir Demo, verificar aviso/indicadores; abrir/cancelar formulário sem salvar; voltar a Live | Isolamento explícito; Live sem alteração | Banner de isolamento visível; Demo mostrou 2 appointments, 1 request, 3 overdue, 2 completed/unbilled, $700. Live voltou a 1 appointment, 0 request/overdue/completed-unbilled, $200 | log textual com árvore de acessibilidade + captura ao vivo não persistida | Aprovado para alternância/cancelamento; mutação Demo não testada | Baixa |
| FOPS-BACKUP-02 | Abrir Export backup e salvar cópia completa do estado atual | Novo backup confirmado em Reports | Diálogo de export abriu; com senha em branco e clique Save, não surgiu arquivo/caminho confirmável. Nada sobrescrito. | captura transiente; nenhum artefato novo encontrado/confirmado | Não executado | Não avaliada |
| RELEASE-UI-01 | Registrar feedback do usuário sobre a apresentação do instalador | Backlog separado de defeitos técnicos críticos | Usuário descreve instalador como antigo/pobre e instrui não bloquear publicação por aparência | mensagem do usuário nesta conversa | Backlog UI; sem gravidade bloqueadora para release | Baixa |

## Sessão visual adicional — instaladores auxiliares e retomada FieldOps (14/12/2026, 19:40–19:47)

| ID | Procedimento executado | Esperado | Observado | Evidência | Classificação | Gravidade |
|---|---|---|---|---|---|---|
| CO-INSTALL-01 | Executar `Prisma-ChangeOrder-1.1.1-Setup-x64.exe` (hash `4f99af807500a35b6f979604719bacd5758d1478a24623abd66cb804598f957a`) por CUA | Concluir instalação e exibir app/atalhos | Janela NSIS `Installing`, extração visível (18% em captura); depois janela desapareceu sem pasta `%USERPROFILE%\AppData\Local\Programs\Prisma ChangeOrder`. Processo do setup permaneceu sem janela/handle principal. App extraído foi iniciado, mas não expôs janela ao CUA; `launch_app` expirou e `list_windows` listou só FieldOps. | Screenshot transitório CUA; consulta de processo/pasta registrada nesta sessão (não há captura PNG arquivada) | Reprovado: instalação não confirmada; produto não acessível visualmente | Alta |
| BILL-INSTALL-01 | Executar `Prisma-Billable-0.3.0-Setup-x64.exe` (hash `5bce7b3da36f903abe69c412c610cfc97d7f7b049c5a39d2ff2c03115716e225`) por CUA | Concluir instalação e exibir app/atalhos | Janela NSIS `Installing`, extração visível (48% em captura); depois janela desapareceu sem pasta `%USERPROFILE%\AppData\Local\Programs\Prisma Billable`. Processo do setup permaneceu sem janela/handle principal. App extraído foi iniciado, mas não expôs janela ao CUA; `launch_app` expirou e `list_windows` listou só FieldOps. | Screenshot transitório CUA; consulta de processo/pasta registrada nesta sessão (não há captura PNG arquivada) | Reprovado: instalação não confirmada; produto não acessível visualmente | Alta |
| XLSX-EXCEL-02 | Abrir Excel visualmente para cenários Maker/Handbook | Janela visível e selecionável pelo CUA | O Excel iniciou processo com título principal `Excel`, mas `sky.launch_app` retornou “launched app did not expose a targetable window” e `list_windows` só retornou FieldOps; nenhum workbook aberto. Processo iniciado nesta sessão foi encerrado sem documento aberto. | Mensagem CUA e consulta de janela/processo; sem captura de workbook | Bloqueado por automação de janela | Média |
| FOPS-CUSTOMER-READ-02 | Abrir cliente QA Fictitious Builder após reinstalação | Conferir persistência e dados sintéticos | Detalhe exibiu QA Fictitious Builder, nota sintética, QA Test Site, Jordan Example, email `.invalid` e telefone fictício; não foi observada ação Edit nesse detalhe. Não alterado nem arquivado porque vinculado à ordem usada em outros casos. | Screenshot transitório de cliente e árvore CUA; sem PNG arquivado | Aprovado somente para leitura/persistência; edição não executada | Baixa |
| FOPS-BACKUP-02 | Tentar nova exportação de backup após reinstalação | Criar e verificar arquivo novo com hash próprio | UI continuou mostrando aviso persistente `Portable backup saved.`; único PFBak em Reports manteve tamanho 945, horário 13:08:50 e hash `794D5CA1B07ADE7206C4D14DEC53FF5CC135B0C2EF3E8AC6F1133FED49ED72F1`. Nenhum backup atual foi confirmado; mensagem não prova esta tentativa. | UI CUA + `Get-Item`/SHA-256 do arquivo existente | Não executado | Não avaliada |

Os processos de setup, produto e Excel iniciados nesta sessão foram encerrados após não apresentarem janelas controláveis. O FieldOps já instalado permaneceu aberto. Nenhum workbook foi aberto/alterado. O usuário autorizou testar os produtos auxiliares; o resultado negativo decorre de instalação/janelamento não funcional, não de falta de autorização.

| FOPS-DEMO-ISO-02 | No Demo, salvar solicitação `QA Demo Isolation Probe` em Harborline Property Group / Commercial Annex; retornar ao Live | Solicitação Demo persistida somente em Demo | Demo mostrou `Saved locally.` e open requests 1→2. Live voltou a open requests 0 e aos outros valores prévios (1 appointment, US$ 200; 0 overdue/completed-unbilled); nenhum `QA Demo Isolation Probe` foi adicionado ao Live | árvore de acessibilidade e capturas transitórias da sessão CUA; sem PNG persistido | Aprovado para isolamento entre workspaces | Baixa |
| FOPS-CUSTOMER-CRUD-02 | Criar cliente isolado `QA Disposable Archive Probe` sem endereço/contato/ordem; inspecionar ações | Criar, editar e excluir/arquivar registro fictício em fluxo CRUD | Novo cliente foi salvo com `Saved locally.`. A lista apresenta Open, Add contact, Location e Archive; a janela Open mostra detalhes somente leitura e não expõe Edit. Arquivamento da sonda está aguardando confirmação de ação imediata; nenhum dado foi removido. | árvore CUA da lista/formulário/detalhe; sem captura persistida | Aprovação para Create; Update bloqueado por ausência de ação; Archive pendente | Baixa |
| FOPS-CATALOG-CRUD-01 | Abrir item QA Synthetic Fastener | Expor detalhe e controles de edição | Inventory mostra Open e Movement. Open exibe somente o nome do item, sem Edit/Update; nenhum valor foi alterado. | captura e árvore CUA transitórias | Aprovado inspeção; Update não disponível pela UI observada | Baixa |

### Correção do escopo Demo/Live

A tabela anterior registrava mutação Demo como não executada. Esta nova rodada substitui aquela limitação: a solicitação fictícia foi salva em Demo, contagem aumentou de 1 para 2; Live foi reaberto e manteve 0 solicitações. A alteração de Demo continuou restrita à workspace de demonstração. `QA Demo Isolation Probe` permanece intencionalmente no workspace Demo. Também foi criado `QA Disposable Archive Probe` no Live sem vínculos; ele permanece ativo até a confirmação de arquivamento solicitada ao usuário conforme política de exclusão por UI.

### Verificação da capacidade de edição no código (sem modificar pacote)

`products/fieldops/src/forms.mjs:52` oferece New customer (`customer.add`), Add a contact (`customer.edit` apenas acrescenta contato), Archive/Restore e Add service location. Não há fluxo de formulário para atualizar nome, billing address, kind ou notas de customer. O backend `src/domain/work.mjs` implementa `customer.edit` e suporta esses campos, mas a UI não os apresenta para edição. Para catálogo, o backend aceita `catalog.update` (`src/domain/finance.mjs` e `desktop/validators.cjs`), enquanto a tela Inventory observada expõe apenas Open e Movement e o detalhe mostra somente o nome. Este caso é uma lacuna da interface, não ausência total da operação interna.

| FOPS-SEC-NET-STATIC-01 | Revisar código runtime de FieldOps por APIs de comunicação (`fetch`, `http(s)`, `net`) e telemetria | Identificar canais que possam transmitir dados ou exigir conexão | Busca limitada a `src`, main e preload não encontrou chamadas fetch/HTTP/net nem módulo de telemetria; a UI declara workspace local e ausência de telemetry/automatic customer messages. Confirmação em runtime e teste sem conexão permanecem não executados. | resultado `rg` no checkout QA; `settings` em `views.mjs` | Aprovado como inspeção estática; runtime bloqueado/não executado | Média (limitação de evidência) |

## Evidência adicional de backup FieldOps — 14/12/2026

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| FOPS-BACKUP-EXPORT-03 | Exportar workspace Live para `FieldOps-current-before-restore-2026-12-14.pfbak` e abrir Inspect & restore/Preview | Gerar backup e validar conteúdo reconhecível com contagens iguais ao workspace | Export recente confirmado pela UI (`Portable backup saved.`). Arquivo tem 9.098 bytes; SHA-256 `D5428340A2ECF6D7F925EE1B56BC33BF666BE1D3EF3A93EBECA2CFB3B8B17D80`. Preview do app leu `live`, USD, 1 work order e 1 attachment, compatíveis com Live. O formato começa com magic proprietário `PRISMA-FIELDOPS-BACKUP\\0\\x01` e JSON de envelope; teste 7-Zip como arquivo compactado é inaplicável e não constitui evidência de corrupção. | UI de export/preview, `Get-Item`, `Get-FileHash`, `desktop/storage.cjs` linhas iniciais; artefato em Reports | Aprovado para exportação e leitura/preflight; restauração ainda não executada | Baixa |
| FOPS-BACKUP-RESTORE-01 | Confirmar RESTORE do snapshot recente, que substitui a workspace local e escreve cópia de segurança criptografada | Restore controlado com safety copy validada e estado recuperável | O diálogo final está pronto; não foi pressionado Save. A confirmação imediata para substituir Live está pendente. Nenhuma restauração ocorreu. | diálogo de confirmação e preview registrados nesta sessão | Bloqueado, aguardando confirmação de ação destrutiva | Não avaliada |

| FOPS-REPORT-PRINT-02 | Na tela Reports, clicar PDF / print e procurar diálogo de impressão | Abrir preview/diálogo imprimível ou fluxo de exportação PDF observável sem imprimir em papel | O clique manteve a mesma tela; `list_windows()` continuou mostrando só a janela do FieldOps e nenhum diálogo foi exposto. Não houve arquivo novo nem envio para impressora. Exportação PDF e CSV já têm casos anteriores independentes no relatório; impressão física não foi feita. | captura CUA da página Reports (1426×817) e enumeração de janelas desta sessão; captura exibida, não persistida conforme limites do skill | Bloqueado: diálogo não exposto após comando | Média |

## Consolidação de estado — em andamento, rodada de 14/12/2026

Este relatório permanece **em andamento**, não é certificado final de homologação. A lista abaixo supersede itens “remaining” anteriores quando há suplemento posterior, mas preserva limitações ainda válidas:

| Produto / área | Estado demonstrado | Pendências concretas / bloqueio |
|---|---|---|
| FieldOps 0.4.1 QA | Suítes, build isolado QA, instalação/reinstalação, persistência, Demo/Live isolamento, ordem/agenda e conflito, estoque, cálculo financeiro, anexo sintético, export CSV/PDF e backup/PFBak preview foram exercitados em evidências separadas. | Edição visual não disponível em customer/catalog; exclusão/arquivamento da sonda aguarda confirmação no momento da ação; restauração aguarda confirmação; offline e DPI alternativo não executados; impressão PDF/print não abriu diálogo nesta rodada; rollback de versão não exercido; não houve ensaio de rede em runtime; screenshots CUA desta rodada só foram observadas na sessão, não persistidas como PNG. |
| ChangeOrder 1.1.1 | Testes unitários 37 pass/1 skip, desktop 4/4 e extração/integridade estática passaram; SHA-256 registrado. | Setup local não completou criação de instalação visível; executável unpacked não expôs janela targetable. Funcionalidade GUI, offline, update/rollback e impressão não exercitados. Installer sem assinatura. |
| Billable 0.3.0 | Testes unitários 66 pass/1 skip; desktop 4/4; extração/integridade estática passou; SHA-256 registrado. | 1 teste falha por fixture `from-billable-020.pbak` ausente. Setup local não completou instalação visível; unpacked sem janela targetable. Excel/app interativo bloqueado; update/rollback e impressão não exercitados. Installer sem assinatura. |
| Handbook 0.4.1 RC | Testes Python 57/57 com `PYTHONUTF8=1`; PDF/EPUB e 5 arquivos OOXML foram inspecionados estaticamente; sem fórmula com erro/macros/links externos/folhas ocultas. | Visualização em leitor e cenários interativos das planilhas não foram validados em tela; 3 anexos declarados faltam e a execução Python padrão CP1252 falha em fontes UTF-8. Excel não expôs janela targetable. |
| Maker Profit Kit 1.0 e auxiliares | Auditoria OOXML estática de planilhas e contagens de fórmulas sem erros. | Nenhum cenário interativo em Excel/LibreOffice testado nesta sessão, devido à janela não targetable do Excel; não afirmar aprovação funcional integral. |
| Ambiente Windows | Dell G7/Windows 10 22H2 identificado; nenhuma proteção global foi desativada. | Windows 10 Home fora de suporte regular. Estado do Defender não foi verificado por Get-MpComputerStatus. |

Backlog visual registrado conforme pedido: modernizar a apresentação do instalador para combinar com a identidade do produto. Não tratado como bloqueador de publicação por decisão expressa do usuário. Achados de assinatura ausente, falha do Billable e manifestos incompletos são problemas técnicos independentes.

Sem confirmação de restore/Archive, nenhuma substituição ou exclusão foi feita na workspace Live. A sonda fictícia `QA Disposable Archive Probe` permanece ativa, sem vínculos. O snapshot `FieldOps-current-before-restore-2026-12-14.pfbak` permanece íntegro no diretório de Reports e foi lido no preview nativo.

### Confirmação contemporânea de versões disponíveis — 14/12/2026

Consulta pública repetida antes de concluir a validação: GitHub Releases não tem releases publicados ([página consultada](https://github.com/eduardoferreira81/prisma-digital/releases)). `git ls-remote` e `git fetch` identificaram `origin/main` em `9a953c69db0bb8f95cd0357d68ab720d755b3f16` (14/12/2026 14:40 -03); a listagem de tags está vazia. Os manifests deste `main` continuam em FieldOps 0.4.1, ChangeOrder 1.1.1, Billable 0.3.0 e Handbook 0.4.1 RC. O commit posterior adiciona material editorial do Handbook 0.1.0 e atualiza documentação do Dell, sem substituir os candidatos desses quatro produtos. Logo, não foi localizada versão de produto mais nova nos canais públicos verificados; a distribuição continua sem um release binário oficial publicado. O checkout de teste QA permanece apontado à cópia/commit registrada acima, sem mudança do working tree.

| FOPS-RESOURCE-02 | Amostrar processos ativos do FieldOps em duas coletas separadas por 5 s e medir perfil de workspace | Registrar CPU/RAM/armazenamento sem limite de aceite previamente definido | 4 processos do app. Soma de working set 351,9 MiB e private bytes 210,6 MiB na segunda coleta; incremento de CPU agregado 0,000 s no intervalo de 5 s enquanto a tela estava ociosa. Perfil `%APPDATA%\Prisma FieldOps 0.4.1 QA` com 51 arquivos/5.947.381 bytes (inclui caches Electron e workspace), C: livre aproximadamente 25.813.123.072 bytes. Sem carga funcional ou threshold para veredito de desempenho; amostra informativa apenas. | PowerShell `Get-Process`, `Get-ChildItem` restrito ao perfil QA e `Get-PSDrive C`, horário 20:22:55 -03 | Medido, sem veredito de desempenho | Informativo |

### Planilhas: verificação interativa no LibreOffice Calc

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| XLSX-HB-UI-01 | Abrir cópia QA do Handbook Clean; inserir C8=1000, C19=100, C22=40%; depois C8=-50 | Overhead 1000, custo/h 10, break-even 2500; negativo bloqueia totais | Calc exibiu 1000, 10 e 2500; com -50 os totais ficaram vazios. Cópias QA positiva e negativa preservadas. | `C:\PrismaDigital\QA\Work\LibreOffice-test-copies\Prisma-Contractor-Toolkit-Clean.xlsx` e `Prisma-Contractor-Toolkit-Clean-Negative-Test.xlsx`; inspeção visual | Aprovado no Calc | Informativo |
| XLSX-MAKER-UI-01 | Abrir cópia Demo e selecionar Dashboard | Lucro Market 80, Online 110, total 190 | Valores exibidos, zero flags de dados | cópia `Prisma-Maker-Profit-Kit-Demo.xlsx` na pasta QA; inspeção visual | Aprovado no Calc | Informativo |
| XLSX-PRICE-UI-01 | Abrir cópia do comparador de preço/break-even | Contribuição 11, break-even Market 8 unidades, resultados 80/110 | Calc exibiu esses valores e status Ready em ambos | cópia `Prisma-Pricing-and-Break-Even.xlsx` na pasta QA; inspeção visual | Aprovado no Calc | Informativo |

Excel continua sem janela controlável; os resultados no Calc não certificam compatibilidade interativa com Excel. Os arquivos originais não foram alterados. A tentativa de abrir leitor PDF Firefox foi interrompida pela política da ferramenta de interface; leitura visual do PDF ainda não verificada.

## FieldOps: restore e arquivamento executados após autorização — 14/12/2026

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| FOPS-BACKUP-RESTORE-02 | Restaurar snapshot QA Live de 1 ordem/1 anexo após confirmação explícita | Workspace restaurada e cópia anterior criptografada validada | UI exibiu `Workspace restored. Previous workspace preserved as an encrypted safety copy.`; `storage.unpack` validou criptografia, modo e integridade da cópia; estado Live validado com 1 ordem/1 anexo | `FieldOps-current-before-restore-2026-12-14.pfbak`; recovery `preventive-2026-12-15T00-06-32-306Z-3fd5b545.pfbak` SHA-256 `EA3DD7B5BFE5F1A52B16774674E74AD7580D2477809471AA878EDFD71FE3763A`; senha protegida por DPAPI em `[arquivo local protegido]` | Aprovado | Informativo |
| FOPS-CUSTOMER-ARCHIVE-02 | Arquivar somente `QA Disposable Archive Probe` com razão de QA após restore | Registro fictício arquivado e recuperável | UI `Saved locally.`, status Archived e ação Restore; JSON persistido contém `archivedAt`, revisão 19; ordem/anexo preservados | UI e validação `decodeState` do workspace local; SHA-256 JSON `04D64C3DCA3577EB45AD77B0E861D98E6A8DC5444A86F03E6A6D0732898AE72A` | Aprovado para arquivamento | Informativo |
| FOPS-REPORT-PDF-03 | PDF / print, salvar relatório Daily Dispatch em Reports | PDF com ordem fictícia | UI `PDF saved locally.`; PDF de 1 página contém cabeçalhos e ordem/cliente, com quebras de linha na extração | `FieldOps-Daily-Dispatch-Live-QA-2026-12-14.pdf`, 116.058 bytes, SHA-256 `C583DCCB29EC1C0BDE596FAA96F0FEDAD92A182A71AA7293DC707CE77D642300`; texto extraído com PyMuPDF | Aprovado para exportação PDF; impressão física não executada | Informativo |

Correção de FOPS-REPORT-PRINT-02: o botão abriu um diálogo nativo de salvar PDF, que havia ficado aberto em segundo plano. Esta rodada confirmou o diálogo e a exportação efetiva acima. Não houve envio a impressora física. As linhas anteriores que indicam restore/arquivo pendentes são históricas e foram substituídas pelos resultados desta seção.

## Planilhas: rodada no Microsoft Excel 2016 — 14/12/2026

Os resultados abaixo substituem o bloqueio histórico de janela do Excel. Foram abertas cópias em `C:\PrismaDigital\QA\Work\Excel-test-copies`, sem modificar os originais. Evidência: observação visual CUA; capturas desta rodada não foram arquivadas como PNG.

| ID | Procedimento | Esperado | Observado | Classe | Gravidade |
|---|---|---|---|---|---|
| XLSX-EXCEL-HB-01 | Abrir cópia Handbook Demo; alterar C8 de 300 para 400 e salvar | Overhead 6100, 30,50/h, equilíbrio 15250 a 40% | Excel mostrou esses três valores e salvou a cópia | Aprovado | Informativo |
| XLSX-EXCEL-MAKER-01 | Abrir cópia Maker Demo e avançar ao Dashboard | Market 80, Online 110, total 190; nenhuma inconsistência | Valores exibidos; quatro contadores de dados em zero | Aprovado | Informativo |
| XLSX-EXCEL-MAKER-02 | Abrir Maker limpo e avançar ao Dashboard | Sem vendas nem resultados calculados; sem flags | Resultados em branco/traço, margem n.a. e quatro contadores em zero | Aprovado | Informativo |
| XLSX-EXCEL-PRICE-01 | Abrir comparador e navegar até resultados | Contribuição 11 por unidade, equilíbrio 8/0, resultado 80/110 | Excel exibiu esses valores e status Ready nos dois canais | Aprovado | Informativo |

## Compras e leitura visual — 14/12/2026

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| FOPS-PO-01 | Ativar compras no Live QA, criar fornecedor e pedido QA-PO-001 de 4 unidades a 12,50; emitir localmente | Pedido local com 4 pendentes | Interface confirmou salvamento e exibiu pedido 4, recebido 0, restante 4; nenhum envio externo | árvore CUA, transcrição desta linha | Aprovado | Informativo |
| FOPS-PO-02 | Receber 3 unidades a 13 e devolver 1 ao fornecedor | Saldo líquido 2 e restante 2; estoque 7 após saldo inicial 5 | Histórico mostrou receipt 3 e vendor-return -1, ambos a 13; pedido 4/2/2; estoque disponível 7, a caminho 2 | árvore CUA, transcrição desta linha | Aprovado | Informativo |
| FOPS-PO-03 | Tentar receber 3 quando restam 2 | Bloquear sem alterar o pedido | Mensagem Receipt exceeds quantity still on order.; após cancelar, pedido permaneceu 4/2/2 | árvore CUA, transcrição desta linha | Aprovado | Informativo |
| PUB-PDF-UI-01 | Abrir PDF 0.4.1 no Acrobat Reader e navegar pelo sumário e página 35 | Capa, sumário, texto e gráfico legíveis | 149 páginas; capa, sumário e capítulo 26 renderizados; página 35 exibiu tabela e gráfico com 3000, 2040 e 2850 | observação visual CUA transitória | Aprovado para amostra | Informativo |
| PUB-EPUB-UI-01 | Abrir EPUB 0.4.1 no calibre 9.20.0 portátil e selecionar capítulo 8 no índice | Navegação e texto, tabela e ilustração refluídos | Capa exibida, índice listou 27 capítulos; capítulo 8 mostrou fórmulas, tabela e gráfico. Em janela maximizada linhas longas prejudicam conforto de leitura | observação visual CUA transitória; calibre obtido do site oficial, assinatura válida de Kovid Goyal | Aprovado para amostra | Informativo |

O calibre gravou metadados de leitura no EPUB ao fechar. O arquivo rastreado foi restaurado imediatamente ao blob Git original; o checkout ficou limpo após a restauração. Para leituras futuras, abrir apenas cópias QA.

## Revisão de referências e limites editoriais

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| PUB-REF-01 | Reabrir as fontes públicas EV-01 a EV-08 registradas no manuscrito | Referências identificáveis e adequadas ao escopo | SEC, SBA, BLS, IRS, Census, GAO, CSLB e FTC foram consultados; IRS identifica edição 2025; CSLB trata de contratos na Califórnia e FTC tem regras de escopo específico. SBA confirma a fórmula de equilíbrio por unidade e receita | Research/EVIDENCE-REGISTER.md e consultas aos links oficiais registrados | Aprovado para identificação e amostra de conteúdo; revisão jurídica pendente | Média |
| PUB-IP-01 | Inspecionar registro de licenças e política de originalidade | Identificar origem, licenças e limites | Registro atribui arte original e identifica licenças OFL de Inter e Merriweather. Sem varredura externa de similaridade do manuscrito privado ou parecer profissional; não há conclusão de ausência de plágio | Artwork/ASSET-LICENSES.md; documentation/QUALITY-AND-LEGAL-POLICY.md | Aprovado para inventário documental; revisão profissional bloqueada | Média |
| PUB-MATH-SAMPLE-01 | Conferir tabela visual da página 35 e exemplo do capítulo 8 | 11040−9000=2040; 11040−8190=2850; margens 18,48% e 25,82%; 8000/(1−0,25)=10666,67 | Valores exibidos no PDF/EPUB coincidem com cálculo independente arredondado a centavos | observação visual e cálculo independente | Aprovado para amostra | Informativo |

As verificações não constituem parecer jurídico, análise integral de plágio ou revisão humana de tradução. Direitos de marcas, uso de arte e regras territoriais exigem revisão antes de uma liberação comercial.

Nota de acesso PUB-REF-01: o PDF integral do Census não abriu na ferramenta de consulta. A definição correspondente foi conferida na [página oficial NAICS 2022](https://www.census.gov/naics/?details=236&input=23&year=2022). As demais fontes foram abertas nos respectivos sites oficiais.

## Interface automatizada no Edge em modo headless

Playwright executou os testes existentes em contextos novos com dados fictícios, usando Edge 159.0.4402.55 e servidor em 127.0.0.1. Os resultados cobrem o renderizador web, não a instalação nativa. A primeira execução falhou em casos que exigiam pdftotext. Foi obtido Poppler 26.09.0 de distribuição Windows comunitária baseada em conda-forge, com SHA-256 de release conferido; o PATH foi alterado apenas no processo de teste. A repetição preservou as falhas iniciais nos logs.

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| CO-WEB-01 | Executar todos os testes de navegador ChangeOrder, exceto desktop | Fluxos e relatórios consistentes | 9 passaram, 0 falharam, 1 ignorado. Cobriu ordens, aprovações, histórico, catálogo, anexos, backup, offline, telas estreitas e PDFs. Migração 1.1.0 ignorada sem fonte anterior | changeorder-browser-retest.txt; evidence/changeorder-1.1.1/ | Aprovado nos 9; migração não executada | Média |
| BILL-WEB-01 | Executar testes de navegador Billable | Horas, timer, faturamento, recibos, importação, relatórios e backup consistentes | 10 passaram, 0 falharam, 0 ignorados. Incluiu PDF de 140 linhas/5 páginas, 12 modelos PDF, seis escalas, backup protegido e 100.000 linhas sintéticas | billable-browser-retest.txt; evidence/billable-0.3.0/ | Aprovado no renderizador web | Informativo |
| FOPS-WEB-EVID-01 | Abrir Demo do renderizador e navegar entre visão geral, compras, estoque, agenda e relatórios | Renderizar telas sem erro JavaScript | Cinco telas capturadas em 1426×818; sem erro de página | evidence/fieldops-renderer-0.4.1/ | Aprovado para amostra web | Informativo |

## Electron nativo a partir dos candidatos extraídos

Os executáveis empacotados foram iniciados diretamente e controlados por Playwright através de CDP em loopback. A configuração APPDATA do processo foi ignorada pelo Electron no Windows. Os perfis não existiam antes do ensaio e continham apenas dados fictícios criados pela QA. Após encerrar os processos, foram movidos para `C:\PrismaDigital\QA\Work\native-profiles\archived-appdata-*`. Esta rodada não executou os instaladores. As capturas abaixo são do renderizador das janelas Electron reais.

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| CO-NATIVE-01 | Abrir executável extraído, navegar por ordens, relatórios e configurações, criar cliente, projeto e ordem fictícios, fechar e reabrir | Aplicativo abre e conserva a ordem | Dashboard abriu, navegação e cadastro concluídos, ordem encontrada após reinício; encerramento retornou 0 | evidence/changeorder-native-1.1.1/overview.png, saved-order.png, after-restart.png e demais capturas | Aprovado no executável extraído | Informativo |
| BILL-NATIVE-01 | Abrir executável extraído, navegar calendário e relatórios, criar cliente, projeto e tempo fictícios, fechar e reabrir | Aplicativo abre e conserva o tempo | Overview abriu, navegação e cadastro concluídos, tempo encontrado após reinício. Primeiro ensaio falhou por seletor de projeto incorreto no roteiro QA; após ajuste passou. Primeiro encerramento retornou 0; após segundo reinício o processo precisou ser encerrado pelo roteiro | evidence/billable-native-0.3.0/overview.png, saved-time.png, after-restart.png e demais capturas | Aprovado para abertura e persistência; encerramento natural após reinício não comprovado | Informativo |

Os registros históricos de interface pendente ficam atualizados por esta seção. A instalação/desinstalação nativa dos candidatos continua sem confirmação de sucesso.

## FieldOps com escala e rede simuladas no Electron

Foi preparado um ambiente de código fonte em `C:\PrismaDigital\QA\Work\fieldops-scale-harness`, com o renderizador do candidato e Electron 45.7.0 verificado por SHA-256. A cópia altera somente nome e caminho de perfil para isolar os dados. A escala foi aplicada por processo. As configurações globais do Windows permaneceram inalteradas. A rede foi simulada como offline pelo protocolo de depuração do Chromium, sem desligar a conexão do computador.

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| FOPS-SCALE-01 | Abrir Demo a 125%, 150% e 200%, conferir escala e largura, navegar agenda, estoque, compras e relatórios com rede simulada offline | Sem rolagem horizontal indevida ou erro de página | DPR 1,25, 1,5 e 2 confirmado. Larguras úteis 1428, 1270 e 952 px. Navegação passou nas três escalas sem erro JS. Primeira tentativa a 125% não encontrou texto no prazo, repetição passou | evidence/fieldops-scale-harness/scale-1.25.png, scale-1.5.png, scale-2.png | Aprovado no ambiente simulado | Informativo |

O ensaio não comprova troca de DPI do Windows nem operação com a máquina fisicamente desconectada. Esses dois cenários permanecem sem evidência direta.

## Instalação e correção do ChangeOrder

Os instaladores locais foram executados em modo silencioso por PowerShell. Antes da instalação não havia diretórios, atalhos, registros ou perfis desses dois produtos. Os executáveis instalados foram comparados por SHA-256 com os candidatos extraídos. Os perfis criados pelos testes foram arquivados na pasta de QA após fechar os processos.

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| CO-SETUP-02 | Instalar candidato original, abrir aplicativo instalado e criar ordem fictícia | Instalação registrada e ordem persistida | Instalação retornou 0, marcador, registro e atalhos presentes. Ordem recuperada após reinício. Encerramento final foi forçado pelo roteiro | native-install-results.txt e evidence/changeorder-native-1.1.1/ | Aprovado para instalação e persistência | Informativo |
| CO-UNINSTALL-02 | Desinstalar candidato original | Remover arquivos do programa, atalhos e registro | Retornou 0 e removeu registro e atalhos, mas deixou a pasta app com o marcador e executável. Dez verificações buscavam o marcador sem separador de diretório | native-install-results.txt e setup.nsi do commit anterior à correção | Reprovado | Alta |
| CO-FIX-01 | Corrigir separadores, executar testes desktop e compilar candidato QA | Testes passam e novo instalador compila | 5/5 passaram. Build concluído. SHA-256 do instalador corrigido F85B30B238F382C7FD5FFAF228E1DE45DB70CB7F524C179B903214A1899816E9 | changeorder-marker-fix-build.txt, commit 8946a0c | Aprovado para regressão | Informativo |
| CO-SETUP-03 | Reinstalar sobre a pasta residual QA, reinstalar novamente e desinstalar. Repetir instalação limpa e desinstalação | Marcador reconhecido, sem resíduos de programa, atalhos e registro | Duas reinstalações retornaram 0 sem pastas temporárias. Desinstalação e novo ciclo limpo passaram com marcador, registro e atalhos removidos | native-install-results.txt | Aprovado no candidato corrigido | Informativo |
| BILL-SETUP-02 | Instalar, abrir aplicativo instalado, criar tempo, reiniciar e desinstalar | Instalação e remoção completas, tempo persistido | Instalação retornou 0, executável idêntico ao candidato, registro e atalhos presentes. Tempo recuperado após reinício, encerramento retornou 0. Desinstalação retornou 0 e removeu marcador, registro e atalhos | native-install-results.txt e evidence/billable-native-0.3.0/ | Aprovado para esses fluxos | Informativo |

O instalador original do ChangeOrder foi preservado em `C:\PrismaDigital\QA\Packages\Prisma-ChangeOrder-1.1.1-before-marker-fix.exe` com SHA-256 `4F99AF807500A35B6F979604719BACD5758D1478A24623ABD66CB804598F957A`. O candidato corrigido mantém a versão de produto e não foi publicado comercialmente. Os testes de reinstalação usam a mesma versão. Atualização e reversão entre versões distintas continuam sem artefatos anteriores verificáveis.

## Impressão de planilhas e correção de datas do Maker

O Excel 2016 abriu cópias QA em modo somente leitura e exportou áreas selecionadas para PDF. As imagens em `evidence/excel-print/` são renderizações desses PDFs. As imagens em `evidence/handbook-0.4.1-render/` e `evidence/maker-1.0-render/` são renderizações das páginas dos PDFs originais. São evidências do conteúdo renderizado, sem a moldura dos leitores.

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| XLSX-PRINT-01 | Exportar Overhead, Dashboard e Channel comparison pelo Excel para PDF | Uma página legível por área selecionada | Três PDFs de uma página exportados. Impressão física não executada | evidence/excel-print/handbook-overhead.png, maker-dashboard.png e pricing.png | Aprovado para exportação | Informativo |
| XLSX-MAKER-LOCALE-01 | Abrir Maker Demo no Excel em português e verificar Dashboard C7 | Datas ISO 2026-12-05 a 2026-12-06 | `yyyy-12-05 to yyyy-12-06`. A fórmula original usa `TEXT` com `yyyy-mm-dd` | evidence/excel-print/maker-dashboard.png | Reprovado no arquivo original | Média |
| XLSX-MAKER-LOCALE-02 | Substituir somente C7 em cópia QA pela fórmula da fonte corrigida, testar datas com zeros, vazias e reabrir o arquivo salvo | Datas ISO completas e totais inalterados | Datas 2026 e 2025 e campos vazios passaram. Demo manteve 80, 110 e 190. Clean manteve 0, 0 e 0. Comparação de células nos dois arquivos encontrou apenas C7 alterada | evidence/excel-print/maker-dashboard-corrected.png; candidatos em `C:\PrismaDigital\QA\Work\Maker-ISO-date-QA` | Aprovado na cópia QA | Informativo |
| XLSX-MAKER-BUILD-01 | Executar teste da fórmula e verificar dependência do gerador | Teste passa e gerador disponível | Teste Node passou. `@oai/artifact-tool` ausente e não disponível no registro npm público. O gerador completo não pôde ser recompilado nesta máquina | date-formula.test.mjs, build-maker-profit-kit.mjs | Bloqueado para build completo | Média |

A fonte do gerador foi corrigida para compor ano, mês e dia numericamente. Os candidatos QA foram salvos pelo Excel a partir de cópias, sem substituir os arquivos congelados. A verificação de células não cobre diferenças internas de formatação introduzidas pelo Excel ao salvar.

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| PUB-RENDER-01 | Renderizar capa, sumário, ilustração e página 35 do PDF 0.4.1 | Páginas legíveis | Quatro imagens 756×1080 extraídas do PDF | evidence/handbook-0.4.1-render/ | Aprovado para amostra | Informativo |
| MAKER-RENDER-01 | Renderizar a primeira página do Quick Start | Página legível | Imagem 918×1188 renderizada | evidence/maker-1.0-render/quick-start.png | Aprovado para amostra | Informativo |

## Auditoria matemática complementar

As cinco planilhas contêm 7.530 células com fórmulas. A extração agrupou referências relativas por arquivo, aba e coluna em 222 famílias. Os exemplos e as contagens estão em `workbook-formula-groups.json`. Não houve erro de normalização nem referências `#REF!` ou externas detectadas nessa extração. O agrupamento ajuda a revisar padrões repetidos e não comprova sozinho a correção de cada regra.

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| MATH-APPS-01 | Comparar 100 cenários de imposto e desconto FieldOps, margem e lançamentos ChangeOrder, arredondamento e cotações Billable com referências independentes | Valores em centavos coincidem | 3 testes passaram. Incluem desconto excessivo, margem de 100%, valor de meio centavo e entradas negativas | financial-reference-results.txt e qa/validation/financial-reference.test.mjs | Aprovado nos cenários | Informativo |
| MATH-EXCEL-01 | Alterar cópias do comparador com preço 20, custo 8, taxa 1 e custo fixo 85. Repetir com taxa percentual, zero, decimais, extremo e entradas inválidas | Contribuição 11 e equilíbrio 8 no exemplo. Bloquear negativos e vazios | Base resultou 11, 8 e 80. Com 3% de taxa, 10,40, 9 e 71. Caso decimal produziu 10,61029 por unidade e 61,92203 de resultado. Extremo coincidiu com referência decimal | excel-financial-scenarios.txt | Aprovado nos cenários | Informativo |
| MATH-EXCEL-02 | Alterar custo mensal, horas e margem na cópia Handbook | Custo 6100, 30,50 por hora e equilíbrio 15250. Tratar zero e negativos | Valores coincidiram. Zero, negativo, vazio parcial e entradas extremas foram exercitados | excel-financial-scenarios.txt | Aprovado nos cenários | Informativo |
| MATH-HB-01 | Executar a auditoria independente de tabelas do projeto contra os capítulos Markdown no checkout | Conferir operações, tabelas financeiras e casos limite | 21 testes passaram. O roteiro se chama check_finance_040 e lê o manuscrito do checkout. A correspondência integral com todas as páginas do PDF não foi comprovada | handbook-finance-reference-tests.txt | Aprovado para o manuscrito e as tabelas cobertas | Informativo |

