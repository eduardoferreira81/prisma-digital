# Prisma FieldOps 0.3.0 — candidata privada para auditoria
**12/12/2026 · Prisma Digital**

Esta candidata parte da 0.2.0 preservada, cuja auditoria independente informou 111 testes aprovados e nota preliminar 8,8/10. A 0.3.0 não substitui as versões anteriores e não recebeu nota independente. O logotipo Midnight Premium aprovado é o mesmo arquivo, SHA-256 `8f4ac9cb068227cc96f722f58f05b099241f109ff107ec96d61a24acfa18fda7`.

| Entrega | Evidência e comportamento |
| --- | --- |
| Agenda semanal | Matriz por profissional e dia, dias anteriores/seguintes, cards compactos, ocupação, conflitos e filtros. Arraste semanal mostra destino e pede confirmação; cancelar não grava. Teclado abre a edição; horário ambíguo exige escolha. |
| Inteligência e painel | Estimado versus realizado, desvio, produtividade por categoria/profissional, utilização, gargalos, conversão por coorte, retornos/garantias, rentabilidade por cliente/serviço/profissional e histórico mensal. Mediana/faixa central exigem ao menos cinco visitas concluídas com par de medições. Não são previsões. Trabalho compartilhado é agrupado uma vez, sem duplicar receita. Complementos do painel são persistentes; os seis indicadores principais permanecem. |
| Relatórios | Modelos reutilizáveis com colunas escolhidas, filtros, agrupamento, ordenação e totais, sobre fontes aprovadas. Relatório interno: 92 itens; o cenário em USD reconciliou US$2.745,00 no PDF de cinco páginas e CSV. Relatório externo exige um cliente e exclui custos, outros clientes e nomes internos de layouts. |
| Inspeções | AND/OR, comparações numéricas, presença/ausência e seções condicionais. Referências só a campos anteriores válidos; histórico preservado e campo de cliente não depende de resposta interna. |
| Alertas locais | Filas de manutenção, estoque líquido de reservas, garantia, acordo prestes a vencer e atividades pendentes. Notificação nativa é opcional, genérica e desativada por padrão; sem dados de clientes, alterações de agenda ou mensagens externas. Testou-se o fluxo com transporte de teste, não o toast no Windows. |
| Moedas | Quinze códigos operacionais, 0/2/3 casas, com unidade mínima inteira, sem câmbio ou totais mistos. Chromium: JPY e KWD da configuração ao relatório, persistência e bloqueio de precisão/alteração incompatíveis. Uma moeda por workspace, definida antes dos registros monetários. USD legado permanece USD. |
| Migração | Restauração de arquivo gerado pela 0.2.0 em perfil separado; proteção de dados da origem, autenticação de cópia preventiva antes de substituir Live, validação e reversão testadas diante de interrupção antes da publicação. Também passou a restauração da 0.1.0. |
| Profundidade | Orçamento com alternativas pode revisar escopo, contingência, desconto e alíquota informada sem mudar o aceite histórico. Permanece uma lista de alternativas mutuamente exclusivas. Compras, estoque, acordos e garantias foram preservados e agora alimentam relatórios, análises ou alertas locais. |

## Verificações concluídas

- **142 testes Node, 0 falhas e 0 ignorados**, incluindo os 111 da 0.2.0. **17 testes de interface no Chromium/Linux**, mais a jornada ponta a ponta da base reexecutada. Testes de disco usaram o armazenamento real, por transporte de QA onde aplicável. Logs consolidados em `qa/030-*.log`.
- Agenda densa com **84 profissionais e 2.400 atendimentos**: modelo 71 ms e geração da marcação 52 ms nessa execução Node; não são tempos de interação Windows. A matriz informa linhas omitidas e o filtro recupera o profissional fora do limite de exibição. Painel com seis indicadores acima da dobra conferido em 1366×768, 1280×720 e 1000×640 via Chromium.
- Armazenamento de **100.000 ordens + 24 MiB de anexos**: arquivo protegido com 54.934.021 bytes. Ensaio Linux x64/Node v24.24.0 em ambiente AMD EPYC 9V74, cerca de 9,7 GiB de RAM visível: gravar 372 ms; gerar cópia 1.136 ms; conferir 835 ms; restaurar 375 ms; pico RSS da execução 614.920 KiB. Não são garantias de desempenho.
- PDF: exemplos de orçamento extenso, relatório configurável paisagem e documento externo PDF, com registros verificáveis, cabeçalhos repetidos e sem campos privados. Impressora, escalas de sistema e caixas de diálogo Windows não foram exercitadas.
- Instalador x64 sem assinatura e **isolado**; verificação estática de execução PE, conteúdo empacotado, integridade ASAR e bytes da versão em `qa/030-windows-static.log`. Não houve execução nativa; roteiro separado.

## Limites e pendências

- **Auditoria independente e Windows x64 nativo são os próximos marcos**, incluindo SmartScreen, impressão, notificação nativa e migração em sistema real. Não desativar mecanismos de segurança. Instalação paralela não é upgrade no lugar. Não publicar nem considerar aprovado comercial ou juridicamente.
- A agenda semanal tem limite explícito de 81 linhas com a fila não atribuída e 200 itens por célula; use o filtro para localizar demais profissionais. Não inclui otimização de rota, agendamento automático ou sincronização de equipes.
- A inteligência exibe padrões observados e comparação temporal, não sugere duração como fato nem cria uma previsão de sazonalidade. O construtor tem fontes e campos aprovados, não SQL livre, junções arbitrárias ou permissões multiusuário.
- A notificação é, no máximo, uma vez por dia do calendário do workspace por sessão do aplicativo aberta e visível. Não há serviço que rode com o app fechado, envio externo ou execução automática de tarefas operacionais.
- Não há conversão cambial nem múltiplas moedas no mesmo workspace. Cópia protegida não criptografa o banco ativo. Backups mais novos não devem ser abertos em versões antigas. Migração é explícita, sem atualização comercial automática.
- Comparação com 15 concorrentes documentada, com atualização para Jobber e ServiceTitan. Tempo comparativo autenticado, paridade e nota 9,5/10 continuam não verificados. Nenhuma despesa, publicação ou alteração de outro produto.
