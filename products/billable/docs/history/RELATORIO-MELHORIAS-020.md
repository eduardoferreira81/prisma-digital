# Prisma Billable 0.2.0: revisão de excelência

Candidato privado. A auditoria independente relatada para 0.1.0 teve 34 aprovações, um teste ignorado e uma verificação bloqueada. Esses números não são da 0.2.0. A 0.1.0 ficou congelada e não é sobrescrita.

| Área | Antes | Nesta revisão |
|---|---|---|
| Interface | Tabela de rentabilidade sempre densa; palavras e valores quebravam | Colunas principais por padrão, detalhes sob demanda, alinhamento numérico, valores íntegros, rolagem interna e contraste |
| Painel | Métricas com pesos semelhantes e resumo de seis meses em tabela | 6 KPIs principais e secundários; gráficos com tabela de valores alternativa; período rápido/personalizado; links de origem. Série faltante é interrompida |
| Profitability | Ordenação e alertas básicos | Comparação de período anterior, prioridade, metas opcionais, explicação dos alertas, composição e origem por cliente/projeto |
| Calendário | Cartões com listas e exemplo de lacunas em UTC | Grade dia/semana, blocos reais, criação direta, edição, mover/redimensionar, alternativa por teclado, lacunas indicativas e sobreposições. Duração sem horário continua sem horário |
| Sessões | Guardas de relógio e lacunas, mas sem sinal nativo de energia | Aplicativo desktop usa sinais de suspensão/retomada do Electron para pedir revisão. Duração incerta nunca é acrescida por esses sinais. Funcionamento real do Windows ainda não verificado |
| Datas | Datas UTC para trabalho posicionado | Fuso IANA configurável, filtros pela data civil, recorte preciso à meia-noite e em transições. Instantes, custos e tarifas históricos não mudam |
| Orçamento | Janela reduzida parecia reduzir o consumo | Orçamento acumulado vitalício, horas do período, estimativa restante e custo final separados |
| Cotação | Resultado textual sem contexto operacional | Resultado em destaque e comparativo com tarifa observada, denominadores explícitos; ponto de equilíbrio, riscos e transferência com confirmação |
| Cobrança | Lista sem busca ou seleção rápida | Busca, selecionar fontes visíveis, subtotal e entrada direta para trabalho não cobrado. Alocações e correções continuam auditáveis |
| Relatórios | PDF de cliente tinha textos `null` e página em branco; escopo por projeto podia mostrar nome de outros clientes | Isolamento do projeto, correção da composição e da impressão; ver os 24 modelos/cópias exportados. CSV preserva escopo e proteção |
| Backup/CSV | Formato portátil não criptografado e mapeamento assistido | Compatibilidade testada com amostra de 0.1.0, perda simulada de espaço, anexos e corrupção. CSV genérico mantido: sem amostras reais representativas para afirmar presets |
| Demo | Dois clientes e três registros | Fictícios em 5+ meses: 71 registros, 3 clientes, 4 projetos, 9 cobranças, recebimentos parciais, atrasos, custos e orçamento |

## Decisões de segurança

**Captura de apps:** indisponível. Comparação direcionada nos documentos; não houve validação autorizada de comportamento nativo, consentimento, exclusões e retenção no Windows. Não existe módulo coletando atividades, títulos, teclas ou conteúdo. Lacunas e recuperação de sessão servem como alternativa manual. Bandeja, notificações e ociosidade local informada pelo sistema foram avaliadas, mas não lançadas. Inatividade de entrada por si só não demonstra que o usuário deixou de trabalhar.

**Backup criptografado:** avaliada a opção de um contêiner distinto, versionado e opt-in usando Web Crypto e uma biblioteca/padrão público. SHA-256 atual detecta erros e não oferece sigilo nem autoria. A opção exige testes de senha incorreta, perda de senha, arquivos truncados, restauração transacional, arquivos grandes e atualização real no Windows; não foi embutida. Guarde .pbak não criptografado em local privado. Não descarte um arquivo legado antes de validar a restauração.

**Compatibilidade:** modelo de dados 1 e origem persistente do desktop preservados. A versão lê o fuso UTC em dados sem fuso até alteração explícita. Não faça downgrade sobre uma cópia de produção sem backup e validação.

## Sem aprovação comercial

Ainda requer auditoria independente da 0.2.0, teste de instalação e atualização de 0.1.0 → 0.2.0 no Windows autorizado, verificação de SmartScreen, tela e energia reais. Nenhuma despesa, nenhum envio comercial ou publicação; os outros produtos ficaram intocados.
