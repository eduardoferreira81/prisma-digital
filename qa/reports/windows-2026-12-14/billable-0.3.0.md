# Billable 0.3.0

Data: 14/12/2026. Commit de referência: `cd4862141f2fd37cea56437894bfe4c7df807241`.

Classificação: **REPROVADO**.

66 testes unitários passaram, 1 ignorado e 1 falhou por fixture ausente; 4 desktop e 10 web passaram. A tentativa inicial de instalação nativa não concluiu; repetição pendente.

Evidências: billable-browser-retest.txt e evidence/billable-0.3.0/. Consulte [a matriz completa](windows-validation.md) para procedimentos, limitações e suplementos históricos.

## Casos registrados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| BILL-PKG-01 | Integridade/extração estática do Billable 0.3.0 | Conteúdo extraído idêntico ao stage | 40 arquivos e 324.771.418 bytes correspondem exatamente; x64; sem certificado | `billable-package-static.txt`; SHA-256 `5bce7b3da36f903abe69c412c610cfc97d7f7b049c5a39d2ff2c03115716e225` | Aprovado estático | Média (assinatura ausente) |
| BILL-INSTALL-01 | Executar `Prisma-Billable-0.3.0-Setup-x64.exe` (hash `5bce7b3da36f903abe69c412c610cfc97d7f7b049c5a39d2ff2c03115716e225`) por CUA | Concluir instalação e exibir app/atalhos | Janela NSIS `Installing`, extração visível (48% em captura); depois janela desapareceu sem pasta `%USERPROFILE%\AppData\Local\Programs\Prisma Billable`. Processo do setup permaneceu sem janela/handle principal. App extraído foi iniciado, mas não expôs janela ao CUA; `launch_app` expirou e `list_windows` listou só FieldOps. | Screenshot transitório CUA; consulta de processo/pasta registrada nesta sessão (não há captura PNG arquivada) | Reprovado: instalação não confirmada; produto não acessível visualmente | Alta |
| BILL-WEB-01 | Executar testes de navegador Billable | Horas, timer, faturamento, recibos, importação, relatórios e backup consistentes | 10 passaram, 0 falharam, 0 ignorados. Incluiu PDF de 140 linhas/5 páginas, 12 modelos PDF, seis escalas, backup protegido e 100.000 linhas sintéticas | billable-browser-retest.txt; evidence/billable-0.3.0/ | Aprovado no renderizador web | Informativo |

