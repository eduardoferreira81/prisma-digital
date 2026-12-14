# Revisão técnica e financeira | Editorial Review 0.4.0

## Escopo e evidência

A passagem C foi conduzida separadamente da edição linguística, em uma cópia da 0.3.0. A revisão foi técnico-editorial assistida por IA; não é validação humana, parecer contábil nem aprovação jurídica. Os testes trabalham com os valores publicados no Markdown e com os registros/artefatos quantitativos mantidos no projeto. Os XLSX e as provas finais PDF/EPUB têm verificações próprias.

| Execução | Resultado | Evidência |
|---|---:|---|
| Doze casos CoreFinance (resultados de referência, conversões, valores presentes na edição) | 12/12 | `QA/regression-040.txt` |
| Suíte anterior de unidades (casos, cenários ampliados e artes quantitativas) | 57/57 | `QA/regression-040.txt` |
| Novos casos de leitura de tabelas (aritmética em Decimal, coortes, continuidade e limites) | 21/21 | `QA/finance-table-tests-040.txt` |
| Revisão visual final e plataformas de planilha | Ver relatórios próprios | Não inferidas desta execução |

Os 69 casos anteriores passaram; os 21 novos complementam, mas não representam 21 conjuntos de dados necessariamente disjuntos. O novo script extrai números, inclusive sinais e percentuais, diretamente das linhas das tabelas dos capítulos revisados. Recalcula cada linha relevante sem usar o gerador do livro ou as funções da planilha. As provas PDF/EPUB precisam demonstrar separadamente que os números não foram perdidos ou truncados após a diagramação.

## Conciliação financeira

**Precificação.** Em US$ 8.000 de custo, markup de 25% produz preço de US$ 10.000 e margem de 20%. Uma meta ilustrativa de margem de 25% usa preço calculado de US$ 10.666,67, arredondado para cima ao centavo quando a meta é um piso. No cenário do desconto de 8%, o preço de US$ 11.040 e o custo de US$ 9.000 deixam US$ 2.040 e 18,48%. Reduzir legitimamente o escopo para US$ 8.190 de custo na mesma venda deixaria US$ 2.850 e 25,82%, não um resultado assegurado.

**Custos e capacidade.** Ponto de equilíbrio de US$ 15.000 sobre US$ 6.000 fixos e 40% de contribuição. Alterar o mix, sem alterar vendas de US$ 15.000, desloca o resultado entre +US$ 450 e −US$ 450 no modelo. Compra versus aluguel empata aos 16 dias no horizonte e sob os custos indicados; não inclui tributos, financiamento ou valor do dinheiro no tempo. O exemplo de contratação separa 80 horas remuneradas de horas extras vendidas, contribuição incremental de US$ 85/h e compromissos de US$ 2.500 recorrentes e US$ 2.740 no primeiro mês.

**Calendário e estado econômico.** Caixa de projeto exclui administração geral quando o texto assim define, e não equivale a margem. No exemplo de competências simplificado do capítulo 2, receita menos custos diretos produz US$ 16.200; o resultado operacional é US$ 4.700 e o resultado líquido é US$ 3.300, enquanto as transações de caixa do recorte somam −US$ 1.000, com amortização de principal como saída de caixa, não despesa de juros. Cenários simultâneos do capítulo 17: mínimos de −US$ 2.500 e −US$ 500, com lacunas de US$ 4.000 e US$ 2.000 em relação ao piso explícito de US$ 1.500. No capítulo 18 o atraso de uma semana deteriora o mínimo de −US$ 6.000 para −US$ 10.500 sem alterar o caixa final. No capítulo 19 alocar US$ 700 já recebidos reduz os saldos de faturas em US$ 700 sem nova entrada no banco.

**West Alder, capítulos 15 e 16.** Preço assinado de US$ 30.600 inclui o extra aprovado. Custo incorrido de US$ 16.400 no primeiro corte passa a US$ 16.550 pela correção de US$ 150, sem duplicar o compromisso anteriormente estimado. O trabalho a terminar sobe de US$ 12.300 para US$ 15.300 após modificação das premissas de acesso. O modelo original atualizado tem perda bruta projetada de US$ 1.250 (−4,1%). A perda projetada fica em US$ 50 (−0,2%) se a equipe conseguir agrupar o acesso e em US$ 850 (−2,8%) no cenário com especialista; nenhuma opção pressupõe receita adicional. O reparo exterior de US$ 24.000 do capítulo 25 é outro caso.

### Quatro casos do capítulo 25

| Caso | Receita ganha | Custo direto real | Resultado bruto | Faturado | Recebido | Menor saldo do caixa direto do projeto |
|---|---:|---:|---:|---:|---:|---:|
| Pequeno reparo de Ben / Cedar Run | 1.400 | 980 | 420 | 1.400 | 1.400 | −240 |
| Reforma da lavanderia de Maya / Alder Line | 38.000 | 29.550 | 8.450 | 38.000 | 34.000 | −7.550 |
| Extras aprovados de Denise / Rivet Electric | 30.000 | 20.600 | 9.400 | 28.200 | 24.000 | −5.000 |
| Intervenção exterior de Maya / Alder Line | 24.000 | 25.700 | −1.700 | 24.000 | 24.000 | −10.000 |

No caso 3 há US$ 1.800 ganhos ainda não faturados e US$ 4.200 faturados ainda não recebidos. O caso 4 fecha com perda bruta mesmo quando toda a fatura foi recebida; após overhead atribuído de US$ 2.200, a perda na análise gerencial é US$ 3.900. O nome, empresa e caráter ficcional dos três personagens foram cruzados com os pontos de entrada e os estudos de caso. As identidades abreviadas (Cedar Run, Alder Line e Rivet Electric) correspondem às introduções do manuscrito. Clientes e projetos diferentes não foram fundidos só porque compartilham o mesmo preço.

## Termos, condições e limites

- **Revenue/earned revenue** no exemplo gerencial segue a base descrita para trabalho realizado; fatura é cobrança, recebimento é entrada de caixa. Não tratá-los como sinônimos.
- **Gross profit/gross margin** vinculam receita pertinente a custos diretos; **contribution margin ratio** vincula vendas a custos variáveis na decisão e no intervalo estudados. **Operating income** inclui custos operacionais; **net income** no exemplo também inclui juros e tributo fictício. Resultado após overhead **alocado ao projeto** não é lucro líquido da empresa.
- **Custos indiretos/overhead** e **custos fixos/variáveis** são classificações distintas. Excluir da base comum os custos já classificados diretamente pelo método específico. A compensação econômica estimada do proprietário é premissa gerencial, não lançamento fiscal nem saques do proprietário. A contingência representa risco identificado, não lucro garantido ou custo já realizado.
- **Working capital** é o conceito de balanço; caixa de operação disponível, saldo mínimo e aporte para alcançar um piso são medidas mais estreitas. **Change order** aprovado, executado, faturado e recebido são estados diferentes; registros não determinam exigibilidade.
- O novo conjunto testa receita zero, receita negativa, margem negativa, receita muito pequena e escala alta. Margens com a base não positiva ficam indisponíveis no modelo, e resultados negativos sobre receita positiva não são artificialmente limitados. Valores dos modelos são em USD e as percentagens publicadas usam a precisão indicada no exemplo. Um erro de interpretação possível em cenários de oportunidade foi sinalizado: custo de mão de obra e contribuição da alternativa só se somam se não cobrirem o mesmo custo.
- Projeções, termos comerciais, encargos, reconhecimento tributário e recebimentos precisam respeitar as hipóteses de cada exemplo. O número de testes não é garantia de ausência de erro. As verificações da planilha e dos leitores digitais não foram substituídas por este relatório.

Reprodução a partir da raiz privada da 0.4.0:

```sh
sh QA/retest_020.sh
python QA/check_finance_040.py
```
