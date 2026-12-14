# Relatório parcial de preparação e validação Windows — Prisma Digital

**Data:** 14/12/2026 (America/Sao_Paulo)  
**Ambiente:** Dell G7 7588; Windows 10 Home Single Language 22H2, build 19045, x64.  
**Fonte auditada:** `eduardoferreira81/prisma-digital`, commit `cd4862141f2fd37cea56437894bfe4c7df807241`.  
**Escopo:** preparação, integridade, testes automatizados, compilação e inspeção estática. A edição inclui instalação e inspeção visual parcial do FieldOps 0.4.1 QA, com evidências guardadas localmente. A matriz distingue testes executados, bloqueados e ainda não executados; esta não é homologação completa.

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

SHA-256 de Electron 45.7.0 x64 conferido contra o manifesto oficial e o pin do build: `911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82`. Installers locais foram gerados a partir da cópia em QA e permanecem sem assinatura Authenticode. O instalador FieldOps foi executado no ambiente de QA após autorização do usuário; ChangeOrder e Billable continuam sem instalação visual.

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