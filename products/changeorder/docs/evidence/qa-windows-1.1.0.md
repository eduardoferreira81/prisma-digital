# Prisma ChangeOrder 1.1.0 | Validação do candidato privado

**Conclusão:** candidato funcional no navegador; aprovação comercial **não concedida**. O pacote Windows deve passar pelo roteiro nativo, sem desabilitar as proteções. Ensaios de engenharia com dados fictícios não substituem uso com compradores.

## Resultado por camada

| Área | Evidência executada | Fora da evidência |
|---|---|---|
| Entrada e uso | Jornada Chromium 159 em Linux: configuração guiada, cliente e obra, novo rascunho com projeto preselecionado, fechamento e recuperação de edição local. Busca, foco e navegação verificados nas seis áreas em 320 e 390 px. | Leitores de tela reais, contraste forçado com usuário e cronometragem com empreiteiros. |
| Carteira ao longo do tempo | 96 registros distribuídos por aproximadamente três meses em seis projetos de teste, navegação em quatro páginas e busca de ordem. Ensaio de domínio adicional com 10.000 ordens. | Não representa meses de uso observado nem dá garantia de desempenho para todo hardware. |
| Catálogo e fila de aprovações | Itens reutilizáveis foram exercitados offline; valores copiados são independentes da tabela. Fila de aprovação ordenada pela submissão mais antiga e exibida com dias corridos. | Sem importação em massa, SLA, alertas externos, ou recursos de cotação por código de custo. |
| Cobranças e recebimentos | Testes de domínio e de interface com aprovação, faturamento parcial, valores incorretos, ajustes, saldo reaberto e preservação de histórico após reabrir e restaurar. Reversão que deixaria recebimentos acima da cobrança foi recusada. Ajuste não movimenta dinheiro. | Conciliação bancária, impostos, faturação fiscal, assinaturas e envio ao cliente não fazem parte da aplicação. |
| Backup e restauração | Mais de 60 MiB com 120 anexos sintéticos, 12 no limite individual de 5 MiB, em quatro obras adicionadas ao teste. Novo perfil e reabertura: 120 hashes conferidos. Corrupção, truncamento, bytes inesperados, anexos acima do limite e gravação concorrente foram recusados. Banco e JSON legados testados no navegador no mesmo endereço. | Espaço em disco, memória e quota variam. O teste não demonstra atualização do instalador Windows nem capacidade ilimitada. |
| PDF e marca | Seis relatórios em Chromium. Marca, contatos e logo da empresa no documento; logotipo Prisma permanece na interface. 12 fotos selecionadas entre 60, renderizadas sem revelar arquivos fora da seleção. 96 linhas em nove páginas no relatório longo. | Diálogo nativo Windows, uso com fotos reais em vários formatos e compatibilidade específica de impressoras. |
| Offline | Reabertura, registro e busca de uma ordem, PDF e exportação de backup com Chromium explicitamente sem rede após precache. O catálogo também foi editado offline. | Não é teste do executável Windows. |
| Setup Windows x64 | Build local do instalador offline sem assinatura, inspeção estática do conteúdo e verificação SHA-256 do pacote. | Instalação limpa, atalhos, abertura automática, quantidade de cliques, encerramento, edição offline, diálogo nativo, upgrade 1.0.1→1.1.0 sem perda, desinstalação e alertas reais do SmartScreen: **não executados**. Só havia Linux disponível. |

## Reprodução
- Linux ou ambiente de QA com Chromium: defina `PLAYWRIGHT_MODULE` e `CHROME_EXECUTABLE` e execute `node --test --test-concurrency=1 tests/domain.test.mjs tests/catalog.test.mjs tests/ledger.test.mjs tests/storage.test.mjs desktop/test/protocol.test.cjs tests/ledger.e2e.cjs tests/excellence-ux.e2e.cjs tests/catalog.e2e.cjs tests/app.e2e.cjs tests/reports.e2e.cjs`.
- Para repetir a migração mesmo-endereço, extraia o `web/lib/storage.mjs` original da versão 1.0.1 para arquivo temporário e indique seu caminho em `PRISMA_LEGACY_STORAGE_FILE`; preserve o import relativo. A suíte serve ambos os módulos sob o mesmo host de teste.
- Windows: use [roteiro rápido em português](VALIDACAO-WINDOWS-EDUARDO.md), o pacote 1.0.1 de referência e o Setup 1.1.0. As proteções ficam ativas; registrar qualquer bloqueio em vez de contorná-lo. Testes de Chrome, Edge e Firefox no Windows também continuam pendentes.

## Decisão de produto
Manter o Billable em espera. Não publicar, não cobrar e não prometer resultados antes da validação. A [matriz competitiva](PRODUCT-EXCELLENCE-MARKET.md) mapeia demanda pela tarefa, não vendas nem preço validados para o ChangeOrder. A [auditoria de experiência](PRODUCT-EXCELLENCE-UX.md) detalha os atritos, prioridades e jornadas.
