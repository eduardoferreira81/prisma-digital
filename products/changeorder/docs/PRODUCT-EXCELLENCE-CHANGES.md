# ChangeOrder 1.1.0 | Relatório de melhorias

**Status:** candidato privado, com 33 testes aprovados no Linux/Chromium. Não é uma aprovação comercial.

1. **Não perder extras antes da aprovação:** o dashboard orienta o primeiro cliente e projeto, abre o editor e preseleciona o único projeto ativo. Um título, projeto e data bastam para registrar o rascunho; escopo, preço e comprovantes podem vir depois. Recuperação de texto foi comprovada após recarregar.
2. **Corrigir dinheiro sem apagar histórico:** cobrança ou recebimento ganham estorno vinculado, justificativa e, na correção, lançamento substituto. O saldo reflete os valores líquidos; cobrar de novo após ajuste não apaga o estado histórico. Não há efeito fora do aplicativo.
3. **Comprovar o adicional sem anexar tudo:** fotos JPEG, PNG ou WebP são escolhidas para cada prévia. O PDF exibe somente as selecionadas. Nome, logotipo e contato da compradora são opcionais e usados apenas em documentos. A interface mantém Midnight Premium e o mesmo PNG original.
4. **Recuperar uma carteira realista:** .pcobak guarda manifesto e binários com hashes, sem a antiga barreira global de 40 MiB. JSON anterior continua legível. Um perfil independente restaurou um arquivo acima de 60 MiB e reabriu 120 anexos com os mesmos hashes. O arquivo não é criptografado e limites do equipamento permanecem.
5. **Dar prioridade às decisões:** painel diferencia o que falta faturar, o que foi faturado líquido, o que ainda falta receber e o que foi recebido. Contagens de projeto continuam disponíveis. A fila mostra os dias de espera e as ordens submetidas mais antigas primeiro, sem inventar prazo.

6. **Reutilizar preços sem alterar ordens antigas:** catálogo local opcional de materiais, mão de obra, equipamentos e outros. Copiar uma linha para a estimativa cria valores editáveis e independentes da ficha de catálogo; o teste mudou o catálogo de US$45,20 para US$75 enquanto a ordem editada manteve US$50.

A [matriz de concorrentes](PRODUCT-EXCELLENCE-MARKET.md) cobre 11 alternativas. O [benchmark aprofundado](BENCHMARK-COMPETITIVO.md) compara Clearstory e Procore com a mesma régua, mais Contractor Foreman e JobTread. A [auditoria UX](PRODUCT-EXCELLENCE-UX.md) aponta os atritos e critérios por área; a [matriz de QA](QA-WINDOWS.md) distingue evidência e pendência. O [guia em inglês](Prisma-ChangeOrder-User-Guide.pdf) foi atualizado e revisado visualmente nas seis páginas. O [PDF de exemplo](evidence/v110-sample-branded-report.pdf) usa uma empresa fictícia.

**Ainda falta para liberação:** instalação, atalhos, operação offline e atualização distintas testadas integralmente num Windows limpo; comportamento real de SmartScreen sem desligar proteção; execução nativa dos diálogos e desinstalação. Também faltam jornadas cronometradas com empreiteiros e validação de preço/disposição de compra. Não houve publicação, despesa, alteração do Maker Profit Kit ou do Door OS nem início do Prisma Billable.
