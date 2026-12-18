# Prisma Digital: homologação final no Windows

**Ponto de entrada para o Codex:** use o ramo `qa/final-windows-release-gate` em
um checkout de QA separado. Leia [pendências abertas](PENDENCIAS.md) primeiro.
Consulte o [relatório de 15/12/2026](RELATORIO-2026-12-15.md) como histórico.
As candidatas não estão liberadas para distribuição por este registro.

```powershell
git fetch origin qa/final-windows-release-gate
git worktree add --detach ../prisma-windows-qa FETCH_HEAD
git -C ../prisma-windows-qa rev-parse HEAD
```

## Preparação e registro

- Use uma conta ou VM descartável com dados fictícios. Não teste em perfis de
  trabalho, não altere o DPI global, não desative proteções e não modifique as
  versões congeladas. Migração histórica foi dispensada. Reinstalação da
  mesma versão não é comprovação de migração.
- Para gerar instaladores localmente, siga os procedimentos de
  [FieldOps](../../products/fieldops/desktop/BUILD-WINDOWS.md),
  [ChangeOrder](../../products/changeorder/desktop/BUILD-WINDOWS.md) e
  [Billable](../../products/billable/desktop/BUILD-WINDOWS.md). Execute o
  [roteiro do gate](../validation/FINAL-WINDOWS-RELEASE-GATE.md), incluindo
  o [lançador controlado do FieldOps](../validation/Start-FieldOpsQa.ps1).
  Para cada novo build, apure o SHA-256 do instalador, do executável
  instalado esperado e do ASAR a partir do pacote recém-gerado antes da
  primeira execução. Não use o manifesto de outro lote.
- O [manifesto de referência](SHA256-CANDIDATAS.txt) identifica o lote privado
  anterior. Instalar por esse manifesto só se o arquivo recebido conferir.
  Um build local pode ter hash diferente; valide e registre o hash efetivo,
  sem atribuir seu resultado ao binário privado de outro hash.
- Maker: o [gerador oficial](../../products/maker-profit-kit/build-maker-profit-kit.mjs)
  requer `@oai/artifact-tool` 2.8.244. Instale a dependência por fonte
  autorizada. Aponte `PRISMA_MAKER_OUTPUT_DIR` para um destino descartável
  fora das releases e execute `node products/maker-profit-kit/build-maker-profit-kit.mjs`
  a partir da raiz. Consulte o bloco Maker no relatório. Sem a versão correta, não troque o gerador pela cópia
  diagnóstica. Resultados sobre um par recém-gerado não homologam outro par
  com SHA diferente.
- Quando uma pendência for resolvida, retire a linha de
  [PENDENCIAS.md](PENDENCIAS.md) e registre o ID e a evidência em
  [HISTORICO.md](HISTORICO.md) no mesmo commit. Registre data, produto, commit,
  hashes, Windows/Excel e escala nativa quando aplicável, cenários executados,
  resultado e referência de evidência sanitizada. Itens sem evidência
  permanecem abertos; não reexecute rotineiramente o que já passou no mesmo
  hash e ambiente.
- Não inclua dados de usuário, anexos privados, binários, planilhas de
  distribuição nem caminhos pessoais nos commits de QA. Para o Handbook, a
  conferência privada e a revisão jurídica são etapas distintas.
