# Prisma Digital: gate final de Windows e temas — 15/12/2026

**Decisão: não distribuir as novas candidatas ainda.** Este relatório separa
a homologação anterior do Dell G7 (base `5349250`, hashes próprios do G7)
dos novos arquivos QA deste lote. Os binários comerciais e versões congeladas
não foram alterados; não houve publicação nem compra.

| Produto | Evidência no novo lote | Decisão |
|---|---|---|
| FieldOps | Temas Claro, Escuro e Sistema: 21 telas nos dois temas explícitos, troca imediata, preferência persistida, acompanhamento do sistema e 12 pares de contraste por tema em Chromium. 162 testes do recorte + teste visual; 15 testes desktop repetidos após alterar ASAR. Web agora dentro do ASAR. | **Bloqueado para distribuição:** confirmar no G7 o executável exato, a abertura e a persistência nativas, tray, PDF e desinstalação do novo pacote. |
| ChangeOrder | 43 Node passaram, 2 condicionais não executados nessa rodada. Tema comprovado em 6 telas, tema Sistema, troca ao vivo e reabertura do navegador; 12 capturas. O verificador confirmou integridade ASAR e os arquivos web protegidos. Uma primeira tentativa de abrir Chromium falhou no ambiente; em rodada isolada passaram o cenário geral do app e a suíte de PDF (seis relatórios, 96 linhas/10 páginas, fotos e layout mobile). | **Bloqueado para distribuição:** confirmar o novo hash no Windows, incluindo início, persistência e exportação. |
| Billable | 84 verificações distintas passaram, incluindo armazenamento, backup histórico, PDF e temas em 10 telas. Seis verificações afetadas repetidas após a sincronização do tema nativo com o Electron. Verificador confirmou ASAR, fuses e os arquivos web protegidos. | **Bloqueado para distribuição:** confirmar o novo hash no Windows, incluindo reabertura, persistência e exportação. |
| Maker Profit Kit | Gerador oficial intacto executado com `@oai/artifact-tool` 2.8.244. Clean/Demo oficiais; SHA-256 no manifesto do gate. Dez asserções no Demo exportado passaram (datas de um dígito, vazios, flags, duplicidade, estoque, totais). A divergência de flags não se reproduziu com essa dependência. | **Bloqueado para substituir o congelado:** confirmar esses mesmos dois arquivos no Excel pt-BR. O Excel do G7 só homologou as cópias anteriores/diagnósticas. |
| Handbook 0.4.1 | Os três originais privados já foram conferidos por SHA-256 separadamente. A máquina do homologador não os localizou; não há validação do G7 desses arquivos. | **Bloqueado para distribuição:** revisão jurídica profissional pendente. |

## O que o G7 comprovou no lote anterior

- Os três aplicativos abriram e fecharam em cópias isoladas. Houve observação nativa a 125%, sem screenshot nativo salvo. As capturas de 100% a 200% eram escala simulada no Chromium.
- Instalação, reinstalação e desinstalação silenciosas passaram nos executáveis independentes do G7. Isso não prova o assistente gráfico nem uma atualização entre versões. Migração histórica dispensada pelo proprietário; não repetir por padrão.
- O FieldOps exportou um PDF fictício de uma página e duas ordens pelo diálogo Salvar. Impressora/diálogo nativo de impressão ainda não testados.
- Assistente gráfico, atalhos/abertura opcional em cada cenário, SmartScreen e escalas nativas de 100%, 125% e 150% do **novo assistente** permanecem sem comprovação. Os binários não têm assinatura Authenticode. Manter SmartScreen e antivírus ativos; não modificar as configurações globais.

## Como evitar selecionar o FieldOps errado

A evidência descreve um acionamento da instalação existente, que alterou
horários de sete arquivos de cache, sem evidência de alteração das
workspaces. O outro incidente não tem traço de processo/binário suficiente
nos documentos recebidos. Não reabrir nem alterar a instalação existente
para investigar. O novo roteiro usa conta descartável, caminho absoluto
instalado, versão e SHA-256 do executável e do ASAR, verifica PID e janela,
e só aceita o namespace QA. Não usar atalho nem mecanismo de descoberta
para iniciar o primeiro teste. O script é fornecido para o G7, não executado
em Windows neste ambiente.

## Roteiro mínimo para o novo lote

1. Validar os SHA-256 antes de instalar. Testar em perfis descartáveis
   separados por aplicativo; o lançador do FieldOps nunca altera dados.
2. Em cada tema, abrir painel, listas, formulários, relatórios, seletor e
   diálogos, checar legibilidade e alternância sem reinício. Reiniciar e
   confirmar a preferência; no modo Sistema observar mudança apenas em
   ambiente já preparado para a preferência do Windows. Manter exportação
   PDF no tema de impressão e conferir o arquivo gerado.
3. Capturar assistente e desinstalador, validar atalhos, abertura opcional
   e reinstalação. Conferir 100%, 125% e 150% em ambientes com essas escalas
   já preparadas, sem alterar DPI global. Registrar SmartScreen como
   observado (se não apareceu, não inferir reputação nem assinatura).
4. Para Maker, abrir o par de XLSX QA oficiais identificado no manifesto e conferir abas reais e
   recálculo: período preenchido e vazio, datas de um dígito, duplicado,
   estoque negativo e resumo Demo 80/110/190; Clean sem lançamentos, total
   zero. Não substituir o congelado. Não repetir migração histórica
   dispensada para os apps.

## Integridade dos novos instaladores

Os três instaladores passaram no teste do contêiner e na extração. Em cada um, 22 arquivos do payload foram comparados byte a byte por SHA-256 com a árvore usada para empacotar. O recurso de integridade de ASAR e os fuses do PE conferiram; nenhum pacote ficou com os arquivos web soltos. Não houve execução nativa destes três binários.

```text

Payloads conferidos por extração do instalador (verificação estática, não execução):
{"productExe": "Prisma FieldOps 0.4.1 QA.exe", "verifiedPayloadFiles": 22, "appExeSha256": "2cd3a4cb9bf2b831cd0deeacf862ebfb17b72057e5faa776cd7c8568340265aa", "appAsarSha256": "43e2254c7e2618335bb2546dff5b5b37be0d581dc18ca4859214883f86fe29d5", "externalWeb": false}
{"productExe": "Prisma ChangeOrder.exe", "verifiedPayloadFiles": 22, "appExeSha256": "a297a23c9591c50967f1f9c60b2196742e7553990a4a89c9a1992742696e4357", "appAsarSha256": "1331bde1019e4c92edfb6f61e652bf0c97b77a011e83777c3a9f9bce787e0c6d", "externalWeb": false}
{"productExe": "Prisma Billable.exe", "verifiedPayloadFiles": 22, "appExeSha256": "ad5763c9dd23a49d0816317e06c0bdb6e9540ae8c4513ab182e19d3a3d82c6ff", "appAsarSha256": "93d329caf3939f53661f2fa3b59a65a89854f6be135579a4e8fc9eb9aaaab5d7", "externalWeb": false}

Cabeçalhos ASAR e fuses conferidos no recurso PE (não é assinatura Authenticode):
fieldops: {"headerSHA256":"062ad984ed3d8493667f53431591e9cb1afa4cf8140f911de75753eb534a6e36","fuses":{"0":48,"1":48,"2":48,"3":48,"4":49,"5":49,"6":48,"7":48,"8":49,"version":"1"}}
changeorder: {"headerSHA256":"1de9fdc09c58bd83b671dfe17ad9316560c784b08225b41928a82d5487656706","fuses":{"0":48,"1":48,"2":48,"3":48,"4":49,"5":49,"6":48,"7":48,"8":49,"version":"1"}}
billable: {"headerSHA256":"f3d52dff312104bc3071283ca4e3cbc2b17364410fb7179e3a4e20efbedd589c","fuses":{"0":48,"1":48,"2":48,"3":48,"4":49,"5":49,"6":48,"7":48,"8":49,"version":"1"}}
```

O código das candidatas deste relatório corresponde à revisão de teste local com a proteção web do FieldOps. Consulte o histórico Git do ramo e o [manifesto de SHA-256](SHA256-CANDIDATAS.txt) para identificar o lote. A documentação posterior não altera esses artefatos.
