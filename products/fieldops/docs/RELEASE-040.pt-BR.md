# Prisma FieldOps 0.4.0 — candidata privada de refinamento
**12/12/2026 · Prisma Digital**

A 0.3.0 e todas as anteriores foram preservadas. A nota independente preliminar 9,1/10 pertence à 0.3.0; esta candidata não recebeu nota independente nem aprovação comercial.

## Compatibilidade: falha reproduzida e corrigida

A versão congelada 0.3.0 reproduziu `Cannot access 'isWorkspaceCurrency' before initialization` no **Node 22.16.0**. Um exemplo acíclico de três módulos reproduziu a mesma falha: um carregamento síncrono CommonJS tenta ler o export ESM antes de sua inicialização. Não se tratava de corrupção de dados. A correção remove esse caminho, usando um bundle CommonJS gerado a partir dos mesmos validadores de domínio da interface. Entradas e saída da geração são verificadas por hash antes do empacotamento. Não foi suprimido teste de migração nem desativada validação.

| Runtime | Resultado |
| --- | --- |
| Node 22.16.0 oficial, Linux | 156 aprovados, 0 falhas, 0 ignorados. |
| Node 24.24.0, Linux | 156 aprovados, 0 falhas, 0 ignorados. |
| Electron 45.7.0 oficial em Linux, Node incorporado 24.23.0 | 156 aprovados, 0 falhas, 0 ignorados no modo Node com binário QA oficial não modificado. Não valida o Windows nem a interface nativa do Electron. |
| Node 22.16.0 sem o carregamento experimental de ESM por `require` | Verificações de armazenamento/interop iniciais passaram independentemente do caminho antigo. |
| Aplicação via Chromium 159/Linux | 22 testes de interface aprovados, 0 falhas/ignorados, além da jornada de base reexecutada. |

## Avanços e evidências

- **Orçamento:** até três grupos independentes de alternativas e adicionais opcionais; comparação de preço/custo/margem, termos revisionados e conversão seletiva única. Testes cobrem oito combinações de um orçamento de dois grupos mais um adicional. O PDF aceito conciliou **US$1.002,77** e não expôs custos. O formato histórico da 0.3.0 foi preservado.
- **Agenda:** paginação por profissional e por atendimento, controles acessíveis no teclado e fallback clicável em sobreposições. Chromium alcançou o último atendimento em uma base com **87 profissionais e 203 visitas sobrepostas**, além das regressões de conflito e reatribuição. O arraste com mudança de página não é automatizado: use o diálogo de edição. A janela temporal de cada visão continua válida.
- **Planejamento:** período histórico de 30/90/180 dias, tamanho/amplitude da amostra, mediana, P10–P90 e IQR. Estimativas são omitidas se houver menos de oito durações válidas ou menos de três datas. A capacidade é uma simulação por janelas contínuas de disponibilidade, descontando folgas, visitas e deslocamento já registrado. Não prevê demanda, não infere sazonalidade, não rejeita nem remarca automaticamente.
- **Relatórios:** combinação aprovada de ordens, visitas e liquidação, com cálculos de desvios, agrupamentos, subtotais, visualização, PDF e CSV. Duas visitas de uma única ordem não duplicam os US$1.000 faturados ou os US$300 recebidos. Campos externos e filtro obrigatório de cliente seguem separados. Não há SQL ou junções livres.
- **Bandeja:** consentimento separado para alertas quando minimizado, desativado por padrão; monitor local e somente leitura. Demo não notifica; Close encerra; Quit explícito. Testado com transporte substituto e simulação de API do SO, não com notificações nativas Windows.
- **Migração:** restauração de arquivos protegidos produzidos pelas versões 0.2 e 0.3, inclusive anexo idêntico em bytes na 0.3. Cópia preventiva verificada antes de substituição, interrupção simulada e reabertura aprovadas. No Node 24, ensaio de armazenamento reexecutou 100 mil ordens e 24 MiB de anexos.
- **Integridade:** setup não assinado, preparado para instalação isolada; imagem, recursos, fuses ASAR e binários conferidos estaticamente. O logotipo aprovado é byte a byte idêntico à 0.3.0.

## O que continua pendente

1. **Windows nativo:** nenhum instalador, SmartScreen, impressão, notificação, bandeja, reinstalação ou atualização no lugar foi executado em Windows. Incluí roteiro separado. A interface nativa Linux tampouco foi validada; o ambiente negou o socket local do processo único. O teste Chromium e o modo Node do Electron são evidências diferentes.
2. **Criptografia dos dados ativos e atualização no lugar:** avaliadas, não adicionadas a esta candidata. As cópias protegidas usam a criptografia existente; o banco ativo continua sem criptografia do aplicativo. A instalação 0.4 QA é paralela e não reusa nem sobrescreve o perfil das versões anteriores. Consulte SECURITY-UPDATE-040.md e o roteiro Windows.
3. **Comparação:** a documentação de Jobber e ServiceTitan foi reavaliada e comparada com jornadas reais locais. Acesso autenticado e medição direta entre produtos não foram feitos. Não se atribuiu paridade, superioridade ou nota 9,5/10.
4. Nada foi publicado, não houve gastos, outras versões e produtos foram preservados. Auditoria independente e avaliação profissional continuam condições antes de usar como edição comercial.
