# Small Contractor Profit Handbook 0.4.1

Data: 14/12/2026. Commit de referência: `cd4862141f2fd37cea56437894bfe4c7df807241`.

Classificação: **REPROVADO para liberação integral**.

57 testes passaram com UTF-8. PDF, EPUB e planilhas examinados por amostragem. Três anexos declarados estão ausentes. A execução padrão falha em CP1252. Revisão jurídica e editorial integral pendentes.

Evidências: windows-validation.md, seções de leitura, referências e planilhas. Consulte [a matriz completa](windows-validation.md) para procedimentos, limitações e suplementos históricos.

## Casos registrados

| ID | Procedimento | Esperado | Observado | Evidência | Classe | Gravidade |
|---|---|---|---|---|---|---|
| HANDBOOK-UNIT-01 | Unittest Python 3.13, UTF-8 ativado no processo QA | Casos do pacote sem falhas | 57/57 passaram com `PYTHONUTF8=1`; execução padrão anterior falhou por decodificação CP1252 em fontes UTF-8 | `handbook-tests-python313-utf8.txt`; `handbook-tests-python313.txt` | Aprovado com configuração; reprodutibilidade padrão reprovada | Baixa |
| PUB-STATIC-01 | Inspecionar PDF e estrutura EPUB Handbook 0.4.1 | PDF legível sem corrupção; EPUB ZIP íntegro com OPF e navegação | PDF abre estruturalmente: 149 páginas, 209 links, sem criptografia; EPUB íntegro, 95 membros, OPF, nav.xhtml e toc.ncx. Primeira página é capa ilustrada sem texto extraível (visível no render). Leitura profissional em leitor ainda não verificada | `publication-static-check.json`; `handbook-p1-preview.png` | Aprovado estrutural; bloqueado visual em leitor | Baixa |
| XLSX-HB-UI-01 | Abrir cópia QA do Handbook Clean; inserir C8=1000, C19=100, C22=40%; depois C8=-50 | Overhead 1000, custo/h 10, break-even 2500; negativo bloqueia totais | Calc exibiu 1000, 10 e 2500; com -50 os totais ficaram vazios. Cópias QA positiva e negativa preservadas. | `C:\PrismaDigital\QA\Work\LibreOffice-test-copies\Prisma-Contractor-Toolkit-Clean.xlsx` e `Prisma-Contractor-Toolkit-Clean-Negative-Test.xlsx`; inspeção visual | Aprovado no Calc | Informativo |
| XLSX-EXCEL-HB-01 | Abrir cópia Handbook Demo; alterar C8 de 300 para 400 e salvar | Overhead 6100, 30,50/h, equilíbrio 15250 a 40% | Excel mostrou esses três valores e salvou a cópia | Aprovado | Informativo |
| PUB-PDF-UI-01 | Abrir PDF 0.4.1 no Acrobat Reader e navegar pelo sumário e página 35 | Capa, sumário, texto e gráfico legíveis | 149 páginas; capa, sumário e capítulo 26 renderizados; página 35 exibiu tabela e gráfico com 3000, 2040 e 2850 | observação visual CUA transitória | Aprovado para amostra | Informativo |
| PUB-EPUB-UI-01 | Abrir EPUB 0.4.1 no calibre 9.20.0 portátil e selecionar capítulo 8 no índice | Navegação e texto, tabela e ilustração refluídos | Capa exibida, índice listou 27 capítulos; capítulo 8 mostrou fórmulas, tabela e gráfico. Em janela maximizada linhas longas prejudicam conforto de leitura | observação visual CUA transitória; calibre obtido do site oficial, assinatura válida de Kovid Goyal | Aprovado para amostra | Informativo |
| PUB-REF-01 | Reabrir as fontes públicas EV-01 a EV-08 registradas no manuscrito | Referências identificáveis e adequadas ao escopo | SEC, SBA, BLS, IRS, Census, GAO, CSLB e FTC foram consultados; IRS identifica edição 2025; CSLB trata de contratos na Califórnia e FTC tem regras de escopo específico. SBA confirma a fórmula de equilíbrio por unidade e receita | Research/EVIDENCE-REGISTER.md e consultas aos links oficiais registrados | Aprovado para identificação e amostra de conteúdo; revisão jurídica pendente | Média |
| PUB-IP-01 | Inspecionar registro de licenças e política de originalidade | Identificar origem, licenças e limites | Registro atribui arte original e identifica licenças OFL de Inter e Merriweather. Sem varredura externa de similaridade do manuscrito privado ou parecer profissional; não há conclusão de ausência de plágio | Artwork/ASSET-LICENSES.md; documentation/QUALITY-AND-LEGAL-POLICY.md | Aprovado para inventário documental; revisão profissional bloqueada | Média |
| PUB-MATH-SAMPLE-01 | Conferir tabela visual da página 35 e exemplo do capítulo 8 | 11040−9000=2040; 11040−8190=2850; margens 18,48% e 25,82%; 8000/(1−0,25)=10666,67 | Valores exibidos no PDF/EPUB coincidem com cálculo independente arredondado a centavos | observação visual e cálculo independente | Aprovado para amostra | Informativo |
| PUB-RENDER-01 | Renderizar capa, sumário, ilustração e página 35 do PDF 0.4.1 | Páginas legíveis | Quatro imagens 756×1080 extraídas do PDF | evidence/handbook-0.4.1-render/ | Aprovado para amostra | Informativo |

