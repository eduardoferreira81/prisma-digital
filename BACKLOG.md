# Prisma Digital — pendências de publicação

[Relatório consolidado](qa/reports/CONSOLIDADO-2026-12-18.md) e
[matriz de rastreabilidade](qa/reports/MATRIZ-RASTREABILIDADE-2026-12-18.md).

[Rodada 21 — assistentes gráficos](qa/windows-final/RODADA-21-2026-12-18.md) repetiu a instalação e remoção dos três candidatos. A abertura opcional permaneceu desmarcada para preservar os perfis.

Revalidação de 18/12/2026: [rodada 16](qa/windows-final/RODADA-16-2026-12-18.md),
[triagem editorial](qa/windows-final/RODADA-17-2026-12-18.md) e
[correspondência de fontes](qa/windows-final/RODADA-18-2026-12-18.md) e
[roteiro de instalação](qa/windows-final/RODADA-19-2026-12-18.md).
Os testes e a integridade passaram no escopo registrado. As decisões externas e
os cenários Windows parciais abaixo permanecem abertos.

Atualizado em 17/12/2026. Consulte a [rodada 15](qa/windows-final/RODADA-15-2026-12-17.md), a [rodada 14](qa/windows-final/RODADA-14-2026-12-17.md), a [rodada 13](qa/windows-final/RODADA-13-2026-12-17.md), a [rodada 12](qa/windows-final/RODADA-12-2026-12-17.md), a [rodada 11](qa/windows-final/RODADA-11-2026-12-17.md), a [rodada 10](qa/windows-final/RODADA-10-2026-12-17.md), a [rodada 9](qa/windows-final/RODADA-9-2026-12-17.md), a [rodada 8](qa/windows-final/RODADA-8-2026-12-17.md), a [rodada 7](qa/windows-final/RODADA-7-2026-12-17.md), a [rodada 6](qa/windows-final/RODADA-6-2026-12-17.md), a [rodada 5](qa/windows-final/RODADA-5-2026-12-17.md), a [rodada 4](qa/windows-final/RODADA-4-2026-12-17.md), o [relatório G7](qa/windows-final/RODADA-G7-2026-12-17.md)
e o [histórico](qa/windows-final/HISTORICO.md) para resultados e hashes.
As aprovações técnicas valem para os builds locais identificados no relatório.

## Pendências externas e decisão

| ID | Escopo | Trabalho | Critério de conclusão |
|---|---|---|---|
| LEG-01 | Handbook | Triagem documental Brasil e EUA concluída. | [Riscos e fontes](documentation/REVISAO-RISCOS-BR-EUA-2026-12-18.md) registrados. Titular deve decidir sobre riscos residuais de direitos, capa e similaridade. Sem parecer de advogado. |
| LEG-02 | Produtos | Triagem de marca, licenças, privacidade e oferta concluída no escopo documentado. | [Busca preliminar](documentation/BUSCA-MARCAS-2026-12-18.md) encontrou FIELDOPS ativo para software no Brasil e EUA. Nome alternativo CairnDispatch escolhido; [triagem e limites](documentation/RENOMEACAO-CAIRNDISPATCH-2026-12-18.md). [Minutas e checklist](documentation/CHECKLIST-COMERCIAL-PRIVACIDADE.md) preparados. Identificar vendedor, definir termos do checkout e registrar riscos. Outros países exigem análise própria. |
| QA-06 | Apps | Decidir assinatura dos instaladores. | Os três estão sem Authenticode. Nenhum certificado de assinatura foi encontrado no usuário local. Assinar com certificado autorizado e retestar hashes, ou registrar decisão do responsável sobre distribuição sem assinatura. SmartScreen depende de reputação e ambiente. |
| REL-01 | Todos | Decisão comercial por produto. | Registrar hashes finais, riscos aceitos e aprovação do responsável. Nenhuma publicação automática. |

A [revisão independente de marca](documentation/REVISAO-NAO-MARCAS-2026-12-18.md) registra uma correção editorial no aviso NSIS do FieldOps para o próximo build. O pacote congelado permanece intacto.

A candidata CairnDispatch exige instalação gráfica e abertura empacotada no Windows. Ver [renomeação](documentation/RENOMEACAO-CAIRNDISPATCH-2026-12-18.md).

## Verificações Windows ainda sem evidência completa

| ID | Trabalho | Critério de conclusão |
|---|---|---|
| QA-01 | FieldOps, bandeja | Janela e Tray nativos, menu, restauração e callback de saída passaram na rodada 8. Falta inspeção visual do ícone e clique no shell; a árvore de acessibilidade confirmou os itens do menu. |
| QA-05 | Capturas dos assistentes | Renderers atuais capturados e inspecionados em 100%, 125% e 150% nativos nas rodadas 8 e 9. Telas iniciais dos assistentes inspecionadas em 150%. Progresso e conclusão foram inspecionados na rodada 15 na escala da sessão, sem capturas persistidas. Progresso e conclusão em 150% seguem sem verificação. |
| QA-08 | Abertura opcional e reputação | Os três instaladores atuais passaram na instalação e remoção silenciosa e os ASARs iniciaram em perfis novos. Os assistentes gráficos atuais concluíram na rodada 15. A [rodada 22](qa/windows-final/RODADA-22-2026-12-18.md) conferiu os destinos e hashes dos EXEs; falta acionar os checkboxes em perfil isolado. Não houve aviso SmartScreen na sessão; reputação de distribuição segue não comprovada. |

Migração e reversão entre versões históricas foram dispensadas pelo proprietário.
Não repetir cenários aprovados sem mudança relevante de código ou pacote.

## Outros produtos e melhorias

- Maker: Excel pt-BR dos arquivos oficiais aprovado em MAK-01. A
  candidata local 1.0.1-rc.1
  reúne esses bytes e preserva a versão congelada 1.0. Excel Web e en-US
  são verificações adicionais caso esse suporte seja anunciado.
- Handbook: integridade técnica dos originais privados aprovada em HB-01.
- Refinamentos visuais adicionais do instalador são opcionais. Modern UI 2 já
  foi implementada.
- Pesquisa competitiva e funcionalidades futuras permanecem nos documentos
  de produto e no [portfólio](planning/PORTFOLIO.md). A captura opcional do
  Billable exige avaliação própria de consentimento e privacidade antes de oferta.

Ao concluir um item, registrar ID, commit, ambiente, hashes, procedimento,
resultado e referência de evidência sanitizada no histórico. Preservar versões
congeladas e arquivos privados fora do Git.
