# FieldOps 0.4.1 QA: correções para nova homologação

**Classificação: BLOQUEADO para homologação nativa integral.** O candidato de fontes do ramo de correção não altera o pacote 0.4.1 congelado, os perfis Windows, o banco Live nem os backups existentes. Os testes abaixo usam Chromium no Linux e perfis temporários ou arquivos fictícios.

| Achado | Correção e cobertura |
|---|---|
| FOPS-CUSTOMER-CRUD-02: detalhes só de leitura | O detalhe de cliente ativo oferece **Edit customer**. Nome, tipo, cobrança e notas são editáveis; contatos, locais, anexos e vínculos sobrevivem porque a alteração usa o comando existente e o mesmo ID. Cadastro arquivado continua sem edição. |
| FOPS-CATALOG-CRUD-01: detalhe mostrava só nome | O detalhe mostra os parâmetros do catálogo e expõe **Edit catalog item**. O formulário preserva o tipo, aceita limpar SKU e custo e usa a gravação existente. Não altera algoritmos de cálculo, movimentos históricos nem valores já registrados. |
| Migração/rollback sem versão anterior para a homologação | Foram localizadas fontes e compilação Windows 0.4.0, conferidas contra o manifesto original. O teste de armazenamento executa migração de backups fictícios 0.2.0, 0.3.0 e 0.4.0, persistência na reabertura, interrupção antes da publicação, verificação de anexo e reversão pela cópia preventiva autenticada. Isso não equivale a retroceder o instalador ou abrir backup novo em binário antigo. |

## Evidência e reprodução

- Chrome Headless Shell 143 no Linux: `node --test tests/*.browser.cjs` (com `CHROME_EXECUTABLE`) passou 7/7. O novo cenário abre formulários a partir do detalhe, preserva contato, limpa endereço e SKU/custo, verifica ausência de registros duplicados e reabre após reload.
- `node --test tests/migration-030.test.mjs`: 6/6. O original 0.4.0 **Source ZIP** tem SHA-256 `707c9ec34efd858307841f5597655c2c48b7f40b08efe974fa79a591b7`. O **Windows ZIP** original tem SHA-256 `37a98c8b9668feb2832b7d1f75c58b49947572bb601bf127fa21ffcae3d16e52`. Ambos conferem com o manifesto 0.4.0. Não foram adicionados ao Git.
- Novo fixture `products/fieldops/qa/fixtures/fieldops-040-fictional.pfbak` (SHA-256 `b040ebc196fc23df3eb377884343697deb961160d89df8ddf4cc7184a809921c`): extrair o ZIP de fonte 0.4.0 autenticado pelo manifesto; carregar seu `src/demo.mjs` e seu `desktop/storage.cjs`; chamar `seedDemo(new Date('2026-12-12T17:00:00Z'))`, salvar com revisão 1 em `WorkspaceStore` temporário e exportar `backup('live','previous version')`. A senha é exclusiva do fixture fictício. A cifra usa aleatoriedade; gerar de novo produz bytes diferentes.

## Nova homologação no Windows

Em perfis descartáveis de QA, usar o instalador 0.4.0 de procedência verificada, criar dados fictícios e exportar backup sem tocar os perfis existentes. Instalar o candidato do ramo de correção, restaurar e comparar clientes, catálogo, anexos e relatórios. Editar pela interface e confirmar após reinício. Restaurar a cópia preventiva na mesma versão candidata para comprovar reversão dos dados. Testar a reversão de instalador separadamente, preservando o original e sem importar um backup novo na versão antiga. Instalação/reversão nativas, DPI nativo e offline físico permanecem pendentes.
