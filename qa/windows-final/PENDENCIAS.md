# Pendências abertas

[Roteiro e hashes da rodada 2](RODADA-2-2026-12-16.md).
[Roteiro e hashes da rodada 3 do FieldOps](RODADA-3-2026-12-16.md).

Registro operacional do ramo QA. Veja [como validar e registrar](README.md).
Feche um ID só quando a evidência correspondente estiver no
[histórico](HISTORICO.md). A decisão abaixo vale para as novas candidatas,
não invalida evidências do lote anterior.

| ID | Escopo | Evidência necessária para fechar |
|---|---|---|
| WIN-01 | FieldOps: isolamento e início após correção | Em conta descartável, usar o lançador do repositório, confirmar caminho, versão, hashes e PID; verificar persistência, tray e exportação PDF no novo pacote. Registrar o resultado sem usar o perfil existente. O mecanismo do segundo incidente anterior é inconclusivo sem logs; não reabra a instalação anterior para investigar. |
| WIN-02 | ChangeOrder: pacote e execução | Preservar as evidências aprovadas. No mesmo pacote, restaurar cópia do backup QA, conferir persistência após reabrir e o encerramento de toda a árvore de processos. |
| WIN-03 | Billable: pacote e execução | Preservar as evidências aprovadas. Restaurar cópia do backup QA, conferir persistência após reabrir e investigar o processo residual, sem terminar processos de outros perfis. |
| WIN-04 | Temas nativos dos três aplicativos | Conferir Claro, Escuro, Sistema, alternância sem reinício e persistência por perfil. Testar telas, diálogos, contraste, impressão/PDF e o escopo de reinstalação da própria candidata, sem refazer migração histórica dispensada. |
| WIN-05 | Assistente gráfico dos três aplicativos | Registrar instalação limpa, reinstalação, atalhos, abrir marcado e desmarcado, desinstalação gráfica e evidências a 100%, 125% e 150% nativos, em ambientes já configurados. Se uma escala não estiver disponível, registrar não testado. |
| WIN-06 | SmartScreen e assinatura | Registrar SmartScreen como observado, com proteções ativas. Candidatas sem Authenticode; decisão de distribuição deve considerar assinatura e reputação separadamente. |
| WIN-07 | FieldOps: impressão nativa | Validar o diálogo de impressão do Windows ou impressora, se disponível. PDF pelo diálogo Salvar já foi demonstrado no lote anterior e não comprova impressão. |
| HB-02 | Handbook: revisão jurídica | Registrar conclusão da revisão profissional antes da distribuição. Conferência técnica ou por SHA não substitui esta etapa. |
