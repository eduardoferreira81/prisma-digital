# Relatório linguístico · Editorial Review 0.4.0

A leitura cobriu em sequência os 27 capítulos, front matter, apêndices, glossário, notas e referências. Legendas e textos alternativos foram lidos com seus registros e provas. O guia, instruções, estados e rótulos do Toolkit e os materiais comerciais foram examinados em faixas separadas. O inglês é americano. As decisões de ortografia, nomes, datas, moeda, hifenização, títulos e vocabulário da construção civil estão no `Editorial-Style-Sheet-040.md`. As referências consultadas são trechos públicos do Chicago Manual of Style e do Merriam-Webster, sem assinatura.

Houve passagens separadas, com troca de editores assistidos por IA entre os dois blocos de capítulos. A aplicou correções de gramática, concordância, pontuação, paralelismo, tempos verbais, sintaxe e termos. B releu o original trabalhado para voz e ritmo. C recalculou a parte técnica e verificou distinções semânticas. D verificou escopo educacional e comunicação de riscos. E examinou as provas refeitas. Nenhuma passagem se apresenta como revisão humana por falante nativo.

## Contagem rastreável por categoria

Uma intervenção é uma substituição localizada, atribuída à categoria primária. Duas passagens podem ter alterado a mesma frase. Contagens recaem sobre capítulos descritos nos quatro logs, não sobre todo o pacote, não são palavras alteradas e não demonstram ausência de erros.

| Passagem e escopo | Categorias | Operações |
|---|---|---:|
| A · capítulos 1–14 | Concordância/tempo verbal 3; clareza/referentes 15; pontuação 16; estilo/formato 17; terminologia 15; uso/sintaxe 14 | 80 |
| A · capítulos 15–27 | Terminologia 11; clareza 36; sintaxe 23; hifenização 1; pontuação 6; ortografia americana 1; tempo verbal 3 | 81 |
| B · capítulos 1–14 | Voz 20; fluidez 13; precisão 22; não prescritivo 11; clareza 12 | 78 |
| B · capítulos 15–27 | Clareza 24; naturalidade 28; ritmo 4; transições 5 | 61 |

Outros ajustes e propostas D estão em `PASSAGEM-D-040.md` e no registro de B dos capítulos 15–27; não entram novamente no total. Revisões de apêndices, referências, capa, Toolkit e listagem foram registradas por diff/arquivos, sem estimar uma contagem editorial.

## Antes e depois
- **Cap. 1, fluidez:** “the price he agreed to, what the job used, what he billed, and what he collected” → “the agreed price, the job costs, the invoice, and the payments he received.” A sequência deixa de exigir quatro retomadas de sujeito e preserva quatro eventos distintos.
- **Cap. 15, sintaxe/paralelismo:** “($1,500), then values” → “($1,500), then value.” Os verbos de uma mesma instrução passam a usar a mesma forma.
- **Cap. 15, termo e clareza da unidade:** “actual labor used 150 hours at $52” → “the crew logged 150 hours at $52 per hour.” A unidade informa que $52 é tarifa e não custo total.
- **Cap. 27, correção do título:** “Your A 30-Day Profit Review” → “A 30-Day Profit Review.” O capítulo, o sumário, os dois formatos e as referências ao workbook foram verificados após a diagramação.
- **Cap. 8, conceito:** margem calculada sobre o preço, não sobre os custos. O custo permanece entrada do cálculo; nenhum número do exemplo mudou.
- **Apêndice B:** “What will it cost to finish?” → “What is the forecast total cost?” A resposta inclui o custo já incorrido, não só o restante.

Os logs `copy040a.md`, `copy040b.md`, `line040a.md`, `line040b.md` registram problemas representativos de pontuação e tempos/concordância individualmente. A matriz `MATRIZ-27-CAPITULOS-040.md` permite conferir a cobertura. Foram preservadas contrações naturais em diálogo, instruções necessárias de uso e termos como *change order*, *closeout* e *markup* onde sua função era precisa. Não foi feita conversão indiscriminada de *earned revenue* para *invoice*, de *margin* para *markup*, nem de construções completas para períodos mais curtos quando o contexto não melhoraria. Não se enviou o texto a serviço externo de gramática.

## Ferramentas e limitações
Leitura e revisão assistidas por IA com fontes de trabalho locais; Python e diffs contaram intervenções, conferiram termos, arquivos e provas; Pandoc/WeasyPrint, PyMuPDF, Poppler, EPUBCheck e Chromium/Playwright verificaram os formatos. Os testes não medem naturalidade por nota e não equivalem a uma prova humana independente. Permanecem a avaliação editorial externa, a revisão jurídica profissional e validações nativas discriminadas no relatório de formatos. Nenhuma alegação de perfeição ou de nota 9,5.

**Verificador gratuito local:** codespell 2.4.1, com listas clear, rare e en-GB_to_en-US, retornou código 0 sem tokens sinalizados nos arquivos de texto em inglês selecionados (`spelling-040.txt`). Nenhuma sugestão automática foi aplicada em massa. O resultado é apenas a ausência de sinalizações nessas listas, não um atestado gramatical.
