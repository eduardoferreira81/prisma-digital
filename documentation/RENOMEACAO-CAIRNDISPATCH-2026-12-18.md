# FieldOps → CairnDispatch

Nome escolhido para a candidata privada 0.4.1 QA. O projeto original e seus
instaladores congelados foram preservados. O novo fonte está em
`products/cairndispatch`.

## Triagem de nome

Em 18/12/2026, a busca pública de marcas nominativas no
[USPTO](https://tmsearch.uspto.gov/) por `CAIRNDISPATCH` e
`CAIRN DISPATCH` retornou “No results found”. A busca aberta também não
identificou correspondência exata evidente para software. A consulta foi
limitada a esses termos. Semelhança fonética, marcas estaduais, uso sem registro
e outros territórios continuam sujeitos a análise. A pesquisa não garante
disponibilidade ou exclusividade.

## Alterações

- Nome visível, títulos, avisos, bandeja, arquivos exportados e guia.
- Ícone e arte originais para a interface e o assistente NSIS.
- Instalador com diretório, atalhos, chave de desinstalação, marcador, ID de
  aplicativo e perfil QA próprios.
- Identificadores internos de protocolo, IPC e backups preservados para
  compatibilidade. A candidata não migra automaticamente o perfil anterior.
- Metadados do vendedor ficaram pendentes de identificação comercial.

## Evidências

- 166 testes Node aprovados, nenhum falhou.
- Verificação de hashes do bundle de validação aprovada em checkout limpo.
- Teste nativo do processo principal Electron com dados fictícios aprovado
  para backup, restauração, cópia de segurança, PDF e encerramento.
- Compilação Windows x64 concluída. Extração 7-Zip confirmou 22 arquivos de
  runtime idênticos e 42 arquivos web no ASAR. Fuses e integridade conferidos.
- Instalador local `products/cairndispatch/desktop/out/CairnDispatch-0.4.1-Setup-x64.exe`
  com 145.968.502 bytes e SHA-256
  `00e93e92c93fdf332fd7612763c4a3ddaad0e43f0f18d60123f1086ebacd0658`.
  O arquivo está sem assinatura Authenticode.

## Ainda pendente

Instalação gráfica e abertura do executável empacotado, atalhos, impressão
nativa e desinstalação da nova candidata precisam de evidência no Windows.
O teste Electron do processo principal e a extração estática não comprovam
essas etapas. Validar a oferta e o vendedor antes de comercializar.
Nenhum produto foi publicado.
