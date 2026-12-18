# Revisão documental independente de marca — 18/12/2026

## Medidas realizadas

- Preparadas minutas de licença e privacidade em português e inglês. Os campos
  comerciais desconhecidos ficaram explícitos para evitar compromissos fictícios.
- Preparado checklist de venda, atendimento, direitos de titulares e incidentes.
- Conferido `SetCompressor` nos três scripts NSIS. FieldOps usa zlib; os outros
  dois usam LZMA. Corrigido no fonte o aviso do FieldOps que descrevia LZMA como
  usado no instalador. O aviso anterior permanece no candidato já compilado.
- A auditoria de privacidade da rodada 14 verificou padrões estáticos e
  correspondência de avisos dos pacotes examinados. Isso não demonstra ausência
  de vulnerabilidades nem substitui revisão de cada build final.

## Por produto

| Produto | Evidência e mitigação | Restante |
|---|---|---|
| FieldOps | Inventário de ativos e avisos de terceiros no fonte; dados de demonstração fictícios. Informar proteção opcional de backup e limites do armazenamento local. | Incluir aviso de compressão corrigido no próximo build; verificar hash e testar o pacote resultante. |
| ChangeOrder | Avisos Electron, Chromium e NSIS previstos no pacote examinado. Informar que o backup exportado não é criptografado pelo aplicativo. | Preservar avisos e conferir novamente se houver novo build. |
| Billable | Avisos incluídos no pacote examinado. Captura de atividade fora da candidata testada. Informar que proteção de backup depende da opção escolhida. | Reavaliar privacidade se captura for oferecida futuramente. |
| Maker | Fórmulas e exemplos são educacionais. Evitar promessa de lucro e manter premissas e instruções. | Conferir texto final da oferta e arquivos efetivamente entregues. |
| Handbook | Inventário de fontes e arte registra origens e limitações; fontes OFL têm avisos. | Direitos sobre a capa fornecida dependem da declaração e documentação do titular; originalidade integral não foi certificada. Preservar atribuições. |

## Pendências que dependem de fatos comerciais

Identidade do vendedor, canal de contato, preço, licença, suporte, política de
cancelamento, plataforma, impostos, territórios e tratamento de dados precisam
ser definidos antes de uma venda real. As minutas estão em
[português](TERMOS-DE-LICENCA-RASCUNHO.md),
[privacidade](PRIVACIDADE-RASCUNHO.md) e
[inglês](TERMS-AND-PRIVACY-EN-DRAFT.md). O
[checklist](CHECKLIST-COMERCIAL-PRIVACIDADE.md) registra o procedimento.

## Limites

Não foram alterados nomes, marcas ou arquivos congelados. A correção do aviso
está apenas no fonte e precisa integrar um novo pacote para aparecer ao usuário.
Não houve publicação, contratação ou gasto. A revisão documental oferece apoio
à decisão e não constitui parecer jurídico ou certificação de conformidade.
