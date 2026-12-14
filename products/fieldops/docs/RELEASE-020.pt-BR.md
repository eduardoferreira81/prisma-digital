# Prisma FieldOps 0.2.0 — candidata privada de integração
**12/12/2026 · Prisma Digital · Aguardando auditoria independente e validação nativa no Windows**

A 0.1.0 permanece congelada no commit `2fc1b92003fecad4f0d89d68add73b66867f6450`. Esta candidata integra as etapas anteriores de compras, estoque, capacidade e alternativas; não substitui o instalador anterior e não é uma publicação.

| Área | O que pode ser testado nesta edição | Evidência principal |
| --- | --- | --- |
| Visão geral | Seis indicadores prioritários, detalhamento até registros, tendências operacionais e financeiras, intervalo atual e anterior equivalente, capacidade e ocupação. Receita de conclusão, faturamento e caixa são separados. | Chromium: seis indicadores acima da dobra em 1366×768, 1280×720 e 1000×640. |
| Agenda | Grade diária por profissional e semanal por dia, duração proporcional, horários úteis/folgas, conflito, movimentação por mouse e alternativa pelo teclado. | Arraste válido, sobreposição rejeitada, reatribuição por teclado, persistência e testes de horário de verão. |
| Orçamentos | Linhas adicionadas/removidas dinamicamente; escopo reutilizável; 2–6 alternativas com múltiplas linhas, adicionais opcionais, revisão, proposta comparativa e conversão seletiva. | 65 linhas inseridas pela interface e reutilizadas; PDF de duas páginas com cabeçalhos repetidos; rejeição de dupla conversão; custos internos excluídos. |
| Compras e estoque | Fornecedor, pedido e recebimento parcial, devolução, transferência, reserva, conciliação e reposição estimada. Registros no mesmo estoque, sem compra ou envio externo. | Jornadas de compra e estoque com uso reservado; custo histórico postado uma vez; restituição com cópia protegida. |
| Inspeções | Editor visual, seções reutilizáveis, campos condicionais, versões históricas, anexos fotográficos, campos internos. | Foto vinculada à ordem; condição ativa exige a resposta; PDF cliente sem campos privados. |
| Acordos e garantias | Acordo sobre plano recorrente, vigência, limites, renovação, garantia declarada e retorno vinculado à ordem original. | Geração fora da vigência rejeitada sem alterar registros; custo de retrabalho de US$35 preservado ao reabrir. |
| Relatórios | Novos relatórios internos de pedidos, entradas/devoluções e disponibilidade, filtros de fornecedor/local/ordem conforme relatório. | CSV de 92 linhas e PDF paisagem de quatro páginas com cabeçalhos repetidos e reconciliação de 274.500 centavos; exemplo para cliente sem dados alheios. |

## Testes e desempenho
- **111 testes Node passaram, 0 falharam, 0 ignorados**, incluindo os 61 testes de base. Dez jornadas focadas no Chromium/Linux passaram, mais a jornada de ponta a ponta da versão de base reexecutada e um teste separado de restauração do backup 0.1.0. Use os registros consolidados em `qa/020-*.log`, não a soma dos logs por módulo.
- O armazenamento real em disco foi usado nos testes selecionados com transporte de teste; a regressão de navegador também verifica IndexedDB, reabertura, demo isolada e operação da sessão sem internet. Node e Chromium em Linux não substituem Windows nativo.
- Ensaio sintético: 100.000 ordens históricas, seis anexos (24 MiB), arquivo protegido de 54.934.021 bytes. Node v24.24.0, Linux x64, CPU hospedeira AMD EPYC 9V74 apresentada ao ambiente, ~9,7 GiB de RAM visível. Nesta execução, salvamento 533 ms, backup protegido 1.702 ms, abertura 803 ms, restauração 347 ms, pico RSS do processo de teste 727.752 KiB. Valores de uma execução, não SLA nem benchmark de Windows ou de interface. Consulte `qa/020-node.log`.
- Exportações PDF: geração real no Chromium com Poppler para contagem de páginas, texto, repetição de cabeçalho e privacidade. Impressora e diálogos nativos não foram exercitados. Instalador isolado preparado no Linux, com verificação estática separada em `qa/020-windows-static.log`.

## Limites e próximos gates
- Windows x64: instalação, SmartScreen, impressão nativa e diálogos, escala de 125%/150%, reinstalação e teste de atualização comercial ainda não executados. O instalador é unsigned. Esta instalação paralela não faz atualização no lugar nem migração automática; restaure somente uma cópia de teste. Não desative proteções.
- Agenda: Semana usa colunas de dias e filtro de equipe, não uma matriz equipe × dias. Ajustes de agenda exigem ação do operador; sem roteirização ou GPS remoto. Limite de renderização: 200 blocos por coluna.
- Orçamentos: até 1.000 linhas no conjunto; até 250 por opção/pacote e 50 adicionais. Um grupo de opções mutuamente exclusivas. Pacotes são snapshots; não aplicam automaticamente preços novos de catálogo. O recebimento de aceite é manual, sem portal.
- Inspeções: uma condição de igualdade por campo, em resposta anterior compatível. Até 100 campos; até 30 fotos por campo e 60 por inspeção. Seções vindas de outros modelos precisam reconfigurar dependências externas. Não há captura nativa de câmera.
- Acordos: um por plano, renovações contíguas, geração manual; o aplicativo não decide cobertura jurídica. Sugestões/alertas são locais quando o painel está aberto, sem envios externos. Indicadores e modelos de relatório selecionáveis, não editor livre de KPIs ou de relatórios nesta versão. Falta estimativa preditiva de duração e automação agendada em background.
- Backup protegido não criptografa o banco ativo. USD apenas. Indicadores são operacionais e de análise, não aconselhamento nem registros fiscais certificados; nenhuma promessa de resultado.
- Evidência comparativa ainda documental. A avaliação anterior de 7,8/10 é da 0.1.0; não se atribuiu uma nova nota, paridade ou superioridade. Aprovação comercial e revisão jurídica profissional seguem pendentes. Zero gasto; nenhuma publicação.
