# Histórico de homologação

- **15/12/2026:** [relatório do gate final](RELATORIO-2026-12-15.md) preserva
  os testes do lote anterior no Windows e os testes automatizados e verificações
  estáticas das novas candidatas. Nenhum dos resultados em outro ambiente
  equivale à homologação nativa do novo lote.
- **Migração histórica:** dispensada para este gate. Reinstalação da mesma
  versão continua sendo registrada separadamente.

Registre os itens encerrados aqui, com ID, data, commit, hashes, ambiente,
cenários e resultado, e retire-os da lista ativa no mesmo commit.

- **MAK-01 / HB-01:** encerrados conforme evidências comunicadas pelo proprietário em 15/12. Maker validado em Excel pt-BR; verificação técnica do Handbook aprovada. Evidência no commit local de homologação `54dfc61`, não reproduzida aqui. HB-02 permanece aberto.
- **SRC-01:** encerrado conforme reteste Windows CRLF comunicado pelo proprietário: 226 passaram, zero falhas, um ignorado. Correção `c21e1ff`; evidência no commit local `9993dc6`, não disponível no GitHub nesta rodada.
