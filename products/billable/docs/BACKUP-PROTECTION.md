# Backup protegido do Prisma Billable 0.3.0

## O que muda

A proteção por senha é opcional e se aplica **somente ao arquivo exportado**. O banco de dados ativo continua local, sem criptografia pelo Billable. Os backups normais das versões 0.1.0 e 0.2.0 continuam restauráveis. Backups protegidos exigem a versão 0.3.0 ou uma versão posterior que suporte este formato. Se perder a senha, não há reset, servidor ou chave de recuperação: o arquivo pode se tornar irrecuperável. Guarde a senha em local separado e faça um teste de abertura antes de depender da cópia. O programa não guarda nem envia a senha; ela é usada durante a operação. Como em qualquer aplicativo desktop, o sistema operacional e o ambiente de execução não oferecem garantia de apagamento seguro de todos os resíduos temporários em memória ou paginação.

## Envelope v1

Todos os inteiros no envelope são big-endian. Serve para preservar o formato existente dentro de um contêiner autenticado, sem implementar cifras ou primitivas próprias.

1. Cabeçalho público e fixo: 28 bytes ASCII `PRISMA-BILLABLE-PROTECTED-1\n`; 16 bytes de sal aleatório Web Crypto; prefixo aleatório de nonce de 8 bytes; comprimento original de 8 bytes. A versão fica no próprio magic. Tipo de arquivo/versão e tamanho aproximado não são ocultados.
2. Uma chave AES-256-GCM não exportável é derivada com PBKDF2-HMAC-SHA-256, 600.000 iterações fixas e o sal do arquivo. O formato não aceita que o arquivo indique um número arbitrário de iterações. A senha é Unicode válida codificada em UTF-8, sem normalização ou remoção de espaços, até 1024 bytes; a criação exige no mínimo 12 pontos de código. Recomenda-se uma frase longa exclusiva ou senha longa aleatória.
3. O conteúdo original é um `.pbak` v1 não criptografado, processado em blocos de até 1 MiB. IV de 96 bits por bloco: prefixo público de 8 bytes mais o índice de 32 bits a partir de zero. AAD: todos os bytes do cabeçalho mais o mesmo índice de 32 bits. Cada bloco contém sua própria tag de autenticação de 128 bits. Salt e prefixo novos são gerados para cada exportação, inclusive para a mesma senha. A sequência usa um IV distinto dentro de cada chave.
4. A leitura verifica comprimento exato e versão conhecida, autentica cada bloco na posição esperada e só encaminha o resultado ao parser legado após o último bloco ter sido autenticado. Esse parser confere o manifesto, hashes e conteúdo dos anexos e as regras contábeis. A interface exige confirmação e grava pelo caminho transacional que verifica a revisão atual; um erro não deve substituir o workspace precedente.

O lote de criptografia não precisa de um ArrayBuffer do tamanho do arquivo; os Blobs de entrada e saída e os objetos restaurados ainda consomem recursos do ambiente. Não há promessa de tamanhos ilimitados: as cotas de plataforma, limites de arquivos anexos e o limite existente de metadados continuam válidos. O arquivo de auditoria documenta a carga testada; faltam ensaio nativo de disco cheio e execução do pacote em Windows.

## Referências técnicas

- [W3C Web Cryptography: AES-GCM](https://www.w3.org/TR/WebCryptoAPI/#aes-gcm)
- [W3C Web Cryptography: PBKDF2](https://www.w3.org/TR/WebCryptoAPI/#pbkdf2)
- [NIST SP 800-38D: Galois/Counter Mode](https://csrc.nist.gov/pubs/sp/800/38/d/final)
- [OWASP Password Storage Cheat Sheet: PBKDF2](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#pbkdf2)
