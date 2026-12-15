# Maker Profit Kit 1.0 · correção de data, candidato QA

**Classificação: APROVADO COM RESSALVAS** para a reconstrução e os testes locais. Nova homologação nativa do candidato permanece pendente.

- Base: `e25604e` corrigiu o uso de `TEXT(...,"yyyy-mm-dd")` e foi aprovada em cópias QA no Excel em português em 14/12. A reconstrução pelo gerador oficial com `@oai/artifact-tool` 2.8.244 e Node 24.24.0 reproduziu uma segunda divergência: a implementação com `RIGHT` devolveu `2026-12-5 to 2026-12-6` no recálculo do gerador.
- A fórmula passou a concatenar o prefixo zero condicionalmente, antes do mês e do dia. Nenhuma fórmula financeira foi alterada. O gerador requer uma pasta nova e recusa sobrescrever candidatos anteriores ou releases congeladas.
- Teste Node da fórmula passou (1/1). O gerador oficial construiu Demo e Clean, verificou seus cenários e reabriu ambos. A reabertura confirmou rótulos de data e lucros: Demo 80/110/190, margem 38%, 25 unidades; Clean 0/0/0, margem n.a. e datas abertas. O recálculo independente em LibreOffice Calc repetiu esses resultados. A inspeção OOXML de conteúdo encontrou apenas alteração de valor/fórmula em Dashboard C7 em cada arquivo, comparando com os originais; não há partes de gráfico nos dois originais ou candidatos.
- Os quatro originais listados no manifesto 1.0 continuam com o SHA-256 esperado. O comparador e o guia não foram reconstruídos nem modificados. Não foi feita verificação visual das duas planilhas novas no Excel ou auditoria de equivalência de toda a formatação interna.
- O ambiente disponível não oferece Excel nativo: validação em pt-BR e en-US pendente. O teste anterior em Excel português pertence à primeira fórmula de `e25604e`, não a estes binários. Para homologar, abrir os candidatos por SHA no Excel dos dois ambientes, recalcular, confirmar datas ISO com mês/dia de um dígito, período em branco, resultados e apresentação do dashboard. Não trocar a região da máquina de uso nem editar os originais.

## SHA-256 dos candidatos reconstruídos

```text
fb718cff5d2b338f0f707e5f0b944c1d45ef235be60723e02bdd6dfb638fa897  Prisma-Maker-Profit-Kit-Demo.xlsx
77c4d2ee3ef32a6df65cd4e5553529142fc4edec4dca470e7013006fd61a34ea  Prisma-Maker-Profit-Kit.xlsx
```

Para reproduzir, com a dependência oficial disponível ao Node, definir `PRISMA_MAKER_OUTPUT_DIR` para uma pasta **inexistente** cujo pai exista e executar `node products/maker-profit-kit/build-maker-profit-kit.mjs`. Os hashes identificam esta execução; não são garantia de reprodução binária byte a byte.
