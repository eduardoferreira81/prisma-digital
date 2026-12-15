# ChangeOrder 1.1.1

Data: 14/12/2026. Commit de referência: `cd4862141f2fd37cea56437894bfe4c7df807241`.

Classificação: **BLOQUEADO para homologação integral**.

37 testes unitários passaram, 1 ignorado; 4 desktop passaram; 9 web passaram, 1 ignorado por falta de versão anterior. A tentativa inicial de instalação nativa não concluiu; repetição e migração pendentes.

Evidências: changeorder-browser-retest.txt e evidence/changeorder-1.1.1/. Consulte [a matriz completa](windows-validation.md) para procedimentos, limitações e suplementos históricos.

## Casos registrados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| CO-PKG-01 | Integridade e extração estática do ChangeOrder 1.1.1 | Conteúdo extraído idêntico ao stage | 38 arquivos e 324.834.916 bytes correspondem exatamente; x64; sem certificado | `changeorder-build-win-regression.txt`, `changeorder-extract.txt`; SHA-256 `4f99af807500a35b6f979604719bacd5758d1478a24623abd66cb804598f957a` | Aprovado estático | Média (assinatura ausente) |
| CO-INSTALL-01 | Executar `Prisma-ChangeOrder-1.1.1-Setup-x64.exe` (hash `4f99af807500a35b6f979604719bacd5758d1478a24623abd66cb804598f957a`) por CUA | Concluir instalação e exibir app/atalhos | Janela NSIS `Installing`, extração visível (18% em captura); depois janela desapareceu sem pasta `%USERPROFILE%\AppData\Local\Programs\Prisma ChangeOrder`. Processo do setup permaneceu sem janela/handle principal. App extraído foi iniciado, mas não expôs janela ao CUA; `launch_app` expirou e `list_windows` listou só FieldOps. | Screenshot transitório CUA; consulta de processo/pasta registrada nesta sessão (não há captura PNG arquivada) | Reprovado: instalação não confirmada; produto não acessível visualmente | Alta |
| CO-WEB-01 | Executar todos os testes de navegador ChangeOrder, exceto desktop | Fluxos e relatórios consistentes | 9 passaram, 0 falharam, 1 ignorado. Cobriu ordens, aprovações, histórico, catálogo, anexos, backup, offline, telas estreitas e PDFs. Migração 1.1.0 ignorada sem fonte anterior | changeorder-browser-retest.txt; evidence/changeorder-1.1.1/ | Aprovado nos 9; migração não executada | Média |

