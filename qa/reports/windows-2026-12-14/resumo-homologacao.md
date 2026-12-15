# Homologação Windows — resumo

Data: 14/12/2026. Fonte de referência: cd4862141f2fd37cea56437894bfe4c7df807241. Ambiente: Dell G7 7588, Windows 10 22H2, i7-8750H, 34 GB RAM. As correções de caminhos NSIS foram preparadas no ramo qa/windows-installer-path-fix; os pacotes congelados não foram substituídos.

| Produto | Classificação | Base e restrições |
|---|---|---|
| FieldOps 0.4.1 QA | Aprovado com ressalvas nos fluxos executados | 156 testes unitários e 12 desktop passaram. Instalação corrigida e fluxos locais de agenda, ordens, compras, estoque, faturamento, anexos e restauração exercitados. Build original falhou; edição visual incompleta. Offline real, outros DPI e atualização/reversão entre versões permanecem sem comprovação. |
| ChangeOrder 1.1.1 | Bloqueado para homologação integral | 37 testes unitários passaram, 1 ignorado; 4 desktop passaram. Navegador: 9 passaram, 1 ignorado por falta da versão anterior. Pacote corrigido íntegro; instalação nativa pendente. |
| Billable 0.3.0 | Reprovado | 66 testes unitários passaram, 1 ignorado e 1 falhou por fixture ausente; 4 desktop passaram. Navegador: 10 passaram, inclusive PDF, timer, faturamento e backup. Instalação nativa pendente. |
| Handbook 0.4.1 | Aprovado com ressalvas nos testes executados | 57 testes passaram com UTF-8. PDF e EPUB abertos em leitores reais; planilhas testadas no Excel e Calc. Anexos declarados ausentes, revisão editorial integral e jurídica profissional pendentes. |
| Maker Profit Kit 1.0 | Aprovado com ressalvas nos testes executados | Dashboard Demo/Clean e comparador testados no Excel e Calc. Cenários de impressão, extremos e cobertura integral de fórmulas não demonstrados. |
| Prisma Core | Não testado integralmente | Biblioteca piloto inventariada; sem homologação de integração entre produtos. |

O inventário das 23 iniciativas e a matriz de rastreabilidade estão em inventario-e-rastreabilidade.md. Projetos planejados não são produtos homologados. A matriz detalhada de casos, procedimentos, observações, evidências e gravidades está em windows-validation.md.

## Riscos e ações

- Alta: corrigir caminhos dos instaladores originais; validar instalação dos candidatos corrigidos. Windows 10 está fora do suporte regular.
- Média: corrigir fixture ausente do Billable, manifestos divergentes e anexos ausentes; assinar instaladores; revisar dependência vulnerável de desenvolvimento. Auditoria de produção reportou zero vulnerabilidades.
- Média: completar fluxos de edição visual, ensaios offline, atualização e reversão com versões anteriores verificáveis e escalas alternativas. Não executar sobre dados reais.
- Média: obter revisão jurídica profissional e editorial independente antes de liberação comercial. A análise documental não certifica originalidade ou direitos.
- Backlog: modernizar a aparência do instalador, conforme decisão do usuário; não é bloqueador por si só.

Nenhuma publicação comercial, despesa ou alteração de segurança do Windows foi realizada.

