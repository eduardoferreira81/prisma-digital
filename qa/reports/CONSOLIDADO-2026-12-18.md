# Prisma Digital — relatório consolidado de homologação

Esta é a ramificação pública de documentação QA. Os fontes e binários dos candidatos permanecem no checkout de trabalho; os resultados se referem aos hashes do manifesto, não aos binários de main. A reprodução integral exige esses candidatos locais.

## 1. Resumo executivo

Referência deste consolidado `3d6016e`, em 18/12/2026, Dell G7 Windows 10
22H2 x64. Os resultados históricos pertencem aos hashes e versões indicados em
cada rodada. Os candidatos Windows atuais estão identificados no
[manifesto da rodada 10](../windows-final/evidence/round10/build-manifest.json).
Nenhum produto foi publicado por esta validação.

| Produto | Classificação técnica | Limitação para liberação |
|---|---|---|
| FieldOps 0.4.1 QA | Aprovado com ressalvas | Instalação gráfica e fluxos exercitados; bandeja, DPI do assistente e abertura opcional parciais. |
| ChangeOrder 1.1.1 | Aprovado com ressalvas | Instalação e fluxos testados; abertura opcional do candidato atual em perfil isolado pendente. |
| Billable 0.3.0 | Aprovado com ressalvas | Instalação e fluxos testados; abertura opcional do candidato atual em perfil isolado pendente. |
| Handbook 0.4.1 | Aprovado com ressalvas técnicas | Integridade e testes editoriais disponíveis; revisão jurídica profissional e provas físicas pendentes. |
| Maker 1.0.1-rc.1 | Aprovado com ressalvas | Arquivos corrigidos verificados em Excel pt-BR; en-US e Excel Web não testados. |

Assinatura, parecer jurídico e decisão comercial permanecem no [backlog](../../BACKLOG.md).
A ausência de aviso SmartScreen nesta sessão não comprova reputação de distribuição.

## 2. Inventário

O [portfólio](../../planning/PORTFOLIO.md) registra 23 entradas. Classificação
por natureza, sem presumir implementação de itens planejados:

| Classe | Entradas |
|---|---|
| Aplicativos testáveis | FieldOps, ChangeOrder, Billable |
| Livro/publicação | The Small Contractor's Profit Handbook |
| Planilha/ferramenta financeira | Maker Profit Kit |
| Livro planejado | The Small Service Business Playbook |
| Biblioteca compartilhada em desenvolvimento | Prisma Core |
| Projeto planejado | Prisma Gaming / guia de jogo |
| Publicações planejadas | Dracula, Frankenstein, Sherlock Holmes, Zorro, John Carter, Alice in Wonderland, The Invisible Man, Dr. Jekyll and Mr. Hyde, The Phantom of the Opera, The Three Musketeers, Shōjo, Josei, romance vertical original |
| Documentação institucional | Midnight Premium e operações comerciais/promocionais, em desenvolvimento |

## 3. Testes automatizados

A [rodada 16](../windows-final/RODADA-16-2026-12-18.md) registra 161 testes de
domínio FieldOps, 16/6/5 testes desktop e 58 + 21 testes separados do Handbook.
As suítes de navegador e seus retestes estão na
[rodada 11](../windows-final/RODADA-11-2026-12-17.md), com
[resultados por caso](../windows-final/evidence/round11/runs.json).
Não somar tentativas repetidas. O caso de migração histórica dispensado não é aprovado.

## 4. Testes manuais e de interface

Os assistentes atuais concluíram no [G7](../windows-final/RODADA-15-2026-12-17.md).
As [capturas Chromium](../windows-final/evidence/round11/screenshots/) são de
interface real no navegador, com dados fictícios. Os renderers em DPI nativo e
os limites da impressão estão na [rodada 9](../windows-final/RODADA-9-2026-12-17.md).
Não há captura persistida de todas as telas dos assistentes.

## 5. Compilações

Os builds x64 foram produzidos localmente e identificados por SHA-256 na
[rodada 10](../windows-final/RODADA-10-2026-12-17.md). A
[rodada 18](../windows-final/RODADA-18-2026-12-18.md) compara os arquivos
extraídos dos setups atuais às fontes. As pastas locais `win-unpacked` antigas
não representam esses candidatos. Os setups permanecem sem assinatura.

## 6. Instalações

Instalação, reinstalação da mesma candidata, atalhos e remoção silenciosa têm
evidência na rodada 10. As telas gráficas e a remoção silenciosa dos mesmos
setups foram verificadas na rodada 15. A atualização/reversão histórica foi
dispensada pelo proprietário. Abertura pelo checkbox dos hashes atuais e
conclusão do assistente em 150% seguem parciais.

## 7. Auditoria matemática

A [rodada 14](../windows-final/RODADA-14-2026-12-17.md) registra nove testes
de referência e 2.500 cenários determinísticos nos novos testes. As suítes
de domínio e os relatórios exportados complementam esses cenários. Não se
certificou todo cálculo possível ou resultado contábil individual.

## 8. Planilhas

O [inventário estático](workbook-static-audit.json) registra a inspeção de
arquivos, fórmulas e estrutura. A [verificação nativa Maker](../windows-final/EVIDENCIA-G7-2026-12-15.md)
registra 23 verificações no Excel pt-BR. A candidata de entrega mantém os
bytes corrigidos e preserva o pacote congelado 1.0. Excel Web e en-US não
foram comprovados nessa sessão.

## 9. Handbook

PDF, EPUB e planilhas 0.4.1 passaram nas verificações técnicas documentadas em
[HB-01](../windows-final/EVIDENCIA-G7-2026-12-15.md). O
[relatório editorial da edição](../../products/profit-handbook/QA/RELATORIO-CONCLUSIVO-041.md)
registra leitores, refluxo e limitações. A [triagem adicional](../windows-final/RODADA-17-2026-12-18.md)
examinou repetições internas e expressões de garantia. Direitos, originalidade
externa, revisão jurídica e prova física exigem revisão própria.

## 10. Maker

O `products/maker-profit-kit/verify-release-candidate.py` (checkout local)
e a rodada 16 verificam hashes e estrutura. No Excel pt-BR foram observadas
datas, vazios, duplicidades, estoque negativo, alertas e totais. O pacote
congelado 1.0 não foi substituído.

## 11. Segurança e privacidade

O npm audit retornou zero avisos nos três projetos na rodada 16. A
[rodada 14](../windows-final/RODADA-14-2026-12-17.md) confere avisos de
terceiros, padrões selecionados de credenciais e assinatura. As sondas de
backup e armazenamento usam dados fictícios. A varredura estática não
certifica a segurança integral do runtime. Captura opcional do Billable
requer avaliação própria antes de oferta.

## 12. Evidências visuais

As imagens dos apps estão nas capturas Chromium e nas pastas de
[100%](../windows-final/evidence/round8/), [125%](../windows-final/evidence/round9/125/)
e [150%](../windows-final/evidence/round9/150/) dos renderers. São contextos
distintos. O [Handbook](../../products/profit-handbook/QA/Evidence/041/)
preserva provas de leitor. O teste Excel registrou inspeção de PDFs dos
dashboards, sem garantir captura de toda tela solicitada.

## 13. Defeitos e correções

| Defeito | Gravidade | Tratamento |
|---|---|---|
| FieldOps não iniciava por falta de `nativeImage` | Alta | Corrigido em candidata posterior e retestado; ver [histórico](../windows-final/HISTORICO.md). |
| SRC-01, conversão CRLF em arquivos de hash | Média | [Reteste Windows](../windows-final/SRC-01-RETESTE-G7.md) aprovado. |
| Datas do Maker congelado | Média | Corrigidas na candidata 1.0.1-rc.1; 1.0 preservada. |
| Roteiro comparava saídas locais antigas | Média no teste | [Rodada 19](../windows-final/RODADA-19-2026-12-18.md) acrescenta validação por manifesto. |

## 14. Riscos e pendências humanas

Consultar [BACKLOG](../../BACKLOG.md) para QA-01/05/06/08, LEG-01/02 e REL-01.
Não há parecer jurídico profissional registrado. Não há certificado de
assinatura local identificado. A decisão comercial pertence ao responsável.
Reputação SmartScreen de distribuição e impressora física não foram comprovadas.

## 15. Classificação e rastreabilidade

As classificações são por versão e cenário, com ressalvas explícitas na seção 1.
A [matriz](MATRIZ-RASTREABILIDADE-2026-12-18.md) relaciona o pedido original
às evidências e aos limites. Os arquivos privados permanecem fora do Git.
Os commits locais e o histórico ficam disponíveis por `git log`; a
disponibilidade no GitHub depende de envio do ramo de trabalho.
