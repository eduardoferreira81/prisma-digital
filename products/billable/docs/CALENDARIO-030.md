# Calendário e estados opcionais · Prisma Billable 0.3.0

## Comportamento
- A semana de 7 a 13 de dezembro de 2026 no workspace demonstrativo foi reproduzida em Chromium para 0.2.0 e 0.3.0. Na 0.2.0, `Node.append()` transformava os argumentos opcionais `null` em nós de texto quando a lista de blocos adicionais não existia ou a lista de entradas sem horário tinha até 50 itens. Na 0.3.0 ambos os caminhos omitem os nós ausentes.
- O botão **Work hours**, no calendário, ajusta os dias da semana, o início e o fim em horário civil local e o limiar de 15–240 minutos. Desmarcar todos os dias desabilita o sombreamento. A preferência persiste no workspace e passa pelo validador antes da restauração; backup sem essa preferência mantém a regra anterior (09:00–17:00, todos os dias, 60 minutos).
- Lacunas são ausência de registro posicionado dentro da jornada, não uma afirmação de trabalho realizado ou perdido. Jornadas devem iniciar e encerrar no mesmo dia. Em dias descontínuos e quando o horário de início/fim não existe por mudança de relógio, não se estima uma lacuna. No horário repetido, usa-se a primeira ocorrência do começo e a última do fim dentro do único intervalo civil, se ambas existem.
- Horários foram acrescentados aos blocos que têm altura suficiente. Projetos têm marcadores de cor, rótulos, títulos acessíveis e nomes completos disponíveis na edição. Blocos curtos conservam altura proporcional, mas também ficam em **Additional calendar entries**, com controle de tamanho normal, horário completo com fuso e edição por teclado. A mesma seção acolhe os excessos de densidade e dias descontínuos. Até 50 itens daquela lista são exibidos por dia; o módulo **Time** continua sendo o acesso à lista completa.
- Registros que atravessam a meia-noite conservam instantes e aparecem recortados nas datas civis correspondentes. A via alternativa de edição permanece disponível para blocos elegíveis; cortes e blocos sem altura suficiente não são manipulados como partes independentes. Sobreposições têm borda tracejada, texto e nome acessível.
- Movimentos e redimensionamentos continuam protegendo as entradas ligadas a cobranças e o histórico de tarifas, com verificação de status antes de salvar.

## Evidência
- [Semana renderizada no app](evidence/weekly-calendar.png) e [preferência de jornada](evidence/calendar-work-hours.png), Chromium 159.0.8154.59 em Linux.
- Testes de domínio: 9/9 incluindo 100.000 entradas sintéticas sobrepostas, validação de configuração restaurada, virada civil, horário de verão e limiar em UTC−3.
- Teste Chromium: 1/1 com salvamento/reabertura de calendário e preferências por meio da interface real, dez telas de workspace vazio sem texto literal `null`, `undefined`, `NaN` ou `Invalid Date`, teclado, bloco de cinco minutos, sobreposição, arrastar/redimensionar, bloqueio de lançamentos cobrados e tela estreita.
- Nenhum teste nativo do Windows foi executado por esta frente.
