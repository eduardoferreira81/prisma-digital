# Prisma Billable 0.2.0 | Evidências antes da auditoria

**Resultado de laboratório: 59 aprovados, 0 reprovados e 0 ignorados.** Este não é o resultado da auditoria independente da 0.2.0. A versão não tem aprovação comercial.

## Ambiente e reprodução

Linux x64, Node v24.24.0 e Chromium Headless Shell 159.0.8154.59, AMD EPYC 9V74, 9 lógicos e 9.967 MiB visíveis ao teste. Dados exclusivamente sintéticos. Sem conta, conexão externa ou alteração de segurança do usuário. As medições são desta execução, não SLA. Para repetir, configure caminhos `PLAYWRIGHT_MODULE` e `CHROME_EXECUTABLE`, e `EVIDENCE_DIR` para gravar as evidências, e execute a partir da raiz:

    node --test --test-concurrency=1 tests/*.test.mjs tests/*.e2e.cjs desktop/test/*.test.cjs
    node tests/import-scale.mjs

Veja logs completos em `evidence/qa.txt` e `evidence/scale-node.json`.

## O que foi confirmado

- **Fluxo com dados locais reais no Chromium:** demo isolada, favoritos, pausa/retomada, revisão depois de reabertura da página, histórico de tarifas, criação de cobrança, recebimento parcial, reversão, recibo de despesa, CSV e restauração em perfil limpo. Navegação já carregada continuou ao desligar a conexão, sem pedidos a serviços externos. Não equivale a iniciar o desktop Windows sem rede.
- **Calendário:** criação por grade e teclado, arrasto e persistência em IndexedDB após recarga, redimensionamento, avisos de sobreposição, integridade de duração/tarifa, registro bloqueado e layout estreito. Modelo com 100 mil intervalos sintéticos e recorte de DST, dias de 23/25 h e dia civil inexistente. A parte incerta de um intervalo nunca é fabricada.
- **Financeiro:** A = US$ 1.000 produzido, US$ 360 custo, US$ 640 resultado, US$ 83,33/h e 64%; B = −US$ 300, −30%, US$ 25/h; C = US$ 300 recebidos e US$ 700 a receber. Cobrança e correção, alocação sem duplicação, precisão, desconhecidos, diferença entre custo zero e ausente. Fronteiras UTC−3/−8/+10, DST e preservação de snapshots ao mudar o fuso. Reduzir período não reduz o orçamento acumulado.
- **Telas:** 1280×720, 1366×768, 1920×1080, 1366×768 com viewport CSS equivalente a escala 125%/150%, e 390×830. As dez áreas passaram sem transbordar a página. Teste também verificou valor monetário de 12 dígitos, nomes extensos e colunas numéricas sem quebra. Escala simulada no navegador, não DPI físico do Windows. Fotos reais das dez áreas e detalhes em `evidence/`. Testes de teclado em controles de calendário; não houve teste com todas as tecnologias assistivas.
- **PDF/CSV:** 12 relatórios internos + 12 cópias de cliente, documento vazio legítimo de uma página, e timesheet com 140 registros em cinco páginas, sem página vazia e com cabeçalhos repetidos. Valores, privacidade, diagramação, logotipo e datas verificados. Modelos renderizados e inspecionados; veja `PDF-QA-020.md`. Não confundir PDF de Chromium com diálogo nativo de salvar.
- **Backup:** restauração de .pbak produzido pela 0.1.0 congelada, anexo byte a byte, integridade transacional, conflito de revisão, rejeição de metadados/arquivo alterados, truncamento e arquivo estrangeiro. Falta de espaço foi injetada na gravação IndexedDB e a revisão/anexo anteriores permaneceram intactos. O ensaio não encheu um volume Windows.
- **Volume:** IndexedDB de 100 mil registros (sem perda, 100 linhas renderizadas), ~1.131 ms validação e gravação, ~1.123 ms reabertura/agregação, ~236 ms até a primeira página da tabela. CSV → 100 mil → .pbak → restauração manteve IDs e valores (32.100.685 bytes no backup desse cenário; ~1.585 ms restauração em Node; RSS ~806 MiB).
- **Energia:** teste de domínio simula mudança do sinal nativo mesmo com relógios civil e monotônico avançando juntos. Congela no último ponto confirmado, pede revisão e não atribui tempo incerto. Não houve observação física de suspensão, hibernação ou notificações.

## O que ainda não foi executado

Instalação Windows, eventual aviso SmartScreen, inicialização/instância única/atalhos no Windows, comportamento de energia real, DPI nativo, salvar PDF nativo, upgrade 0.1.0 → 0.2.0 em perfil Windows, desinstalação e falta de espaço física. Estão no roteiro W01–W11. A inspeção do instalador (hash, PE, código e recursos extraídos) fica em `evidence/installer.txt`. Sem sessão pareada autenticada dos concorrentes; comparação por documentação oficial x ensaios do Billable. Sem amostras reais representativas de exportações de terceiros, sem presets anunciados. Não houve despesas nem publicação.
