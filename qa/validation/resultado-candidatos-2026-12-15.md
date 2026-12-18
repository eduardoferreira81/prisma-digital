# Candidatos locais para revalidação independente — 15/12/2026

Base: `f49c4778dc36800e5a2efd252226ac2c11492510`, sem alteração da main,
dos ramos originais, dos produtos congelados ou de perfis Live. Os três
relatórios de `revalidation-f49c477` indicados para o Dell G7 não estavam
acessíveis neste ambiente. A auditoria partiu da base indicada, dos relatórios
versionados e dos originais que puderam ser conferidos. Não transfira resultados
de um binário anterior para um hash novo.

| Produto | Classificação | Resultado observado |
| --- | --- | --- |
| FieldOps 0.4.1 QA | BLOQUEADO para homologação Windows | 158 testes de produto + 13 desktop + 7 Chromium passaram; inclui seis cenários de dados/migração e edição de clientes e catálogo. Versão histórica 0.4.0 autenticada; atualização física e rollback do instalador não executados. |
| ChangeOrder 1.1.1 | BLOQUEADO para homologação Windows | 39 testes de produto + 6 desktop + 10 Chromium passaram. O workspace e o backup reais da versão histórica 1.1.0 foram exercitados no Chromium com persistência de ordens, anexo e histórico. Instalação, atualização e rollback Windows não executados. |
| Billable 0.3.0 | BLOQUEADO para homologação Windows | 68 testes de produto + 5 desktop + 10 Chromium passaram, incluindo o cenário PDF de 140 linhas rerodado com o diretório de evidências. O fixture original da 0.2.0 foi conferido; o parser recuperou US$ 30 e o conteúdo literal do anexo. O Chromium também verificou persistência de IndexedDB, restauração e funcionamento offline da aplicação web; não equivale ao instalador nativo. |
| Maker Profit Kit 1.0 | APROVADO COM RESSALVAS | Gerador oficial com Node 24.24.0 e `@oai/artifact-tool` 2.8.244; 1 teste da fórmula ISO aprovado. Clean/Demo regenerados, reabertos, semanticamente equivalentes aos XLSX QA anteriores: mesmas células, valores, estilos e destinos; diferem IDs internos OOXML. Demo: 80/110/190, margem 38% e 25 unidades. Clean: totais zerados e datas abertas. Arquivos congelados preservados; nenhuma validação dos novos hashes em Excel pt-BR/en-US. |
| Handbook 0.4.1 | APROVADO COM RESSALVAS | Três anexos privados recuperados e verificados. SHA-256 dos ZIPs e amostra e 203 membros do ZIP de auditoria e 155 do adendo jurídico conferidos, com cinco binários compartilhados idênticos e amostra PDF de 13 páginas. Não publicados. Revisão jurídica profissional sem comprovação. |

## Instalação e segurança

O assistente usa a apresentação [NSIS Modern UI 2](https://nsis.sourceforge.io/Docs/Modern%20UI%202/Readme.html):
marca oficial, boas-vindas, progresso com detalhes sob demanda, conclusão com
abertura opcional e desinstalador consistente. Escopo atual por usuário,
marcadores, staging, rollback, atalhos, registro e preservação de dados
mantidos. O NSIS compilou três páginas de instalação e três de desinstalação
por produto. Não há alteração na lógica comercial, no Electron ou no
isolamento. Diagnóstico de DPI e capturas do assistente/desinstalador não
foram executados sem Windows. Não são mockups nem imagens reaproveitadas.

A [auditoria](seguranca-build-prisma.md) caiu de 14 nós avisados (4 altos e
10 moderados) para zero por produto. A alteração de `tar`, `glob` e
`minimatch` é na cadeia de compilação. Zero em `npm audit --omit=dev` não
audita as CVEs do navegador/Node embutidos ou do sistema. Binários sem
Authenticode; disponibilidade de certificado autorizado não confirmada.
Nenhum certificado comprado, criado ou usado. Nada publicado comercialmente.

A montagem dos EXEs Windows x64 foi feita **no Linux**, com NSIS 3.12 e o ZIP
Electron oficial 45.7.0 verificado. Isto comprova compilação e estrutura, não
execução no Windows. Use o [roteiro do Dell](homologacao-atualizacao-e-reversao.md)
e o [verificador de ZIPs históricos](Verify-HistoricalPackages.ps1) antes de
executar. FieldOps 0.4.0 foi identificado por SHA de fonte completo
`707c9ec34efd858307841f5597655c2b712c3c48b7f40b08efe974fa79a591b7`, corrigindo
a transcrição incompleta no relatório antigo sem sobrescrevê-lo.

## Entrega privada e integridade

O manifesto abaixo se refere aos **novos candidatos QA**. Binários e planilhas
não foram adicionados ao repositório público. Compare o SHA-256 no Dell antes
de instalar ou abrir. O histórico nem os originais foram substituídos.

A extração com [7-Zip oficial](https://www.7-zip.org/download.html) 26.06
comparou por SHA-256 todos os arquivos de runtime com o estágio: 40 Billable,
38 ChangeOrder e 62 FieldOps. A conferência verificou os marcadores, bitmap
de boas-vindas, cabeçalho, PE x86 do assistente e PE x64 do aplicativo. Os
`app.asar` não continham as dependências de build. A leitura estática dos
fuses confirmou `RunAsNode`, `NODE_OPTIONS`, inspeção Node e privilégios de
`file:` desativados, e carregamento obrigatório por ASAR nos três. O fuse de
verificação embutida do ASAR permanece habilitado no FieldOps; Billable e
ChangeOrder não o configuravam na base e o candidato mantém esse estado.
Reavaliar a adoção nos dois em trabalho separado com prova de inicialização
nativa. A verificação de fuses não equivale a testar a segurança em execução.

```text
a0dc8d091d6783425d1165a60c1953fd3550b217e84171c22f2a3e69fc7eb212  Prisma-Billable-0.3.0-QA-20261215-unsigned-x64.exe
f3502e70d68b6c83a1fc38112f3fe5b59b2a364782072a0d55299fcd151e99c9  Prisma-ChangeOrder-1.1.1-QA-20261215-unsigned-x64.exe
0f54552594b32d9388b2fe584353cab18581a85ed80983ecdeb558844618ca50  Prisma-FieldOps-0.4.1-QA-20261215-unsigned-x64.exe
1c5c16faec4c4e5d0e4fa78b2191fa3367b0406abb59f7a564376d7bf550790f  Prisma-Maker-Profit-Kit-Demo.xlsx
67c5282990fe06c55ce68451e87cbe2876ed496a424b8ef975e604abdd11ba5b  Prisma-Maker-Profit-Kit.xlsx
```
