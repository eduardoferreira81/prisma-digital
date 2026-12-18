# Homologação Windows — resumo

Consolidação em 14/12/2026 às 22:33, horário de São Paulo. Fonte de referência `cd4862141f2fd37cea56437894bfe4c7df807241`. Ambiente Dell G7 7588, Windows 10 22H2, i7-8750H, 34 GB RAM. As correções foram preparadas no ramo `qa/windows-installer-path-fix`. Os pacotes congelados foram preservados.

| Produto | Classificação | Base e restrições |
|---|---|---|
| FieldOps 0.4.1 QA | Bloqueado para homologação integral | 156 testes unitários e 12 desktop passaram. Instalação corrigida e fluxos locais exercitados. Escalas de 125%, 150% e 200% passaram em ambiente simulado com navegação offline no renderizador. Build original falhou e edição visual está incompleta. Offline físico, DPI do Windows e atualização/reversão entre versões distintas permanecem sem comprovação. |
| ChangeOrder 1.1.1 | Bloqueado para homologação integral | 37 testes unitários passaram, 1 ignorado. Cinco testes desktop passaram após a correção. Navegador teve 9 aprovações e 1 caso ignorado por falta da versão anterior. Instalação original deixou arquivos após desinstalar. O candidato corrigido passou na instalação limpa, reinstalação e desinstalação. Ordem persistiu no aplicativo instalado. |
| Billable 0.3.0 | Reprovado | 66 testes unitários passaram, 1 ignorado e 1 falhou por arquivo de teste ausente. Quatro desktop e 10 testes de navegador passaram. Instalação, persistência após reinício e desinstalação foram verificadas no Windows. |
| Handbook 0.4.1 | Reprovado para liberação integral | 57 testes passaram com UTF-8. PDF e EPUB abertos em leitores reais. Planilhas testadas no Excel e Calc. Três anexos declarados estão ausentes. A execução Python padrão falha em CP1252. Revisão editorial integral e jurídica profissional pendentes. |
| Maker Profit Kit 1.0 | Reprovado no arquivo original | Dashboard Demo/Clean e comparador testados no Excel e Calc. O Excel em português exibiu `yyyy` nas datas do painel. A fórmula foi corrigida na fonte e em cópias QA verificadas no Excel. O gerador completo depende de ferramenta indisponível nesta máquina. |
| Prisma Core | Não testado integralmente | Biblioteca piloto inventariada; sem homologação de integração entre produtos. |

O inventário das 23 iniciativas e a matriz de rastreabilidade estão em inventario-e-rastreabilidade.md. Projetos planejados não são produtos homologados. A matriz detalhada de casos, procedimentos, observações, evidências e gravidades está em windows-validation.md.

Commits adicionais do ramo QA incluem `8946a0c` para os marcadores do ChangeOrder, `e25604e` para as datas do Maker e `cafe0ca` para as referências financeiras dos aplicativos. A reconstrução completa do Maker pelo gerador permanece bloqueada pela dependência indicada abaixo.

## Riscos e ações

- Alta: os caminhos dos instaladores originais foram corrigidos no ramo QA. O ChangeOrder também precisou corrigir a localização dos marcadores de instalação. Instalação e desinstalação dos candidatos corrigidos foram exercitadas. Windows 10 está fora do suporte regular.
- Média: recuperar o arquivo de teste ausente do Billable, corrigir manifestos divergentes e anexos ausentes, assinar instaladores e revisar a dependência vulnerável de desenvolvimento. Auditoria de produção reportou zero vulnerabilidades.
- Média: reconstruir o Maker pelo gerador com a correção de datas. A fórmula foi verificada no Excel em cópias QA. A dependência `@oai/artifact-tool` não estava instalada e não foi encontrada no registro npm público.
- Média: completar fluxos de edição visual, ensaios com a máquina desconectada, atualização e reversão com versões anteriores verificáveis e DPI do Windows. Os testes de escala e offline já executados usaram simulação no Electron.
- Média: obter revisão jurídica profissional e editorial independente antes de liberação comercial. A análise documental não certifica originalidade ou direitos.
- Backlog: modernizar a aparência do instalador, conforme decisão do usuário; não é bloqueador por si só.

Nenhuma publicação comercial, despesa ou alteração de segurança do Windows foi realizada.

