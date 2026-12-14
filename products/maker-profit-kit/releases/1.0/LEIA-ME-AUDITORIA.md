# Prisma Digital | Maker Profit Kit 1.0
Pacote privado para auditoria. Data: 11/12/2026. Não publicar.

## Arquivos do produto
- Prisma-Maker-Profit-Kit.xlsx: versão limpa; configure moeda, produtos, atividade, despesas e painel.
- Prisma-Maker-Profit-Kit-Demo.xlsx: exemplo fictício preenchido, com feira, online, reposição, devolução e baixa de estoque.
- Prisma-Pricing-and-Break-Even.xlsx: simulador separado de preço e ponto de equilíbrio, com exemplo substituível; não altera a planilha de vendas.
- Prisma-Maker-Profit-Kit-Quick-Start.pdf: guia rápido em inglês.
- SHA256SUMS.txt: integridade dos quatro arquivos acima.

## Escopo e limites
Um arquivo por moeda-base, sem conversão. O painel compara receita, custos, despesas e lucro operacional estimado por canal e permite filtrar por datas e evento. O estoque atual usa todas as movimentações válidas, sem os filtros de relatório. Custo por SKU não é histórico: use um novo SKU ao alterar o custo. A planilha não faz contas a pagar/receber, conciliação bancária, fluxo de caixa completo, CRM, pedidos pendentes, contabilidade ou impostos. Não anunciar essas funções. Tabelas com 100 produtos, 500 movimentações e 500 despesas. Preço público não definido.

## Verificações locais
Reabertura e recálculo XLSX, renderização, checagem independente com cenários alternativos e recálculo de referência no LibreOffice. O Simulador foi conferido também em cenário de margem negativa e em teste variando apenas um canal. As duas páginas do PDF foram lidas e inspecionadas após renderização. Este pacote reproduz as versões registradas no arquivo de checksums.

## Casos para repetir no Excel e no Google Sheets
1. Abra uma cópia privada da planilha demonstrativa. No período de 05 a 06/12 com evento em branco, confirme receita de 300 e 200 por canal, lucro de 80 e 110, total de 190 e 16 unidades atuais em Products.
2. Em Start Here, ajuste o relatório para 09–10/12 e Event Filter para Winter Preview. O Market vendido líquido é 44, custo de produto 16, taxas 4 e despesas 15; resultado 9. A quantidade em estoque permanece 16.
3. Em uma cópia limpa, adicione um SKU com 10 unidades iniciais e custo completo de 8. Registre uma venda de duas unidades a 20 cada (taxa total 2) no Market. Espere receita 40, custo 16, taxa 2, lucro 22 e estoque 8. Adicione devolução de uma unidade a 20 sem nova taxa nem frete. Espere 20, 8, 2, 10 e 9, respectivamente.
4. Após o passo 3, inclua despesa fixa de 5 no mesmo evento. O lucro cai para 5. Adicione uma movimentação inválida com SKU inexistente: a linha fica marcada e os totais válidos não mudam. Teste Stock Out acima do saldo, data inicial maior que a final e filtro sem resultados. Confirme alerta e ausência de erros de fórmula.
5. No simulador Pricing, confirme 80, 110 e pontos de equilíbrio 8 e 0. Em Market, mude apenas o preço para 5: ponto de equilíbrio passa a Not reachable e Online permanece 110.
6. Confirme que os menus, datas, formatos, notas e fórmulas vêm junto ao importar, editar, salvar, reabrir e (no Sheets) exportar XLSX. Repita os resultados centrais após reabrir. Registre o aplicativo, edição/versão, data, casos aprovados e defeitos. As verificações em ambiente local não substituem este teste.

## Publicação
Não há autorização para publicar ou vender. A confirmação nativa de compatibilidade, a revisão final do checkout/entrega e a decisão de lançamento permanecem critérios em separado. Nada enviado à Hotmart; nenhum gasto adicional.
