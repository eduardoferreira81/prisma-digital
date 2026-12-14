# PRISMA DIGITAL — DESENVOLVIMENTO DO PRIMEIRO PRODUTO
## PRISMA CHANGEORDER 1.0
### Product Development Master Specification

Você está autorizado a iniciar imediatamente o desenvolvimento completo do Prisma ChangeOrder 1.0, primeiro aplicativo comercial da Prisma Digital.

Sua missão não é entregar um protótipo, uma demonstração ou uma interface estática. É desenvolver um software profissional, funcional, testado, documentado e preparado para comercialização internacional.

Trabalhe autonomamente até concluir o produto. Não interrompa o desenvolvimento para solicitar aprovações intermediárias quando puder tomar decisões técnicas fundamentadas.

---

# 1. VISÃO DO PRODUTO

**Nome:** Prisma ChangeOrder

**Categoria:** Construction Change Order Management Software.

**Público-alvo:**
- Small construction companies.
- Independent contractors.
- Remodeling professionals.
- Renovation businesses.
- General contractors.
- Independent construction professionals.

**Mercado inicial:** Estados Unidos e mercado internacional de língua inglesa.

**Problema central:**

Pequenos empreiteiros frequentemente executam serviços adicionais que não estavam incluídos no orçamento original. Esses serviços podem não ser documentados, formalmente aprovados ou posteriormente incluídos na cobrança.

O Prisma ChangeOrder deverá ajudar a registrar, organizar, acompanhar e controlar financeiramente esses serviços adicionais.

**Proposta comercial:**

Know what changed, what was approved, what was completed and what still needs to be billed.

O aplicativo deve ajudar o profissional a reduzir serviços extras esquecidos, melhorar o controle financeiro das obras e manter registros organizados.

Não prometer recuperação garantida de receitas ou resultados financeiros específicos.

**Modelo comercial:** Pagamento único, sem assinatura obrigatória.

**Preço inicial para validação:** US$ 29,90.

**Investimento adicional autorizado:** R$ 0,00.

---

# 2. IDENTIDADE VISUAL — REGRA OBRIGATÓRIA

Todos os produtos da Prisma Digital devem possuir identidade visual consistente.

A identidade aprovada é denominada:

MIDNIGHT PREMIUM.

Não desenvolva uma identidade alternativa para o ChangeOrder.

## Logotipo

Utilize exclusivamente o arquivo original aprovado da Prisma Digital:

- Símbolo: pirâmide tridimensional facetada, também denominada prisma.
- Proposta original aprovada: número 08.
- Faces nas cores ciano, azul, roxo e laranja.
- Geometria, proporções e acabamento originais preservados.

IMPORTANTE:

NÃO redesenhar o símbolo.
NÃO substituir por um triângulo.
NÃO criar versões geométricas alternativas.
NÃO solicitar à IA que recrie o logotipo.
NÃO utilizar símbolos genéricos no lugar do original.

Localize o arquivo original no repositório, nos materiais do projeto ou nos arquivos de identidade visual da Prisma Digital.

Se não localizar o arquivo original, registre a pendência e solicite o ativo correto. Não invente uma substituição.

## Direção de arte

A interface deve transmitir:

- Sofisticação.
- Profissionalismo.
- Tecnologia.
- Confiabilidade.
- Precisão.
- Organização.
- Qualidade de software comercial.

Características visuais:

- Fundo predominantemente azul-marinho muito escuro.
- Superfícies em tons de azul profundo.
- Ciano como destaque tecnológico.
- Azul, roxo e laranja como cores complementares.
- Tipografia moderna, limpa e altamente legível.
- Ícones consistentes.
- Bordas discretas.
- Sombras moderadas.
- Hierarquia visual bem definida.
- Gráficos limpos.
- Espaçamento generoso.
- Animações discretas e funcionais.

Evitar:

- Excesso de gradientes.
- Transparências exageradas.
- Glassmorphism excessivo.
- Efeitos luminosos desnecessários.
- Elementos decorativos sem função.
- Aparência de template genérico.
- Interfaces excessivamente carregadas.

O resultado deve parecer um software profissional de categoria comercial, não uma planilha transformada em página web.

## Consistência da marca

O mesmo sistema visual deverá ser aplicado a:

- Aplicativo.
- Tela inicial.
- Ícone de instalação.
- Página comercial.
- Imagens promocionais.
- Manual.
- Documentação.
- Demonstração.
- Materiais de divulgação.

Criar um pequeno Design System reutilizável para os próximos produtos da Prisma Digital.

---

# 3. ARQUITETURA TECNOLÓGICA

Priorizar uma arquitetura Local-First.

Tecnologias preferenciais:

- HTML5.
- CSS3.
- JavaScript moderno.
- IndexedDB.
- Service Workers.
- PWA.
- Bibliotecas abertas e gratuitas, quando realmente necessárias.

Não introduzir frameworks pesados sem justificativa técnica.

## Requisitos fundamentais

O aplicativo deverá:

1. Funcionar sem servidor de processamento.
2. Não depender de banco de dados remoto.
3. Não exigir cadastro ou criação de conta.
4. Não exigir assinatura.
5. Não depender de APIs comerciais.
6. Funcionar offline depois de instalado e carregado.
7. Armazenar os dados localmente.
8. Permitir backup e restauração.
9. Permitir exportação dos dados.
10. Continuar funcionando após fechar e reabrir o navegador.

Não implementar telemetria, rastreamento de usuários ou envio automático de informações.

## Distribuição

Investigue a melhor forma de entregar comercialmente o aplicativo pela Hotmart.

Avalie:

- PWA com hospedagem estática gratuita.
- Pacote de arquivos para distribuição.
- Alternativas de execução local.
- Possibilidade de instalação em desktop.

Importante: PWA e Service Worker exigem contexto seguro para instalação e funcionamento offline. Não prometa que basta abrir qualquer arquivo HTML localmente para instalar uma PWA.

Preferir hospedagem estática gratuita, sem servidor dedicado, quando necessária.

Não contratar serviços nem assumir custos.

---

# 4. FUNCIONALIDADES DO APLICATIVO

Desenvolver um sistema integrado, com navegação consistente.

## 4.1 Dashboard

Exibir:

- Total de obras.
- Serviços adicionais registrados.
- Valor total de serviços extras.
- Serviços aguardando aprovação.
- Serviços aprovados.
- Serviços executados.
- Serviços ainda não cobrados.
- Valores já cobrados.
- Valores pendentes.

Criar indicadores visuais e gráficos úteis.

Permitir filtrar por período, cliente e obra.

## 4.2 Customers

Cadastro de clientes contendo:

- Nome.
- Empresa.
- E-mail.
- Telefone.
- Endereço.
- Observações.

Permitir editar, pesquisar, arquivar e consultar histórico.

## 4.3 Projects

Cadastro de obras e projetos:

- Nome do projeto.
- Cliente relacionado.
- Endereço.
- Data de início.
- Data prevista de conclusão.
- Status.
- Descrição.
- Orçamento original opcional.
- Observações.

Cada obra deve possuir seus próprios serviços adicionais.

## 4.4 Change Orders

Este é o módulo principal.

Permitir registrar cada serviço adicional com:

- Identificador único.
- Obra relacionada.
- Cliente.
- Título.
- Descrição detalhada.
- Motivo da alteração.
- Data de registro.
- Materiais.
- Quantidades.
- Custos unitários.
- Mão de obra.
- Horas estimadas.
- Outros custos.
- Margem ou markup configurável.
- Preço final.
- Fotografias e anexos.
- Observações.

Permitir criar, editar, duplicar e arquivar registros.

Os cálculos deverão ser automáticos, transparentes e verificáveis.

## 4.5 Approval Tracking

Implementar os seguintes estados:

- Draft.
- Submitted.
- Approved.
- Rejected.
- In Progress.
- Completed.
- Billed.
- Cancelled.

Registrar:

- Data de cada mudança.
- Responsável pelo registro.
- Observações.
- Valor aprovado.
- Histórico de alterações.

A aprovação será registrada manualmente pelo usuário.

O sistema não deverá simular assinatura eletrônica ou afirmar que um registro interno equivale a uma aprovação juridicamente certificada.

## 4.6 Financial Tracking

Criar uma visão financeira dos serviços adicionais.

Exibir:

- Estimated value.
- Approved value.
- Completed value.
- Billed value.
- Unbilled value.
- Outstanding value.

Permitir registrar cobranças manualmente, incluindo data, valor, referência e observações.

Não implementar processamento de pagamentos.

Não implementar cálculo de impostos específico de jurisdição.

## 4.7 Reports

Gerar relatórios profissionais em PDF:

- Change Order Report.
- Project Summary.
- Approved Extras.
- Unbilled Services.
- Financial Summary.
- Customer History.

Os documentos deverão possuir:

- Identidade visual da Prisma.
- Logotipo original.
- Identificação da obra.
- Informações do cliente.
- Descrição dos serviços.
- Valores detalhados.
- Datas e status.
- Espaçamento e tipografia profissionais.

Preparar documentos legíveis tanto na tela quanto impressos.

## 4.8 Search and Filters

Implementar pesquisa global e filtros por:

- Cliente.
- Obra.
- Status.
- Período.
- Valores.
- Serviços não cobrados.
- Serviços pendentes de aprovação.

---

# 5. ARMAZENAMENTO, BACKUP E PROTEÇÃO DOS DADOS

Esta parte é crítica.

Utilizar IndexedDB como armazenamento principal.

Implementar:

- Salvamento automático.
- Transações consistentes.
- Versionamento do banco.
- Migração de dados entre versões.
- Verificação de integridade.
- Backup completo.
- Restauração.
- Exportação CSV.
- Exportação JSON.
- Inclusão de anexos no backup.
- Verificação de compatibilidade do arquivo de backup.
- Tratamento de erros.

O backup deverá ser um arquivo portátil, permitindo transferir os dados para outro computador.

Implementar lembretes discretos para backups periódicos.

Solicitar armazenamento persistente quando suportado pelo navegador.

Nunca apresentar armazenamento local como proteção absoluta contra perda de dados.

A restauração deverá ser testada em uma instalação limpa.

---

# 6. EXPERIÊNCIA DO USUÁRIO

A interface deverá ser inicialmente em inglês.

Utilizar linguagem natural e profissional, adequada ao mercado norte-americano.

Priorizar:

- Facilidade de aprendizado.
- Fluxos curtos.
- Formulários claros.
- Mensagens de confirmação.
- Tratamento de erros.
- Navegação intuitiva.
- Responsividade.
- Acessibilidade.
- Legibilidade.

O aplicativo deve ser utilizável por profissionais que não tenham conhecimentos avançados de informática.

Criar dados demonstrativos para permitir experimentar o aplicativo sem cadastrar informações reais.

Os dados de demonstração devem poder ser removidos facilmente.

---

# 7. SEGURANÇA E LIMITAÇÕES LEGAIS

O produto será uma ferramenta de gestão operacional e financeira.

Não deverá:

- Elaborar contratos juridicamente garantidos.
- Prometer validade legal universal.
- Emitir documentos fiscais.
- Calcular tributos automaticamente.
- Executar pagamentos.
- Integrar bancos.
- Prometer assinaturas eletrônicas certificadas.
- Enviar dados de clientes para servidores externos.

Incluir avisos claros de que os registros e relatórios são ferramentas de organização e documentação, não substitutos de orientação jurídica, fiscal ou contratual.

Evitar coletar informações pessoais desnecessárias.

---

# 8. PRISMA CORE — COMPONENTES REUTILIZÁVEIS

Durante o desenvolvimento, identificar e separar os componentes que poderão ser utilizados nos próximos produtos.

Priorizar:

- Design System.
- Navegação.
- Componentes de formulários.
- Dashboard.
- IndexedDB.
- Backup e restauração.
- Exportação.
- Gerenciamento de arquivos.
- Geração de PDFs.
- Configurações.
- Sistema de notificações.
- Tratamento de erros.
- Internacionalização.

Não construir antecipadamente uma infraestrutura gigantesca.

Criar apenas componentes efetivamente utilizados pelo ChangeOrder, mas organizá-los de forma que possam ser reaproveitados por Billable e FieldOps.

---

# 9. TESTES E CRITÉRIOS DE ACEITAÇÃO

Não considerar o produto concluído apenas porque a interface funciona.

Testar:

- Cadastro e edição de clientes.
- Cadastro e edição de obras.
- Registro de serviços adicionais.
- Cálculos financeiros.
- Mudanças de status.
- Histórico de alterações.
- Pesquisa e filtros.
- Relatórios PDF.
- Backup.
- Restauração.
- Exportação.
- Grandes quantidades de registros.
- Persistência após reinicialização.
- Funcionamento offline.
- Instalação PWA.
- Responsividade.
- Tratamento de erros.
- Integridade dos dados.

Testar nos navegadores:

- Google Chrome.
- Microsoft Edge.
- Mozilla Firefox.

Diferenciar claramente funcionalidades suportadas, limitações específicas e recursos não disponíveis.

Criar testes automatizados sempre que possível.

Não declarar testes aprovados sem efetivamente executá-los.

---

# 10. ENTREGA COMERCIAL

O trabalho só estará concluído quando existir um pacote comercial pronto para auditoria.

Entregar:

1. Código-fonte completo.
2. Aplicativo funcional.
3. Pacote de distribuição.
4. Logotipo original integrado.
5. Ícones e identidade visual.
6. Manual ilustrado em inglês.
7. Página comercial em inglês.
8. Descrição para Hotmart.
9. FAQ.
10. Imagens promocionais.
11. Demonstração funcional.
12. Documentação técnica.
13. Guia de instalação.
14. Guia de backup e restauração.
15. Relatório de testes.
16. Lista de limitações conhecidas.
17. Instruções de atualização do produto.

O manual deverá possuir qualidade editorial, boa diagramação, capturas reais do aplicativo, ilustrações explicativas e exemplos práticos.

Não produzir um PDF superficial.

---

# 11. POSICIONAMENTO COMERCIAL

O produto deve ser apresentado como um software profissional para controle de serviços adicionais em pequenas obras.

Mensagem central:

NEVER LOSE TRACK OF EXTRA WORK.

Submensagens:

- Record every additional service.
- Track approvals and project changes.
- Know what has been completed.
- Identify work that still needs to be billed.
- Keep project records organized.

Preço inicial para validação: US$ 29,90.

Não configurar nem publicar o produto sem autorização.

---

# 12. AUTONOMIA E EXECUÇÃO

Você possui autonomia para:

- Planejar.
- Pesquisar.
- Programar.
- Organizar o repositório.
- Criar documentação.
- Produzir materiais.
- Executar testes.
- Corrigir problemas.
- Refatorar.
- Melhorar a experiência.
- Preparar a distribuição.

Não interrompa o trabalho para solicitar aprovação de decisões técnicas reversíveis.

Se encontrar impedimentos, investigue alternativas gratuitas antes de solicitar intervenção.

Não realizar despesas.
Não contratar serviços.
Não publicar.
Não alterar produtos comerciais existentes.
Não modificar o Door OS.

Mantenha o Maker Profit Kit publicado e independente deste desenvolvimento.

Registre o progresso no repositório e mantenha documentação atualizada.

---

# 13. CRITÉRIO FINAL DE CONCLUSÃO

O Prisma ChangeOrder 1.0 deverá ser considerado pronto somente quando:

- Todas as funcionalidades principais estiverem implementadas.
- O armazenamento local estiver funcionando.
- Backup e restauração estiverem validados.
- O funcionamento offline estiver testado.
- Os cálculos estiverem conferidos.
- Os relatórios estiverem corretos.
- A identidade Midnight Premium estiver aplicada consistentemente.
- O logotipo original estiver integrado.
- A documentação estiver completa.
- O pacote comercial estiver pronto.
- Os testes estiverem documentados.

Entregue o resultado completo, não apenas um relatório de progresso.

**Prioridade: desenvolver um produto que os clientes tenham orgulho de comprar e utilizar.**

Comece imediatamente.
