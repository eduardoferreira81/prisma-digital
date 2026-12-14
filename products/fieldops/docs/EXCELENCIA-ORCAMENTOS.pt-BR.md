# FieldOps — Opções de orçamento | Relatório privado de engenharia

## O que entrou nesta rodada
- Um orçamento mantém o escopo base e permite dois caminhos mutuamente exclusivos com um adicional opcional.
- A comparação recalcula total do cliente, custo conhecido e margem ao alternar a inclusão do adicional. Custo desconhecido não aparece como zero nem produz margem completa.
- A escolha não cria uma ordem nem equivale a aceite. A interface exige uma confirmação separada para registrar manualmente o aceite do cliente.
- Revisar preserva o registro integral da proposta anterior, inclusive seus valores históricos e eventual aceite, e exige novo aceite. A conversão usa só as linhas aceitas e é bloqueada após a primeira ordem.
- O PDF do orçamento aceito apresenta escopo aceito e preço, sem custo ou margem internos nem opções recusadas. Os dados usados no exemplo são fictícios.
- O aplicativo usa os mesmos cálculos de orçamento para milésimos de quantidade, centavos por linha, desconto, contingência e imposto informado. O indicador de margem usa o valor antes do imposto informado, que não é receita operacional.

## Evidência
- 87 testes Node aprovados, 0 reprovados, 0 ignorados. Quatro focam orçamento: arredondamento e cálculo com tributo manual, aceite e revisão, bloqueio de duplicidade e restauração criptografada.
- Quatro jornadas Chromium/Linux aprovadas: duas de compras, uma de estoque/capacidade e uma de orçamento com a implementação real do armazenamento em disco, usando um transporte de teste. A última inclui reabertura da aplicação, dados de demo e nenhum pedido de rede fora do endereço local. Não é um teste nativo Windows ou do transporte Electron.
- Um teste adicional de restauração do backup protegido do 0.1.0 aprovado. O novo fluxo também rejeitou seleção inválida, preço forjado, linha alterada e conversão incoerente sem modificar os dados já restaurados.
- Caso reproduzível: subtotal US$860,02; desconto US$10,00; contingência US$5,00; valor antes do imposto US$855,02; tributo informado US$42,75; total US$897,77 e custo estimado US$425,00. A ordem contém as três linhas aprovadas e não contém a alternativa recusada. PDF de uma página, verificado por extração de texto. Captura de comparação em 1366×768 na pasta qa.
- O logotipo continua com o mesmo SHA-256 da candidata anterior. Instalação Windows desativada nesta cópia; armazenamento isolado para QA.

## O que não foi entregue ou verificado
- Opções de vários itens, mais de um grupo, pacotes reutilizáveis, conexão das alternativas ao catálogo e cotação comparativa para envio externo ainda não estão implementados. A edição de alternativas retém o escopo-base e os termos do orçamento de origem. Apenas o documento do cenário aceito está disponível para exportação nesta fatia.
- Workspaces e backups da candidata de orçamento e compras avançadas não devem ser abertos em versões anteriores. A restauração de um backup antigo nesta candidata foi verificada; isso não demonstra a operação inversa.
- Sem temporização comparável em Jobber, ServiceTitan ou outras plataformas. No benchmark por tarefas, orçamento e conversão têm evidência local; superioridade, equivalência global e validação nativa Windows não foram verificadas. Uma comparação posterior deve usar as mesmas linhas, desconto, adicional, confirmação e condição inicial.
- Formulários condicionais, acordos de manutenção, garantias/retrabalho e automações/analítica avançadas continuam fora desta entrega. Não houve publicação, despesas ou modificação de outras versões/produtos.
