# Histórico de homologação

## 17/12/2026 — rodada 14

- [Cálculos, privacidade e assinatura](RODADA-14-2026-12-17.md): novas referências financeiras, testes do Handbook e inspeção dos avisos e padrões de credenciais dos pacotes. Os instaladores seguem sem assinatura.


## 17/12/2026 — rodada 12

- [Recursos locais](RODADA-12-2026-12-17.md): CPU, memória, armazenamento e 40 ciclos de leitura/gravação por aplicativo com ASAR da rodada 10.

## 17/12/2026 — rodada 11

- [Testes funcionais](RODADA-11-2026-12-17.md) em Chromium: 30 casos passaram em 26 arquivos após investigação e reteste. Foram corrigidos nomes esperados em um roteiro de acessibilidade e a captura opcional da agenda. Os binários não mudaram.

## 17/12/2026 — rodada 10

- R10-01 a R10-04: testes de domínio e desktop, varredura automatizada de acessibilidade, hashes, inicialização e instalação/remoção nativa registrados na [rodada 10](RODADA-10-2026-12-17.md).
- Corrigidos nomes acessíveis dos filtros, widgets e eventos de calendário em 3b52768, 19b4a66 e ba61fb1. A verificação visual e jurídica permanece registrada no backlog.


## 17/12/2026 — rodada 7

- QA-05: os três renderers passaram em 150% nativo, com capturas e métricas
  na [rodada 7](RODADA-7-2026-12-17.md). Os assistentes foram inspecionados na
  tela inicial em 150%. A escala original foi restaurada.
- QA-01: Tray e janela nativos, menu e callbacks passaram. A aparência do
  ícone no shell continua sem captura visual.
- QA-08: os ASARs de ChangeOrder e Billable iniciaram em perfis isolados.
  O checkbox dos executáveis instalados permanece sem teste isolado.

## 17/12/2026 — rodada 6

- QA-07: impressão nativa do FieldOps instalado em Microsoft Print to PDF
  gerou relatório fictício de duas linhas, conferido visualmente. O PDF e a
  página renderizada estão no [relatório](RODADA-6-2026-12-17.md). O driver
  não ofereceu prévia nesta execução. Relatórios longos pelo driver permanecem
  sem teste específico.
- QA-08: instalação e remoção gráficas dos três hashes da rodada 4 concluídas.
  A abertura opcional do FieldOps passou. As demais e a reputação continuam
  registradas no backlog. Diretórios, atalhos e registros ausentes após remoção.

- **15/12/2026:** [relatório do gate final](RELATORIO-2026-12-15.md) preserva
  os testes do lote anterior no Windows e os testes automatizados e verificações
  estáticas das novas candidatas. Nenhum dos resultados em outro ambiente
  equivale à homologação nativa do novo lote.
- **Migração histórica:** dispensada para este gate. Reinstalação da mesma
  versão continua sendo registrada separadamente.

Registre os itens encerrados aqui, com ID, data, commit, hashes, ambiente,
cenários e resultado, e retire-os da lista ativa no mesmo commit.

## 17/12/2026 — candidata Maker

- **MAK-01, empacotamento corrigido.** O pacote congelado 1.0 ainda contém
  os XLSX com defeito de datas. O commit `8e23cc6` adicionou a candidata
  [1.0.1-rc.1](../../products/maker-profit-kit/releases/1.0.1-rc.1/)
  com os dois XLSX oficiais aprovados em Excel pt-BR, identificados pelo
  [manifesto](../../products/maker-profit-kit/releases/1.0.1-rc.1/SHA256SUMS.txt).
  O simulador e o guia mantêm os bytes de 1.0. O verificador passou nos
  quatro arquivos, inclusive após checkout Git com `core.autocrlf=true`.
  A identificação interna dos arquivos continua 1.0. A revisão identifica
  o pacote de entrega. A decisão comercial permanece aberta.

## 15/12/2026 — Dell G7

- **MAK-01 encerrado.** Maker 1.0, fonte `fc51b71531b5cd73d94652626dc75b92c4506c85`, dois XLSX oficiais identificados no manifesto de candidatos. Excel 16 pt-BR, Windows, 23 checks e inspeção dos dashboards aprovados. [Evidência](EVIDENCIA-G7-2026-12-15.md).
- **HB-01 encerrado.** Handbook 0.4.1, mesma fonte, três originais privados conferidos contra o manifesto congelado. Verificações internas e testes Windows passaram. A revisão jurídica HB-02 permanece aberta. [Evidência](EVIDENCIA-G7-2026-12-15.md).
- **WIN-01 a WIN-07 permanecem abertos.** Os hashes, ASAR, fuses e temas em Chromium foram conferidos nos candidatos do manifesto. A execução nativa isolada segue pendente. **SRC-01** foi reproduzido em checkout CRLF. [Evidência](EVIDENCIA-G7-2026-12-15.md).

## 15/12/2026 — reteste SRC-01

- **SRC-01 encerrado.** Correção `c21e1ff` aplicada como `ee6bdae`.
  Clone Windows com conversão CRLF ativa, Node 24.22.0, suítes FieldOps e
  Billable e regressão de bytes. 226 aprovados, zero falhas, um ignorado.
  [Evidência e hash do log](SRC-01-RETESTE-G7.md).
- Os testes nativos WIN-01 a WIN-07 e a revisão jurídica HB-02 seguem abertos.

## 16/12/2026 — execução nativa no Dell G7

- **WIN-01 reprovado.** FieldOps local da fonte 9993dc6 instalou, mas falhou
  ao abrir por nativeImage ausente. Gravidade alta.
- **WIN-02/03/04/05 parciais.** ChangeOrder e Billable abriram, gravaram,
  reabriram e exportaram backups. Temas e preferência persistente conferidos
  nesses dois. Instalação, remoção, reinstalação e atalhos dos três foram
  verificados. Escalas adicionais e FieldOps em execução seguem pendentes.
- **WIN-06/07 pendentes.** Candidatos locais sem assinatura. Reputação não
  confirmada e impressão do FieldOps bloqueada pela falha de abertura.

[Relatório com hashes e limites](NATIVO-G7-2026-12-16.md).

## 16/12/2026 — rodada 2 FieldOps

- **WIN-01, inicialização corrigida.** Fonte bbc4fd9 aplicada localmente. Instalação gráfica limpa e abertura pelo assistente e por reabertura aprovadas. Temas e PDF testados. [Evidências e limites](RODADA-2-G7-2026-12-16.md). Bandeja e impressão nativa seguem sem evidência.

## 16/12/2026 — rodada 3 FieldOps

[Relatório G7](RODADA-3-G7-2026-12-16.md). Abertura, impressão pelo diálogo, Ctrl+P, temas e reinstalação com persistência comprovados. PDF com margens escuras, gravidade baixa. Escalas adicionais e impressão física seguem sem evidência.

## 17/12/2026 — correções e testes G7

- **DEF-01 encerrado.** Fundo de impressão do FieldOps corrigido e verificado.
- **QA-02 encerrado.** Backup, restauração, anexo e cópia preventiva no FieldOps.
- **QA-03/04 encerrados.** Backups restaurados no Electron de produção de
  ChangeOrder e Billable. Billable encerrou sem processos residuais nas amostras.
- **QA-01/05/06/07/08 parciais.** Instalação silenciosa e fluxos no renderer
  passaram. Interface nativa do assistente, DPI real, bandeja, impressão por
  driver e reputação de distribuição seguem limitados conforme o backlog.
- **LEG-01/02 e REL-01 abertos.** Revisão profissional e decisão comercial
  continuam pendentes.

[Procedimentos, hashes e limites](RODADA-G7-2026-12-17.md).

## 17/12/2026 — rodada 8

Electron atualizado para 45.8.1. Os três setups passaram na extração, inicialização isolada e instalação silenciosa com remoção. As verificações gráficas da candidata atual seguem pendentes. [Resultados e hashes](RODADA-8-2026-12-17.md).

## 17/12/2026 — rodada 9

DPI nativo 125% e 150%, backup e restauração dos três produtos e impressão FieldOps pelo driver PDF aprovados nos cenários registrados. Escala restaurada a 100%. [Evidências](RODADA-9-2026-12-17.md).

## 17/12/2026 — rodada 15

[Assistentes gráficos](RODADA-15-2026-12-17.md) dos três setups atuais chegaram à conclusão. Remoções silenciosas verificadas. QA-05 e QA-08 permanecem parciais pelos limites registrados.
