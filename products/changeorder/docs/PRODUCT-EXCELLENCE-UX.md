# Prisma ChangeOrder | Auditoria de experiência
**Escopo:** espaço local em inglês para registrar, aprovar, comprovar e cobrar adicionais. Não é ERP, emissor de fatura, serviço de pagamentos nem plataforma de assinatura.

## Auditoria por fluxo
| Área | Atrito observado no ponto de partida | Tratamento e critério |
|---|---|---|
| Primeiro acesso | Orientação em uma faixa sem continuidade; quem chega sem dados encontra indicadores zerados antes de saber o que fazer. | Três passos com contexto, estado e próxima ação. O último abre diretamente o editor. O modo de demonstração continua separado. |
| Dashboard | Dez cartões com o mesmo peso; valor aprovado, faturado e recebido são facilmente confundidos. | Quatro indicadores de cobrança primeiro; contagens e aprovações abertas sob demanda. Explicação diferencia trabalho não faturado de valor faturado e não pago. Gráfico mantém texto e contagem sem depender de cor. |
| Busca e lista | Voltar à lista e paginar podia deixar foco solto. Não havia distinção clara entre botão inativo e acionável no limite das páginas. | Anúncio de contagem, controles desativados nos extremos e foco recuperável no resultado. Busca global, filtro por cliente/projeto, período, status e lista arquivada preservados. |
| Cadastro rápido | Seleção desnecessária com um único projeto e todos os campos opcionais no mesmo plano visual do título. | Projeto ativo único ou escopo já selecionado é aproveitado. Foco inicial no título. Descrição, motivo e notas agrupados; estimativa visível sem ser requisito para salvar rascunho. |
| Cliente e projeto | Dependência entre eles pode parecer redundante para o autônomo; cadastro precisa de foco e remoção protegida. | Orientação explica a sequência e por que ela existe. Verificar diálogo, cancelamento, erro, arquivo/reabertura e associação correta; não introduzir cadastros paralelos. |
| Ordem, aprovação e anexos | Registro de aprovação pode ser confundido com assinatura; nome do arquivo nem sempre explica o que prova. | Linguagem explícita de registro externo/manual; cartões mantêm o histórico, e seleção da evidência deve ser controlada na emissão, sem expor todos os anexos ao cliente. |
| Cobrança e recebimentos | Sem correção auditável, corrigir um erro podia exigir contornar o fluxo. | Retificar/estornar sem apagar a origem; testar referências, motivo e valores líquidos em cada superfície, inclusive quando o estorno reabre saldo. |
| Relatórios | Boa cobertura de seis relatórios, mas fotos e identidade da compradora não estavam disponíveis. | Distinguir perfil da empresa e marca do produto; revisar preview, PDF, textos longos e páginas seguintes sem envio externo. |
| Settings e restauração | Teto de 40 MiB aproxima o usuário de um limite sem relação com o espaço disponível; linguagem de substituir precisa ser inequívoca. | Backup portátil deve escalar além do teto anterior e ser verificável; arquivo corrompido não deve alterar dados. Cópia não é criptografada; importação substitui e não mescla. |
| Teclado, zoom e toque | Tabelas largas e navegação horizontal no telefone requerem atenção; foco, contagem e alertas precisam de saídas textuais. | Checagem no navegador nas seis áreas, 320 e 390 px; não confundir com certificação formal. Tabelas podem rolar dentro do próprio painel. |
| Identidade | Ajustes de fluxo não dependem de redesenhar marca. | Mantém PNG aprovado, paleta Midnight Premium e interface em inglês. Personalização só no documento. |

## Jornadas sintéticas (sem dados de clientes reais)
- **Autônomo no primeiro dia:** cliente → projeto → rascunho; simular fechamento no meio da digitação, reabrir e recuperar. O rascunho não é um pedido enviado.
- **Equipe de reformas:** vários projetos e ordens contemporâneas; localizar por cliente, procurar entre páginas e revisar a carteira sem confundir status da ordem com cobrança.
- **Subempreiteiro:** finalizar serviço, faturar parcialmente, receber, corrigir erro de valor/referência, estornar e reconciliar valor líquido, saldo e auditoria.
- **Obra com fotos:** tamanho representativo de backup além do teto antigo, selecionar só evidências relevantes, exportar PDF e recuperar em perfil independente, rejeitar cópia danificada.
- **Restauração operacional:** preservar arquivo separado e checar isolamento do demo, retomada offline, transferência de perfil e atualização de schema. A promoção a candidato comercial requer teste do instalador em Windows; simulação de navegador não valida Windows.

Esta revisão não mede tempo economizado de compradores reais. Validação cronometrada com empreiteiros, variação de tecnologias assistivas e SmartScreen são etapas distintas.
