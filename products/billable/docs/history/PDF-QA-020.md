# Relatórios PDF · Validação do Billable 0.2.0

## Defeitos reproduzidos na referência 0.1.0

- O relatório de rentabilidade para o cliente exibia quatro textos literais `null`. Elementos opcionais eram repassados diretamente a `replaceChildren`, que os converteu em texto.
- O mesmo PDF tinha duas páginas, com a segunda vazia. A altura mínima da estrutura de tela continuava ativa na mídia de impressão, excedendo a altura útil da folha A4.
- A visão de rentabilidade por cliente, quando filtrada apenas por um projeto, incluía nomes de clientes alheios àquele projeto. A nova regressão verifica tanto o PDF quanto o CSV.
- Faixas de dias são agora civis no fuso do workspace. A folha semanal distribui o tempo real entre semanas, sem inventar horários de entradas por duração. Nas origens de cobrança, um recorte parcial usa os mesmos offsets e centavos acumulados do cálculo financeiro.

## Verificações executadas

Chromium Headless Shell 159, Linux, Poppler. Doze modelos internos, doze cópias para clientes e um workspace vazio: todos com uma página, texto não vazio, personalização sintética quando fornecida, sem textos opcionais literais `null` ou `undefined`. A4 paisagem para Billing Statement e Receivables Report; A4 retrato para os demais. A extração verifica `$123.25` cobrados, `$50.00` recebidos e `$73.25` pendentes, além da apresentação íntegra de `$59,999,999.98` em um cenário de estresse. O PDF de 140 linhas teve cinco páginas, sem página vazia, cabeçalhos repetidos e primeiro/último registro presentes. O texto extraído ficou dentro dos limites da página nos 26 arquivos. As grades dos PDFs foram renderizadas e inspecionadas visualmente; as linhas alternadas foram reajustadas para fundo claro e texto escuro e a regressão verifica o contraste resultante.

Não são testes nativos de impressão ou de salvamento do Windows. A paginação final pode variar conforme firmware/driver de impressoras físicas. A apresentação em Markdown ou PDF de textos intencionalmente inseridos pelo comprador não os apaga nem invalida.

Reprodução, com dependências locais e usando o aplicativo de fato:

```sh
CHROME_EXECUTABLE=/path/to/chrome-headless-shell \
PLAYWRIGHT_MODULE=/path/to/playwright \
PDF_EVIDENCE_DIR="$PWD/out/pdf-qa" \
node --test tests/pdf-layout.e2e.cjs

CHROME_EXECUTABLE=/path/to/chrome-headless-shell \
PLAYWRIGHT_MODULE=/path/to/playwright \
EVIDENCE_DIR="$PWD/out/pdf-qa" \
node --test --test-name-pattern='Billable report PDF' tests/billable-app.e2e.cjs
```
