# Prisma Billable 0.3.0 | Roteiro de validação nativa Windows

**Status: validação nativa pendente.** O instalador Windows x64 foi empacotado; inspeção estática do pacote e execução em Chromium/Linux não comprovam instalação, execução ou segurança no Windows. O candidato é destinado à auditoria, não à venda.

## Preparação

- Usar uma máquina ou VM Windows x64 autorizada, preferencialmente um snapshot limpo, com conta padrão. Não usar dados pessoais nem workspace de produção.
- Registrar edição/build do Windows, arquitetura, CPU/RAM, origem do binário, versão, condições de rede, fuso e escala de tela. Registrar o SHA-256 com `Get-FileHash -Algorithm SHA256 .\Prisma-Billable-0.3.0-Setup-x64.exe` e comparar com o manifesto do pacote. Divergência é bloqueante.
- Capturar telas com dados fictícios e sem nomes de usuário, identificadores de dispositivo ou dados pessoais visíveis. Nunca desligar SmartScreen, Smart App Control ou antivírus, nem contornar uma política de execução. A soma verifica os bytes, não a identidade do publicador. Não alegar assinatura digital para este candidato.
- Fazer a tentativa de abertura no estado de segurança/rede normal, registrar se algum aviso aparece e só prosseguir quando a política do ambiente permitir. Fazer rodada de operação offline depois e, se possível, repetir a instalação offline em snapshot autorizado.

## Roteiro

| ID | Execução | Resultado esperado |
|---|---|---|
| W01 | Abrir o instalador em Windows limpo, sem Node.js externo. Anotar resultado e eventual tela de segurança (texto, publicador, origem/estado de rede). | Instalação por usuário, sem pré-requisitos externos. Se uma política impedir abertura, marcar bloqueado; não aceitar o caso por inspeção de pacote. |
| W02 | Testar atalhos Área de Trabalho e Iniciar. Abrir uma segunda vez com a primeira sessão ativa. Encerrar pela janela e reabrir. | Ambos iniciam o mesmo app; a tentativa duplicada não cria segunda instância editável. A sessão reabre sem perda de dados. |
| W03 | Desconectar a rede. Abrir a demonstração, sair e criar cliente, projeto por hora e um registro no workspace real de teste. Encerrar, reiniciar o Windows e reabrir ainda offline. | Demo não contamina o workspace; edição/consulta offline e dados persistentes. Nenhum cadastro externo ou runtime separado. |
| W04 | Iniciar e pausar atividade, retomar e fechar normalmente; em rodadas isoladas, encerrar inesperadamente e recuperar após reinício, suspensão de menos de 30 s, suspensão com janela minimizada, hibernação (se disponível), repetição de ciclos de energia, virada de dia, troca de fuso, horário de verão e alteração do relógio da VM. | Preservar evento/duração recuperável; sinalizar ambiguidades para revisão sem inventar duração nem faturar automaticamente. Registrar o comportamento observado em cada rodada. |
| W05 | Usar os valores da seção abaixo, mais uma cobrança parcial, desconto explícito, valor sem custo e tentativa repetida de alocar o mesmo item. Registrar reversão e inspecionar histórico. | Resultados batem com as referências, duplicidade não passa, custo ausente não vira zero, valores alocados não sofrem edição silenciosa. |
| W06 | Gerar relatórios interno e para cliente com logotipo da empresa fictícia, inclusive documento longo. Testar salvamento nativo, reabertura dos PDFs e CSV, cabeçalhos, paginação, acentuação e ausência de valores internos na cópia externa. | Arquivos legíveis com cabeçalhos e sem cortes. A limitação de 5.000 linhas para PDF/prévia é indicada; CSV preserva as linhas filtradas. |
| W07 | Adicionar comprovante fictício, gerar .pbak, conferir abertura do diálogo e salvar fora do perfil. Restaurar em outro perfil/snapshot. Conferir registros, vínculos, valores e hash do comprovante. Em cópias separadas, testar arquivo truncado e backup de produto diferente. | Restauração íntegra após confirmação explícita de substituição. Arquivos inválidos são rejeitados sem modificar o workspace. Backups simples e criptografados devem restaurar os mesmos dados. |
| W08 | Com **0.2.0 → 0.3.0**, fazer backup, encerrar e instalar a versão posterior. Conferir atalhos, dados, histórico, comprovantes e mesma origem de armazenamento. Tentar atualização com app aberto, apenas como permitido pelo instalador. | Dados permanecem íntegros; nenhuma instância concorrente ou versão parcial compromete os dados. Reinstalação da mesma versão não conta como atualização; se uma versão estiver indisponível, marcar impedido. |
| W09 | Desinstalar pelo Windows, conferir atalhos e diretório de instalação removidos, reinstalar e revalidar a recuperação do workspace. | Remoção do app sem remover silenciosamente dados do usuário. Comparar com backup, sem excluir manualmente a pasta de dados. |
| W10 | Navegar pelas dez áreas e pelo calendário só por teclado, ajustar escala do Windows (por exemplo, 125% e 150%), diminuir a resolução e experimentar os diálogos principais. | Sem foco perdido, controles ocultos ou texto essencial truncado. Registrar etapas exatas e imagens de qualquer defeito. |

## W11: Falta de espaço em VM descartável

Use volume de teste autorizado com limitação de quota, sem impactar a máquina do comprador. Verifique que uma restauração sem espaço falha sem substituir a revisão anterior e que os anexos anteriores continuam legíveis. Não simular enchimento do disco de produção.

## W12: Backup protegido offline

Gerar backup com senha com comprovante, salvar externamente, copiar para outro perfil isolado e rodar offline. Tentar senha incorreta, cópia truncada e senha correta. Conferir que senha incorreta/corrupção não grava nada, que cancelar após desbloquear não altera a revisão, e que somente a confirmação explícita restaura os bytes. Abrir um backup sem senha 0.2.0 e manter o original. Nunca incluir senhas em capturas ou logs. Não considerar a opção como criptografia do workspace.

## W13: Calendário, cobrança e importação

Conferir seis KPIs na primeira dobra a 1366×768 e repetir a 125%/150%; inspecionar valores e filtros por teclado. Usar jornada curta e desativar um dia da semana. Confirmar legenda e contraste da grade, sem valores literais indevidos. Testar cobrança e recebimento em meses diferentes, incluindo estorno. Se houver exportação Clockify autorizada, testar somente o perfil suportado e comparar com o original. Confirmar que a distribuição não oferece captura de aplicativos.

## Valores financeiros de referência

- **A:** 10 h faturáveis a US$ 100/h, 2 h não faturáveis, custo de US$ 30/h em todas: US$ 1.000 produzidos, US$ 360 de custo, US$ 83,33/h efetivos, US$ 640 de resultado e 64% de margem. Conferir a atribuição de receita no período aos registros trabalhados.
- **B:** projeto de preço fixo atribuído de US$ 1.000, 40 h a US$ 30/h de custo, despesa não recuperada de US$ 100: US$ 25/h efetivos, −US$ 300 de resultado e −30% de margem.
- **C:** cobrança de US$ 1.000, recebimento de US$ 400 e estorno de US$ 100: recebido líquido de US$ 300 e saldo de US$ 700.

## Registro da rodada

Para cada ID: **ambiente e versão | aprovado / reprovado / bloqueado / não executado | passos e valores observados | evidência | impacto**. Em W04 registrar cada condição separadamente. Em W08 registrar SHA-256 e versões de origem/destino. Uma ausência de alerta em uma configuração não garante ausência em outras; citar o contexto em que ocorreu. Não liberar o produto se instalação, persistência, atualização ou integridade de backup seguirem sem evidência crítica.
