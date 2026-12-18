# SRC-01: checkout com CRLF

Reprodução em clone limpo no Linux, Node 24.24.0, com
`core.autocrlf=true` já configurado antes do primeiro checkout. O clone
reproduz a conversão Git usada no Windows, mas não é execução em Windows.

- FieldOps: um verificador rejeitou o bundle gerado do desktop porque o Git
  mudou os bytes que o SHA-256 cobre. O bundle e suas entradas passaram a
  preservar os bytes do Git; não houve regeneração, ajuste de hash ou tolerância
  a bytes modificados no verificador.
- Billable: dois testes rejeitaram a fixture original 0.1.0 porque o Git
  converteu os bytes do arquivo de backup detectado como texto. Todos os
  arquivos `.pbak` e `.pfbak` nas duas pastas de fixtures ficam fora da
  conversão. Nenhum backup foi regravado.

Antes: 222 aprovações, 3 falhas, 1 ignorado. Depois, em outro clone limpo:
226 aprovações, nenhuma falha, 1 ignorado, incluindo a nova regressão
de bytes preservados. Arquivos de teste não protegidos continuaram como
CRLF: a correção não desativa a conversão globalmente.

Em um checkout descartável da revisão que contém o patch:

```powershell
git ls-files --eol -- products/fieldops/desktop/validators.cjs products/billable/tests/fixtures/from-billable-010.pbak
node --test qa/validation/source-checkout.test.mjs products/fieldops/tests/module-interop-040.test.mjs products/billable/tests/billable-storage.test.mjs products/billable/tests/protected-backup.test.mjs
```

Use um novo checkout ou worktree para não reutilizar arquivos extraídos com
as regras antigas. Se a validação da revisão local (que contém o relatório
do Codex) passar, mova SRC-01 para o histórico com evidência. O patch não
altera os gates nativos, as aprovações editoriais, os produtos congelados,
os instaladores existentes ou o ambiente Windows.
