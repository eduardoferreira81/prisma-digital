# Candidatas Windows da rodada Master · 16/12/2026

Estado: **compilação cruzada e inspeção estática**, sem execução dos instaladores.
A fonte do código é `08d1b37c190ffc35991c6874f3ca381eaad1d98b`; entre ela e
`d6e6c8d1ed904903abbb7e093ab53210c70eb9fb` só mudaram dois documentos.
O Billable foi recompilado de `1ed09d58c4ae05387b8fced625c9c92f56bf11c1` após a primeira compilação recusar o novo PNG. A correção incluiu somente o caminho exato na lista permitida, exigiu o PNG no empacotador e acrescentou um teste com o ativo real. Os outros apps não mudaram.
Não foram usadas instalações ou workspaces reais. Os binários das rodadas
anteriores e os produtos congelados não foram alterados.

Ambiente: Linux x64, Node 24.24.0, Electron 45.7.0 Windows x64,
electron-builder 26.18.0, toolset NSIS 1.2.1 (bundle 3.12), 7-Zip 25.01.
O ZIP oficial do Electron conferiu com o manifesto e com
`911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82`.
Dependências de build instaladas pelo lockfile de cada app via
`npm ci --ignore-scripts`. Scripts dos produtos compilam com
`npm run build:win` e `--publish never`.

O teste estático extrai o pacote sem executar o Setup e compara cada
arquivo do runtime com a respectiva versão do diretório de empacotamento;
o marcador é o único arquivo adicional na área de staging. A verificação
do empacotador confirma os fuses ASAR e o checksum do cabeçalho no recurso
PE. A inspeção dos recursos também compara os bytes dos dez frames do ICO
aprovado com o executável instalado e com o Setup. Cabeçalho e imagens
do assistente moderno estão presentes no pacote; a apresentação nativa
ainda precisa ser vista. Setup e app não têm Authenticode.

## Evidência por candidata

| Produto | Fonte | Setup (bytes) | Testes desktop | Setup SHA-256 | EXE do app SHA-256 | ASAR SHA-256 |
| --- | --- | ---: | ---: | --- | --- | --- |
| FieldOps 0.4.1 | `08d1b37` | 146,262,230 | 16 | `5ff676852deccc0ca78ca5b2c3ad0b834ec9da4bddd4448d892c8cfe1bc103f9` | `41cd34e112ed738d3d24022215030a00afdc72a5d40b2f7724db452d2040d86f` | `b81480bb0dc53ff1ac0a663b1f30f860dcfd3024acf8c02a5e4821ff96c77419` |
| ChangeOrder 1.1.1 | `08d1b37` | 108,608,590 | 6 | `e458fc5b40c4ca7ff692ce2ab700e44076585917080fb7bf416d1b3dec77ae08` | `c52eb4163485706fb0a86de973e0443a109234708288e2e1a4d1e9dbd8888b06` | `a80f024b612b138c7cc54aa588e6f6813ca40d7872820ae749e17301f3b2516c` |
| Billable 0.3.0 | `1ed09d5` | 108,541,329 | 6 | `78152d9cde97e0220fae94eca141a48fcafd305446556f4ef3b58010de6fca29` | `920798426c9ac8da981328e91b69b3bf9faaea1d27c38788ae875d485f1391ab` | `801a87e599f50a71a5bbef44a8a0e53d0e9d9db931764f4413fd2e494ced22f5` |

Os 28 testes desktop passaram. Os 22 arquivos por produto conferiram
com o payload empacotado. O SHA-256 não atesta identidade do publicador nem
prevê o comportamento do SmartScreen. Consulte também o
[duplo salvamento dos XLSX QA oficiais do Maker](../documentation/SPREADSHEET-INTEROPERABILITY.md#maker-profit-kit-10-official-qa-isolated-calc-double-save-16-december-2026).

## Homologação que continua pendente

Usar somente conta descartável ou VM isolada e conferir o SHA-256 do Setup
antes de abrir. Instalação, abertura optativa, atalhos, desinstalação,
reinstalação, temas/escala do Windows, recuperação com backup e os itens
próprios de cada produto continuam pendentes conforme o
[registro Master](MASTER-RELEASE-READINESS.md). Não usar perfis de produção,
mudar configurações globais, contornar SmartScreen ou publicar produtos.
