# Relatório parcial de preparação e validação Windows — Prisma Digital

**Data:** 14/12/2026 (America/Sao_Paulo)  
**Ambiente:** Dell G7 7588; Windows 10 Home Single Language 22H2, build 19045, x64.  
**Fonte auditada:** `eduardoferreira81/prisma-digital`, commit `cd4862141f2fd37cea56437894bfe4c7df807241`.  
**Escopo:** preparação, integridade, testes automatizados, compilação e inspeção estática. Esta edição não representa homologação de uso final: instalação, execução e a maioria dos testes manuais de GUI aguardam confirmação para executar os instaladores locais e uma tela de teste segura.

## Resumo do ambiente

| Item | Observação |
|---|---|
| Hardware | Dell G7 7588, Intel Core i7-8750H (6C/12T), 34,14 GB RAM, NVIDIA GTX 1060 + Intel UHD |
| Armazenamento | Aproximadamente 44,35 GB livres em C: no início da validação |
| Ferramentas | PowerShell 7.6.9 e Windows PowerShell, Python 3.13.1, Node 24.22.0/npm 11.19.1, Excel 2016 16.0.13628.20274, LibreOffice 24.8.3.1, Java 25.0.1, Git 2.46.2, 7-Zip 26.02 |
| Isolamento | Cópia de trabalho em `C:\PrismaDigital\QA\Work\prisma-digital-lf`, ramo `qa/windows-installer-path-fix`; evidência e relatórios em `C:\PrismaDigital\QA`. Nenhum pacote original foi modificado. |
| Segurança do host | Proteções globais não foram alteradas. `Get-MpComputerStatus` indisponível; estado do Defender não verificado por essa interface. |
| Suporte do SO | Windows 10 Home encerrou suporte regular em 14/10/2025; o Dell está em SO fora do suporte geral. Isso eleva o risco do ambiente para uma validação de segurança. |

## Versões e procedência

O repositório público não lista releases publicados na página [GitHub Releases](https://github.com/eduardoferreira81/prisma-digital/releases). A cópia recebida corresponde ao commit indicado acima; sem releases/tags e ativos oficiais não há base pública para confirmar que cada versão é a mais recente. Os números abaixo são os identificados no repositório, não uma afirmação de latest global:

- Prisma FieldOps 0.4.1 QA.
- Prisma ChangeOrder 1.1.1.
- Prisma Billable 0.3.0.
- The Small Contractor's Profit Handbook 0.4.1 (release candidate).
- Maker Profit Kit 1.0 e planilha auxiliar de preço/break-even.

SHA-256 de Electron 45.7.0 x64 conferido contra o manifesto oficial e o pin do build: `911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82`. Installers locais foram gerados a partir da cópia em QA e permanecem sem assinatura Authenticode. Não foram instalados/executados nesta etapa.

Auditoria de manifestos do repositório: 182 arquivos correspondem no caminho declarado; seis ativos correspondem ao hash, mas estão sob `Releases/0.4.1` em vez de no caminho listado; quatro entradas não foram encontradas (PDF de amostra privada, ZIP de auditoria, ZIP de adendo jurídico e documento de estoque); uma entrada README do FieldOps diverge do hash esperado. Total: 193 linhas/entradas consideradas. Detalhes em `C:\PrismaDigital\QA\Packages\sha256-manifest-audit.json`.

## Casos e resultados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| PREP-01 | Identificação de Windows e hardware por interfaces locais | Ambiente conhecido e documentado | Windows 10 22H2 build 19045 x64; Dell G7 7588 e recursos listados acima | este relatório; inventário local | Aprovado | Informativo |
| PREP-02 | Verificação de ferramentas de QA | PowerShell/Python/Excel e ferramentas de automação presentes | Ferramentas listadas presentes; Excel confirmado antes em uso visual. Estado do Defender não verificável via `Get-MpComputerStatus` | logs de preparação em `C:\PrismaDigital\QA\Reports` | Aprovado, com limitação Defender | Baixa |
| PREP-03 | Verificação de versão e release mais recente | Identificar release mais recente oficial | Nenhuma release publicada visível; só é possível identificar versões do commit-fonte | página GitHub Releases; inventário Git | Bloqueado | Média |`r`n| PREP-04 | Verificação das chaves de desinstalação, diretórios de instalação e atalhos exatos dos três produtos | Confirmar instalação limpa sem sobrescrever versão existente | Nenhuma chave, pasta de destino ou atalho dos três produtos estava presente para a conta de teste observada | consulta limitada a três chaves e caminhos de produto | Aprovado como pré-requisito | Informativo |
| INT-01 | Checagem de manifesto SHA-256 | Todos os ativos listados presentes e correspondentes | 182 correspondências no caminho; seis correspondências realocadas; quatro ausentes; um README divergente | `C:\PrismaDigital\QA\Packages\sha256-manifest-audit.json` | Reprovado | Média |
| FOPS-UNIT-01 | `node --test tests/*.test.mjs` na cópia LF limpa | Suíte sem falhas | 156/156 passaram | `C:\PrismaDigital\QA\Reports\fieldops-unit-node24.txt` | Aprovado | Informativo |
| FOPS-SETUP-01 | Compilação Windows do script de instalação original | Gerar instalador offline | NSIS não resolvia caminhos relativos de marker/payload/ícone. Corrigido em ramo QA isolado e testes de regressão adicionados; o pacote corrigido compilou | logs `fieldops-build-win-regression.txt`; testes `desktop/test/installer-paths.test.cjs` | Reprovado no original; corrigido em QA | Alta |
| FOPS-PKG-01 | Inspeção estática do instalador corrigido: integridade 7-Zip, extração, conteúdo, arquitetura e Electron fuses | Pacote íntegro, x64 e igual ao stage | Passou: 62 arquivos/325.131.201 bytes idênticos; Electron x64 e fuses com restrições verificadas. Instalador sem certificado Authenticode | `fieldops-package-static.txt`; SHA-256 `154d7c4b208240c0c36858dbfddb7274743854f6e1d0ca4cdc6fdee3cf1202fd` | Aprovado estático | Média (assinatura ausente) |
| APP-UNIT-01 | Suítes de ChangeOrder e Billable | Sem falhas | ChangeOrder: 37 passaram, 1 ignorado. Billable: 66 passaram, 1 ignorado e 1 falhou: fixture `from-billable-020.pbak` ausente | `changeorder-unit-node24.txt`; `billable-unit-node24.txt` | ChangeOrder aprovado; Billable reprovado | Média |
| DESKTOP-UNIT-01 | Testes desktop automatizados por produto | Sem falhas de regressão nos scripts de empacotamento | FieldOps 12/12, ChangeOrder 4/4, Billable 4/4 passaram, incluindo testes recém-adicionados para caminhos NSIS | `*-desktop-node24.txt` e `*-regression-node24.txt` | Aprovado | Informativo |
| CO-PKG-01 | Integridade e extração estática do ChangeOrder 1.1.1 | Conteúdo extraído idêntico ao stage | 38 arquivos e 324.834.916 bytes correspondem exatamente; x64; sem certificado | `changeorder-build-win-regression.txt`, `changeorder-extract.txt`; SHA-256 `4f99af807500a35b6f979604719bacd5758d1478a24623abd66cb804598f957a` | Aprovado estático | Média (assinatura ausente) |
| BILL-PKG-01 | Integridade/extração estática do Billable 0.3.0 | Conteúdo extraído idêntico ao stage | 40 arquivos e 324.771.418 bytes correspondem exatamente; x64; sem certificado | `billable-package-static.txt`; SHA-256 `5bce7b3da36f903abe69c412c610cfc97d7f7b049c5a39d2ff2c03115716e225` | Aprovado estático | Média (assinatura ausente) |
| HANDBOOK-UNIT-01 | Unittest Python 3.13, UTF-8 ativado no processo QA | Casos do pacote sem falhas | 57/57 passaram com `PYTHONUTF8=1`; execução padrão anterior falhou por decodificação CP1252 em fontes UTF-8 | `handbook-tests-python313-utf8.txt`; `handbook-tests-python313.txt` | Aprovado com configuração; reprodutibilidade padrão reprovada | Baixa |
| XLSX-STATIC-01 | Auditoria OOXML de 5 arquivos Excel | Fórmulas sem erros, macros ou links externos suspeitos | 322 fórmulas em cada workbook Handbook; 3.436 em cada Maker demo/clean; 14 na auxiliar. Sem erros em fórmulas, macros, links externos ou folhas ocultas | `workbook-static-audit.json` | Aprovado estático | Informativo |`r`n| SEC-DEPS-01 | `npm audit` em dependências instaladas e runtime production-only | Sem advisories de dependências | Cada lockfile reportou 12 vulnerabilidades em dependências de build/desenvolvimento (11 moderadas, 1 alta, 0 críticas); `npm audit --omit=dev` reportou 0 vulnerabilidades em produção nos três apps | `*-npm-audit.json`; `*-npm-audit-production.json` em `C:\PrismaDigital\QA\Reports` | Reprovado no grafo completo; aprovado em produção | Média (alta no grafo de build) |
| XLSX-EXCEL-01 | Abrir cópia Demo Handbook no Excel 2016 | Renderizar cálculos de exemplo | A captura mostra overhead mensal US$ 6.000, 200 h produtivas, US$ 30/h, margem 40%, break-even US$ 15.000 | [`evidence/handbook-demo-excel.png`](evidence/handbook-demo-excel.png); metadados na mesma pasta | Aprovado parcial | Informativo |
| PUB-STATIC-01 | Inspecionar PDF e estrutura EPUB Handbook 0.4.1 | PDF legível sem corrupção; EPUB ZIP íntegro com OPF e navegação | PDF abre estruturalmente: 149 páginas, 209 links, sem criptografia; EPUB íntegro, 95 membros, OPF, nav.xhtml e toc.ncx. Primeira página é capa ilustrada sem texto extraível (visível no render). Leitura profissional em leitor ainda não verificada | `publication-static-check.json`; `handbook-p1-preview.png` | Aprovado estrutural; bloqueado visual em leitor | Baixa |
| SEC-OS-01 | Avaliar suporte geral do SO | SO em suporte | Windows 10 Home fora de suporte geral desde 14/10/2025 | [ciclo de vida Microsoft](https://learn.microsoft.com/en-us/lifecycle/products/windows-10-home-and-pro) | Reprovado como requisito de segurança do ambiente | Alta |
| GUI-FOPS-* | Instalação limpa/abertura/fechamento/escala/offline/Demo/Live, CRUD, agenda, financeiro, estoque, anexos, impressão/exportação, backup/restauração, persistência, atualização/reversão, erros, desempenho, privacidade | Evidência visual ou verificável para cada cenário | Não executados. A sessão visível exibia sessões remotas corporativas ativas; interação foi interrompida para não tocar nessas janelas. Instalação/executável local sem assinatura aguarda confirmação explícita de ação no computador | Sem evidência ainda | Bloqueado | Não avaliada |
| GUI-CO-* / GUI-BILL-* | Instalação e execução dos instaladores auxiliares no Dell | Evidência visual dos fluxos | Não executados; mesma barreira de execução local e tela ocupada | Sem evidência ainda | Bloqueado | Não avaliada |
| XLSX-MAKER-UI-* | Abrir no Excel as cópias Demo/Clean Maker e validar cenários com valores esperados | Cálculos demonstráveis na GUI do Excel | Auditoria estática passou; cenários interativos e screenshot não executados nesta sessão | Sem evidência ainda | Bloqueado | Não avaliada |

## Defeitos e riscos encontrados

1. **Alta — build Windows do FieldOps original falha no instalador NSIS:** caminhos para marker e payload eram relativos ao arquivo `.nsi`, não à raiz do produto. Corrigido somente na cópia/ramo `qa/windows-installer-path-fix`; nenhuma alteração em `main`.
2. **Média — fixture ausente no Billable:** teste protegido referencia `products/billable/tests/fixtures/from-billable-020.pbak`, que não está presente. Não inventado nem substituído.
3. **Média — ativos do Handbook ausentes do commit de origem:** três anexos esperados no manifesto de release não estão no repositório; quatro planilhas/PDFs listados em caminhos raiz aparecem sob `Releases/0.4.1` com hashes compatíveis.
4. **Média — manifest do FieldOps:** hash declarado para `README.md` diverge. Documento de capacidade/estoque declarado não foi localizado.
5. **Média — instaladores sem assinatura Authenticode:** compilados da cópia oficial do código; essa evidência não substitui assinatura e reputação de distribuição.
6. **Alta — SO fora do suporte regular:** Windows 10 Home 22H2 no equipamento. Nenhuma proteção foi desativada.
7. **Baixa — ambiente default dos testes Python:** é necessário habilitar UTF-8 no processo para a suíte ler fontes UTF-8 no Windows; padrão CP1252 produziu erros antes da execução completa.
8. **Bloqueio de teste:** sessões de trabalho corporativas estavam abertas na tela capturada. Nenhuma ação foi feita sobre Teams, navegador, remote desktop ou arquivos pessoais.

## Próximos passos pendentes

- Confirmar autorização imediata para executar os instaladores gerados em QA e os aplicativos de teste.
- Repetir a parte visual em bloco contínuo e seguro, com somente as janelas de QA ativas; se sessões corporativas precisarem permanecer na tela, manter os testes de GUI bloqueados.
- Com a autorização, coletar evidência de instalação/uso/desinstalação do FieldOps em conta de teste local, e de abertura interativa das planilhas, sem dados reais.
- Atualizar esta matriz caso os bloqueios sejam resolvidos. Nenhum teste bloqueado deve ser interpretado como aprovado.


