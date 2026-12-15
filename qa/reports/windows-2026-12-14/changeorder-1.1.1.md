# ChangeOrder 1.1.1

Data: 14/12/2026. Commit de referência: `cd4862141f2fd37cea56437894bfe4c7df807241`.

Classificação: **BLOQUEADO para homologação integral**.

37 testes unitários passaram, 1 ignorado. Cinco desktop e nove web passaram. A desinstalação original deixou arquivos. O candidato corrigido passou em instalação limpa, reinstalação e desinstalação. Migração entre versões pendente.

Evidências: changeorder-browser-retest.txt, native-install-results.txt e evidence/changeorder-native-1.1.1/. Consulte [a matriz completa](windows-validation.md) para procedimentos, limitações e suplementos históricos.

## Casos registrados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| CO-PKG-01 | Integridade e extração estática do ChangeOrder 1.1.1 | Conteúdo extraído idêntico ao stage | 38 arquivos e 324.834.916 bytes correspondem exatamente; x64; sem certificado | `changeorder-build-win-regression.txt`, `changeorder-extract.txt`; SHA-256 `4f99af807500a35b6f979604719bacd5758d1478a24623abd66cb804598f957a` | Aprovado estático | Média (assinatura ausente) |
| CO-INSTALL-01 | Executar `Prisma-ChangeOrder-1.1.1-Setup-x64.exe` (hash `4f99af807500a35b6f979604719bacd5758d1478a24623abd66cb804598f957a`) por CUA | Concluir instalação e exibir app/atalhos | Janela NSIS `Installing`, extração visível (18% em captura); depois janela desapareceu sem pasta `%USERPROFILE%\AppData\Local\Programs\Prisma ChangeOrder`. Processo do setup permaneceu sem janela/handle principal. App extraído foi iniciado, mas não expôs janela ao CUA; `launch_app` expirou e `list_windows` listou só FieldOps. | Screenshot transitório CUA; consulta de processo/pasta registrada nesta sessão (não há captura PNG arquivada) | Reprovado: instalação não confirmada; produto não acessível visualmente | Alta |
| CO-WEB-01 | Executar todos os testes de navegador ChangeOrder, exceto desktop | Fluxos e relatórios consistentes | 9 passaram, 0 falharam, 1 ignorado. Cobriu ordens, aprovações, histórico, catálogo, anexos, backup, offline, telas estreitas e PDFs. Migração 1.1.0 ignorada sem fonte anterior | changeorder-browser-retest.txt; evidence/changeorder-1.1.1/ | Aprovado nos 9; migração não executada | Média |
| CO-NATIVE-01 | Abrir executável extraído, navegar por ordens, relatórios e configurações, criar cliente, projeto e ordem fictícios, fechar e reabrir | Aplicativo abre e conserva a ordem | Dashboard abriu, navegação e cadastro concluídos, ordem encontrada após reinício; encerramento retornou 0 | evidence/changeorder-native-1.1.1/overview.png, saved-order.png, after-restart.png e demais capturas | Aprovado no executável extraído | Informativo |
| CO-SETUP-02 | Instalar candidato original, abrir aplicativo instalado e criar ordem fictícia | Instalação registrada e ordem persistida | Instalação retornou 0, marcador, registro e atalhos presentes. Ordem recuperada após reinício. Encerramento final foi forçado pelo roteiro | native-install-results.txt e evidence/changeorder-native-1.1.1/ | Aprovado para instalação e persistência | Informativo |
| CO-UNINSTALL-02 | Desinstalar candidato original | Remover arquivos do programa, atalhos e registro | Retornou 0 e removeu registro e atalhos, mas deixou a pasta app com o marcador e executável. Dez verificações buscavam o marcador sem separador de diretório | native-install-results.txt e setup.nsi do commit anterior à correção | Reprovado | Alta |
| CO-FIX-01 | Corrigir separadores, executar testes desktop e compilar candidato QA | Testes passam e novo instalador compila | 5/5 passaram. Build concluído. SHA-256 do instalador corrigido F85B30B238F382C7FD5FFAF228E1DE45DB70CB7F524C179B903214A1899816E9 | changeorder-marker-fix-build.txt, commit 8946a0c | Aprovado para regressão | Informativo |
| CO-SETUP-03 | Reinstalar sobre a pasta residual QA, reinstalar novamente e desinstalar. Repetir instalação limpa e desinstalação | Marcador reconhecido, sem resíduos de programa, atalhos e registro | Duas reinstalações retornaram 0 sem pastas temporárias. Desinstalação e novo ciclo limpo passaram com marcador, registro e atalhos removidos | native-install-results.txt | Aprovado no candidato corrigido | Informativo |

