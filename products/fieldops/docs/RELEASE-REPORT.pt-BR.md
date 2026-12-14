# Prisma FieldOps 0.1.0 | relatório da candidata privada

A candidata implementa fluxos locais integrados; não é uma aprovação comercial. O instalador foi compilado para Windows x64 a partir do código congelado e deve ser conferido com a evidência estática e o manifesto. Instalação, SmartScreen, atualização entre versões, impressão nativa e escalas do Windows **não foram executados**. Não houve despesas, publicação nem alteração dos outros produtos.

## Verificações executadas
- 61 testes automatizados aprovados em Node/Linux, sem falhas nem ignorados. Incluem valor e margem do cenário A ($650 e 54,1667%), variação do B ($200 estimado → $50 realizado), C ($700 a receber), D (90 unidades), E (múltiplas visitas sem duplicação) e F (conflitos e exceções). Consulte `qa/node-tests.log`.
- Chromium/Linux: 16 áreas abertas com base fictícia; fluxo real de interface solicitação → ordem → concluir → custo → cobrança → recebimento parcial → estorno; saldo de $700, reabertura, isolamento demo/real e operação da sessão sem rede. Exportação CSV, privacidade de relatório por cliente e dois PDFs. As capturas a 1280, 1366 e 1920 px evidenciam a tela inicial em navegador, não escala nativa.
- Teste adicional UI Chromium + armazenamento real em Node: salvamento, reabertura, separação dos perfis, anexo de logo, backup protegido, senha incorreta, prévia sem mutação e restauração com SHA-256 preservado. O transporte e os diálogos Electron foram substituídos pelo harness; não foi teste nativo.
- Os dois PDFs de exemplo foram extraídos e renderizados para inspeção visual. Uma página cada, sem texto residual null/undefined/NaN. O orçamento de exemplo mostra $1.200 ao cliente, sem custo interno; o relatório interno mostra $1.000 faturados, $300 recebidos líquidos e $700 pendentes. Não foi certificada paginação extensa em todas as famílias de relatório.
- Pesquisa: 15 concorrentes solicitados e três alternativas abertas. A matriz diferencia documentação, relatos públicos e validação. Não houve comparação de velocidade com acessos autenticados equivalentes nem alegação de superioridade.
- O executável Electron em Linux não chegou à interface por restrição do ambiente ao socket de instância única. Os testes Chromium e Node não substituem o teste do Electron instalado no Windows.

## Desempenho: cargas sintéticas distintas, não medições de interface
- Armazenamento Node 24.24.0/Linux x64 em AMD EPYC 9V74: 100 mil ordens concluídas e seis anexos de 4 MiB. Arquivo protegido com 54.934.021 bytes. Salvamento 438 ms, backup 1.845 ms, descriptografia e prévia 1.406 ms, restauração 335 ms e pico de RSS 635.440 KiB.
- Financeiro: 100 mil ordens e 400 mil linhas de razão, cerca de 741 ms na agregação em memória e 1.044 ms no recorte medido; 397.056 KiB de RSS. Consulta de extras: cerca de 1.159 ms para 100 mil ordens e 200 mil registros relacionados. Não são garantias de desempenho no equipamento do cliente.

## Limitações e próximos critérios de aceite
- Estação única, sem colaboração/sincronização; sem GPS, roteamento on-line, mensagens automáticas, pagamentos, folha, integração bancária ou documentos fiscais certificados.
- A interface inicial tem limites: quatro linhas por formulário de orçamento, controles simplificados para horários da equipe e relatórios/exportações com cobertura desigual entre entidades. As regras de domínio cobrem mais casos que os roteiros de interface executados. Não presumir paridade com serviços de nuvem, compatibilidade com migrações de concorrentes ou cobertura exaustiva de jornadas.
- PDF em Chromium e proteção contra falhas simuladas em Node não validam drivers, diálogos Windows, falta de espaço real, atualização real ou desligamento da máquina durante restauração. As evidências estão marcadas pelo ambiente.
- O banco ativo fica em texto claro; a senha é opcional apenas no backup. Arquivos aceitos e restauráveis obedecem aos limites em `SECURITY.md`; volumes com 100 mil ordens não são equivalentes a qualquer carga de anexos ou de registros por ordem.
- Antes de publicação: executar o roteiro Windows, auditar de forma independente as jornadas e relatórios de maior risco, obter revisão jurídica profissional sobre marca/licenças/privacidade/avisos, e obter autorização expressa. US$39,90 é apenas hipótese.

## Mitigação, direitos e correções
Código, UI, documentação e empresa fictícia foram produzidos para o FieldOps. A marca aprovada foi reaproveitada como arquivo, sem alteração; SHA-256 8f4ac9cb068227cc96f722f58f05b099241f109ff107ec96d61a24acfa18fda7. Não foram incluídos ativos de concorrentes. A pesquisa de funcionalidades não substitui busca jurídica de marcas ou exame independente de originalidade. Consulte os avisos de licenças no código e na instalação. Nenhuma equivalência contábil, fiscal ou regulatória é alegada. O cliente deve avaliar as premissas; valores faltantes não justificam inferir um resultado conhecido.
Para erro relatado, registrar versão, passos e exemplo fictício; proteger dados e solicitar logs redigidos, reproduzir e mensurar impacto, escrever regressão, preparar correção versionada e aviso/errata sujeitos a aprovação; não sobrescrever a versão original.
