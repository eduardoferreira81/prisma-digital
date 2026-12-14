# Prisma Core — piloto interno 0.1

Identidade Midnight Premium. Objetivo: compartilhar o mínimo indispensável para
entregar aplicativos profissionais que rodam localmente. Não é um novo produto,
framework, servidor, conta ou dependência do Maker Profit Kit.

## O que existe
- `theme/midnight-premium-tokens.css`: a paleta já usada na demo.
- `products/maker-demo/calculator.js`: cálculo em centavos, pertencente ao produto.
- `products/maker-demo/index.template.html`: interface, validação de campos e textos.
- `build.mjs`: gera um único HTML autocontido, sem módulos em runtime e sem CDN.
- `test/maker-demo.test.mjs`: cinco testes de cálculo. `dist/` contém a demo
  reconstruída e conferida byte a byte com a versão privada anterior.

Use Node.js já instalado apenas para compilar/testar: `node build.mjs` e
`node --test test/maker-demo.test.mjs`. Quem usa a demo abre o HTML extraído
no navegador; não precisa do Node. Nenhuma planilha ou arquivo lançado foi alterado.

## Próximos módulos, somente por necessidade
1. **Segundo uso real da interface:** promover componentes de campo, foco, erro,
   tabela ou impressão só quando dois produtos precisarem do mesmo comportamento.
   O cálculo específico continua no produto. Não criar registro de módulos global.
2. **Produto que persiste dados:** importação/exportação JSON versionada, validação
   de tamanho e tipo, prévia sem sobrescrita, confirmação para aplicar e backup
   explícito. Em `file://` não prometer autosave; o usuário deve poder recuperar
   o trabalho em novo perfil. Sem segredos, contas, telemetria, APIs ou dados
   de terceiros por padrão. Dados importados são renderizados como texto.
3. **Apenas após demanda:** decidir se IndexedDB por origem estável, migrações e
   PWA trazem ganho verificável. Sincronização, autenticação, plugins e DRM fora
   do piloto. Verificar e registrar licenças antes de incluir bibliotecas ou assets;
   hoje o build usa só recursos nativos e não redistribui fontes.

## Aceitação antes de comercializar
Abrir o ZIP extraído com caminho contendo espaços/acentos e rede desligada;
verificar Chrome/Edge/Firefox no Windows, teclado, zoom, revisão de inputs, reset,
compatibilidade de datas/decimais, zero requisições e, quando houver, restauração de
backup. Safari/macOS e iOS só se forem verificados separadamente. Nesta revisão,
os testes de cálculo passaram; não há afirmação de teste de todos os navegadores.
MDN: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
