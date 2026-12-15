# Prisma ChangeOrder 1.1.1 | Ajustes finais da auditoria

**Status: auditoria privada.** A auditoria independente da 1.1.0 informou 27 testes aprovados, nenhum reprovado, um ignorado e sete arquivos íntegros. Era outro conjunto de testes e outra versão; os resultados não se somam. Nesta revisão, a suíte integrada registrou **51 aprovados, zero reprovados e zero ignorados** em Node/Chromium no Linux, separada dos testes nativos pendentes.

| Ajuste | Decisão e evidência |
|---|---|
| Custo realizado opcional | Campo privado de custo direto. Vazio é desconhecido, zero explícito. Valor aprovado concluído menos custo realizado dá resultado bruto; margem percentual só com receita positiva. Chromium: estimado US$580, realizado US$600, aprovado concluído US$725 → desvio US$20, resultado bruto US$125, margem 17,24%. Rechecado após reabrir e restaurar em novo perfil. Não é lucro líquido, recebimento nem item de relatório para clientes. |
| Base do contrato opcional | Campo inicial de receita contratual, separado de orçamento interno. A ficha exibe base, adicionais ativos aprovados e valor ajustado; aumento percentual se a base for positiva. Pendentes, rascunhos, cancelados e arquivados não entram. Protege centavos e rejeita estouro antes de salvar. Testado após backup/restore. |
| Prazo de aprovação opcional | Data interna a partir da data do pedido, não prazo legal. A fila põe vencidos primeiro, depois o dia atual, próximos prazos e ordens sem data por espera. Não gera aviso externo. Testado em Chromium com nova data, reabertura e restauração. |
| Evolução financeira | Um gráfico recolhível de seis meses no dashboard, exibido quando existem lançamentos. Compara líquidos faturado e recebido na data de lançamento para as ordens em escopo. Sinal é textual, barra mostra magnitude. Não mistura aprovação com caixa, não projeta fluxo futuro e não presume despesa mensal. Cruzamento de ano, reversão líquida negativa e lançamentos futuros testados. |
| CSV opcional do catálogo | UTF-8 com quatro colunas e moeda única. Modelo, exportação e prévia; somente adição, sem sobrescrever preços. Conflito cancela todo o lote. Descrições interpretáveis como fórmula saem protegidas. Chromium offline validou cancelamento, importação, exportação e erro por moeda/conflito. Excel nativo não executado. Ver [detalhes](CATALOG-CSV.md). |
| Cópia comercial | A origem do texto era o rascunho em inglês preparado para a Hotmart. Corrigido no projeto: .pcobak é atual; JSON antigo é só para importação. Atualizadas a página privada e capturas; criativos antigos passam ao histórico. Consulta no catálogo autenticado encontrou apenas Maker Profit Kit e nenhum registro ao pesquisar ChangeOrder. Não houve escrita na plataforma, criação ou publicação. |

## Compatibilidade, integridade e lançamento
- O Chromium abriu o mesmo perfil gravado pelo código real da 1.1.0, sem alterar lançamentos nem o SHA-256 do anexo. Também restaurou o .pcobak gerado pela 1.1.0 em outro perfil. Outro ensaio regressivo lê o JSON histórico da 1.0.1 e reproduz restauração de mais de 60 MiB com 120 anexos. Evidência: evidence/qa-1.1.1-tests.txt.
- O instalador Windows x64 Intel/AMD é verificado por extração e SHA-256. O manual canônico permanece idêntico no ZIP Windows e no ZIP fonte.
- **Não executado no Windows:** instalação limpa, SmartScreen real, atalhos, diálogo PDF, atualização 1.1.0→1.1.1 e desinstalação com retenção. Compatibilidade no Chromium não valida o instalador; usar [roteiro](VALIDACAO-WINDOWS-EDUARDO.md) com dados fictícios e proteções ativas. Também não houve teste nativo do CSV no Excel.
- Sem mudança de identidade, assinaturas, integrações pagas, publicação ou despesa. Isto encerra os ajustes solicitados, não é nova revisão geral nem aprovação comercial.

## Reprodução
Definir PLAYWRIGHT_MODULE, CHROME_EXECUTABLE e caminhos para o código anterior. CO_PREVIOUS_WEB aponta para a pasta web da 1.1.0; PRISMA_LEGACY_STORAGE_FILE aponta para o web/lib/storage.mjs original da 1.0.1 e com o import relativo preservado. Ver tests/ para casos de domínio, interface e armazenamento. Suítes Chromium que iniciam servidor padrão precisam rodar em sequência (--test-concurrency=1). A suíte gráfica separada do executável Electron/Windows não entra na contagem Linux.

## Aparência na candidata QA

Settings & backup → Appearance → Color theme has System, Light and Dark.
Switching updates the interface immediately and persists within the browser or
Electron profile; the choice is not imported or exported in workspace backups.
Light uses muted blue-gray work surfaces; Dark preserves Midnight Premium.
Report/PDF documents retain a paper palette in both themes, while their controls
follow the workspace. The Electron bridge sets themeSource only for its process;
native system pickers can vary and must be verified on the disposable G7 account.

Run `node --test tests/theme.e2e.cjs` with a local Chromium and
`EVIDENCE_DIR` to reproduce the 12 screenshots. Also check the OS change in
System, reopening the application, retained setting after upgrades and native
dialogs in Windows. The source does not make a candidate EXE safe to launch in
an existing account: ChangeOrder's desktop profile is appData/Prisma ChangeOrder.
Use a distinct disposable Windows user or VM; do not use an existing profile.
