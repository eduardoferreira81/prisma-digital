# Gate final de homologação Windows

Para começar pelo estado atual, consulte o [índice permanente de homologação](../windows-final/README.md) e a lista de pendências do ramo QA.
Ponto de partida: ramo `qa/first-release-closure`, commit
`5349250d69d6481e93fae6c0823e6732ab69c39e`. Preservar originais e perfis reais.
A comprovação sempre vale para o hash executado e o cenário registrado.

## FieldOps: bloquear seleção incorreta

1. Use uma VM/snapshot ou conta Windows descartável dedicada com nome
   `PrismaQA-<id>`. Não reutilize nem converta a conta habitual. Registre o SID
   da conta descartável separadamente; nunca use o SID da conta de trabalho.
2. Confira o hash do **instalador**, a partir do manifesto fornecido com a
   candidata. Instale na pasta padrão por usuário, com abertura opcional
   **desmarcada**. Não selecione EXE de Download, Downloads, estágio, extração,
   histórico de Atalhos, `.staging` ou `.previous`. Não renomeie artefatos.
3. Use `Start-FieldOpsQa.ps1` com o hash do **EXE interno** e do **app.asar**
   retirados do manifesto daquela candidata, não calculados do arquivo
   instalado que se deseja validar. Sem `-Launch` o script inspeciona e não
   executa. Compare o resultado antes de adicionar `-Launch`.
4. O script usa a pasta de programas dessa conta, confere nome/versão do PE,
   rejeita aliases, confere os hashes e não aceita um processo de mesmo nome
   já ativo na sessão. Com `-Launch` observa o PID, a primeira janela e as
   pastas da candidata. Não termina processos, não altera DPI, SmartScreen,
   antivírus nem os dados existentes. O resultado de pastas é evidência
   auxiliar: não substitui monitoramento de acesso a arquivos ou teste de
   persistência com dados fictícios.
5. Para a opção automática de abrir, em cenário descartável separado, confira
   pelo gerenciador de processos o instalador pai e o mesmo EXE/versão/PID;
   não misture com a aprovação do fluxo manual. Para atalhos, confira o
   destino sem abrir o atalho antes de validar o digest do destino.

Não atribuir raiz definitiva aos dois incidentes sem logs que relacionem
hash, caminho, versão, horário, PID/parente, perfil conhecido e ação anterior.
O bloqueio por caminho/hash evita repetir a ambiguidade na próxima sessão.

## Registro por produto e por candidato

- Instalação, reinstalação, atalhos, abrir marcado e desmarcado, desinstalação
  gráfica: registrar separadamente. Confirmar preservação de dados fictícios.
- Usar ambientes que já estejam configurados em 100%, 125% e 150% para
  avaliações de DPI. Não alterar configuração global. Ausência de um
  ambiente dessa escala = não testado.
- SmartScreen: registrar apenas o comportamento observado, mantendo-o ativo;
  assinatura Authenticode confiável e reputação continuam separadas. Sem compra.
- ChangeOrder/Billable: o ramo de referência já habilita integridade ASAR;
  confirmar no novo pacote e testar a inicialização, gravação, reabertura e
  exportação no Windows real. Não transferir o resultado de outro binário.
- Maker: manter os arquivos congelados. Conferir o gerador e dependência
  oficiais, os hashes produzidos e o uso do mesmo par no Excel pt-BR nativo.
- Temas: claro, escuro, seguir Windows, mudança sem reinício, persistência
  por perfil e atualização sem perda. Separar Chromium e execução nativa.

**Evidência ainda necessária:** relatório e complemento mais recentes de
15/12, e artefatos do G7 quando não estiverem versionados ou anexados. Sem isso
não reconhecer aprovação nativa nem reiniciar por padrão testes já aprovados.

### Procedência da homologação recebida

O parecer e complemento de 15/12 registram abertura/fechamento dos três
aplicativos em cópias isoladas a 125% nativo, e instalação, reinstalação e
desinstalação silenciosas nos builds locais identificados, não no novo lote.
O PDF do FieldOps contém duas ordens em uma página; impressão nativa não foi
testada. Migração histórica foi dispensada e não será repetida por padrão.
Não houve captura a 125% nativo nem teste de SmartScreen.

O mecanismo de abertura visual resolveu a instalação anterior e alterou
horários de sete arquivos de cache; não há evidência de alteração nas
workspaces. O parecer registra também o destino padrão ocupado e preservado.
Não há log do segundo evento que permita identificar seu executável e PID.
Não se deve abrir a instalação anterior nem corrigir seus arquivos.
