# Prisma Core – referência i18n 0.1.0

Extensão isolada de prova em Node, não substitui o Piloto 0.1 nem é dependência de releases. Nenhum produto foi integrado. Sem pacote externo, internet, acesso a perfis ou novo custo. Rodar node --test com os três módulos .mjs no mesmo diretório. O relatório QA é o resultado local Node 24.24.0/Linux; não prova Windows/Electron ou a qualidade de traduções de produtos.

- Catálogos PT-BR, EN-US, ES internacional, chaves/tradução independentes de estado persistido.
- Validação de paridade, formulários plurais ICU, parâmetros nomeados, regra de leitura de locale, cópias imutáveis.
- Formatação de dinheiro exato em BigInt e escala explícita; mesmo valor e moeda em todas as línguas; sem FX nem validação de moeda do domínio. Locale espanhol de escrita é es, formatação territorial padrão es-419 configurável.
- Timestamps absolutos e timezone separado; incorporação de data civil, rejeição de valores maliciosos por domínio, pseudo-localização, export UI e persistência de preferências são implementados no produto receptor em branch independente, não constam deste piloto.
- Mensagens retornam texto; renderizar com textContent ou equivalente, nunca innerHTML. Rich text, RTL, seleção internacional de fonte e divisão silábica não estão no módulo.
- Próxima integração só em cópia autorizada e com gate de congelamento, QA nativo, clipboard, fontes, impressão, PDF, CSV, erros de ERP e hash da versão anterior.
