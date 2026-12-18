# Handbook 0.4.1 — reteste de correção

**Classificação técnica: APROVADO COM RESSALVAS nos testes executados.** A nova homologação nativa do Python no Windows e a revisão jurídica profissional seguem pendentes. A edição 0.4.1, inclusive manuscrito e arquivos de distribuição congelados, permaneceu intacta.

| Achado | Correção ou evidência | Resultado |
|---|---|---|
| Leitura e escrita de fontes de texto herdavam a codificação da máquina. | Caminhos de texto nos scripts de composição, arte e QA usam UTF-8 explicitamente. Um teste inspeciona chamadas de leitura e escrita nos módulos. | Python 3.12.16 no Linux: 57 testes no original, 20 erros sob fallback CP1252 em `pathlib`; 58/58 na correção com o mesmo fallback; 58/58 com UTF-8. Esse ensaio não é o reteste em Windows. |
| Anexos ausentes do clone público. | Localizados nos materiais canônicos privados do projeto; os três SHA-256 coincidem com o manifesto congelado. O verificador reexecutável não extrai nem publica anexos. | PDF de amostra privada e os dois ZIPs íntegros. Audit: 203 hashes internos; Legal: 155. Cinco binários individuais idênticos nos dois ZIPs. O clone público contém quatro binários e os verifica sem anexos. |
| Consistência editorial e matemática após a correção. | Suítes de regressão e cálculo independentes; prova PDF/EPUB parametrizada pela edição. Cotejo das dez ferramentas por título com manuscrito, PDF, EPUB e dois XLSX. | 33/33 testes adicionais de núcleo e finanças; 27 capítulos e seis aberturas alinhados, 44 figuras e 12 sentinelas em PDF e EPUB de 0.4.0 e 0.4.1; 322 células de fórmula por planilha 0.4.1, contagem estrutural sem recálculo nesta rodada. 209 links do PDF inspecionados, com destinos internos dentro do documento. |
| Capa e amostra privada. | Verificação existente comparou ZIP do EPUB, metadados, formato e pixels da capa do PDF à arte aprovada. | 149 páginas no livro e 13 na amostra; capa idêntica à fonte no PDF e EPUB. O teste apontou diferenças renderizadas em cinco páginas em relação à 0.4.0, não diferenças introduzidas pela correção dos scripts. |

Arquivos privados recuperados e verificados (não incluídos no Git):

- `Handbook-Reading-Sample-PRIVATE.pdf`
- `Prisma-Handbook-RC-0.4.1-Audit.zip`
- `Prisma-Handbook-RC-0.4.1-Legal-Addendum.zip`

Os SHA-256 estão no manifesto histórico `products/profit-handbook/Releases/SHA256-Release-Candidate-0.4.1.txt`. Os manifestos não foram regravados para esconder arquivos ausentes; o manifesto público em `releases/0.4.1/SHA256SUMS.txt` cobre apenas os binários nele presentes. Os anexos privados permanecem no acervo autorizado; não fazem parte do Git público.

## Repetição

Na pasta `products/profit-handbook`:

~~~console
python -m unittest discover -s QA
python -m unittest QA/check_core.py QA/check_finance_040.py
python QA/verify_frozen_assets_041.py
python QA/verify_frozen_assets_041.py --private-dir <diretório-canônico-autorizado>
python QA/check_proof_040.py <pdf> <epub> --edition "Release Candidate 0.4.1"
~~~

Para repetir no Windows, executar o primeiro comando sem modo UTF-8 em Python na configuração CP1252 e novamente com UTF-8 habilitado, sem alterar configurações globais. Os testes editoriais usam Pillow, PyMuPDF e pypdf conforme os respectivos scripts. Nenhuma aprovação jurídica ou comercial é declarada.
