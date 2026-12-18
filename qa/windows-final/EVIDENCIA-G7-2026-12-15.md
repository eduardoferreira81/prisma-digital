# Evidências do Dell G7 — 15/12/2026

Fonte do gate: `fc51b71531b5cd73d94652626dc75b92c4506c85`.
Os produtos e arquivos compartilhados não mudaram entre a fonte QA
`b9daeba` e este commit. Os resultados abaixo se referem aos hashes do
[manifesto](SHA256-CANDIDATAS.txt). Os registros detalhados permanecem no
ambiente autorizado, em QA/Reports/themes-20261215 e
QA/Reports/g7-final-fc51b71. Nenhum binário ou anexo privado integra este registro.

## Verificações estáticas e em navegador

FieldOps, ChangeOrder e Billable tiveram os instaladores conferidos por SHA-256.
Os respectivos ASAR continham 50, 21 e 23 arquivos verificados. Os manifestos
PE coincidiram com os cabeçalhos ASAR e os fuses de integridade e carregamento
exclusivo por ASAR estavam ativos. Os arquivos CJS e web comparados coincidiram
com o checkout LF da fonte QA. No FieldOps, o runtime web está dentro do ASAR.

No Chromium, Claro, Escuro e Sistema alternaram imediatamente e persistiram
após recarga. Perfis novos iniciaram em Sistema. As 12 combinações de viewport
e escala simulada passaram na tela de configurações. Foram verificadas jornadas
de edição no FieldOps, pedido e backup no ChangeOrder e três jornadas do
Billable, incluindo PDF de 140 linhas em cinco páginas. Escalas simuladas não
comprovam DPI nativo.

No checkout LF, FieldOps passou 158 testes de produto e 15 desktop.
ChangeOrder passou 37 testes Node, com dois ignorados, e seis desktop.
Billable passou 67 testes Node, com um ignorado, e cinco desktop. Os testes
ignorados permanecem sem aprovação.

WIN-01 a WIN-07 continuam abertos nas partes aplicáveis. O FieldOps existente
foi preservado. Não havia conta ou VM descartável disponível para executar
os candidatos com isolamento comprovado. Instalação gráfica, execução nativa,
reinstalação, desinstalação, atalhos, abertura opcional, DPI nativo,
SmartScreen e impressão Windows seguem sem comprovação nesta rodada.
As proteções permaneceram ativas.

## MAK-01 — aprovado

Os dois XLSX oficiais, com hashes do manifesto, foram abertos somente para
leitura no Excel 16 pt-BR. Os 23 checks passaram. Clean mostrou zero e datas
abertas, Demo mostrou 80/110/190. Foram verificados datas de um dígito,
intervalos invertidos, vazios, duplicidade, estoque negativo, alertas e erros
de fórmula. Os dashboards foram renderizados em PDF pelo Excel e inspecionados.
Excel en-US e Web não foram testados nesta rodada.

## HB-01 — aprovado

Os três originais privados coincidiram com o manifesto congelado. Foram
verificados 203 e 155 hashes internos nos dois arquivos de auditoria e adendo,
e cinco binários compartilhados coincidiram byte a byte. Os 58 testes Python
passaram em CP1252 e UTF-8 no Windows, além de 33 testes de núcleo e finanças.
Os originais permanecem privados. HB-02, revisão jurídica profissional,
continua aberto.

## SRC-01 — reprovado, gravidade média

Em checkout Windows com core.autocrlf=true, a conversão CRLF fez o verificador
do bundle FieldOps falhar e dois testes de backup Billable falharem. O fixture
0.1.0 teve seu cabeçalho alterado. Em checkout com core.autocrlf=false,
os testes correspondentes passaram. Reproduzir em um checkout descartável
com conversão CRLF e executar:

- `node products/fieldops/scripts/verify-validators.cjs`
- `node --test products/billable/tests/protected-backup.test.mjs`

A falha afeta a reprodução a partir do Git. Ela não demonstra defeito nos
executáveis conferidos. Recomenda-se fixar os finais de linha dos arquivos
cobertos por hash e marcar o fixture binário como `-text` em .gitattributes,
seguido de novo checkout e teste. Nenhum produto foi corrigido nesta auditoria.
