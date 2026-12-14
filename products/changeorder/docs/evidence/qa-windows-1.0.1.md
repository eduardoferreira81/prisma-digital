# Prisma ChangeOrder | Windows release gate
Audit date: 11 December 2026. **Not approved for commercial release.**

## Revisão 1.0.1 após a segunda auditoria

**Estado: candidato privado, não liberado para venda.** A revisão não altera a marca, o formato de backup v1 nem o perfil persistente. A versão **1.0.0** original é a base para o teste de atualização; a **1.0.1** é o destino.

| Verificação | Evidência |
|---|---|
| PDF | O PDF da Biblioteca, do pacote Windows e do pacote de código-fonte tem o mesmo SHA-256: `318b49cf2a0d982272195bd27a36dd6edbf7de85daa9b7753988fabd1dde0f5c`. A montagem reprova qualquer diferença. |
| Defeito reproduzido na 1.0.0 | A mesma base sem carimbo cabia no limite interno antigo (41.942.016 bytes). Acrescentar o horário pelo caminho normal de backup causava `WorkspaceSizeError`. A 1.0.1 exportou a base carimbada com 41.942.233 bytes. |
| Limite total | 40 MiB = 41.943.040 bytes. Cada gravação calcula os bytes UTF-8 do JSON completo, contando Base64, cabeçalhos, checksum e carimbo da próxima exportação. Uma mudança acima do teto é recusada antes da transação que substituiria a base. |
| Limite de anexo | 5 MiB = 5.242.880 bytes do arquivo original. O teste recusou 5 MiB + 1 byte mesmo quando o comprimento Base64 permaneceu igual. |
| Backup no limite | Em IndexedDB real no Chromium Headless Shell 159.0.8154.59, o backup de exatamente 41.943.040 bytes (inclusive texto multibyte e seis anexos) foi restaurado em perfil separado, reaberto e comparado por SHA-256 dos seis anexos. A tentativa de gravar 1 byte a mais foi recusada, sem mudar a revisão dos dados. Gerar o JSON depende ainda de memória suficiente, e salvar/restaurar depende de espaço, permissões e cota do destino. Rascunhos ainda não salvos como ordem não fazem parte do backup. |
| Compatibilidade anterior | O módulo de armazenamento original gravou os registros e gerou o backup. A versão revisada reabriu o mesmo IndexedDB e também restaurou o JSON anterior em outro perfil. Isso prova compatibilidade do armazenamento no navegador, **não** atualização do instalador Windows. |
| Regressão do aplicativo | 21 testes de domínio, armazenamento, IndexedDB e protocolo aprovados. O fluxo da interface e os seis relatórios PDF também passaram no Chromium Headless Shell; o relatório grande cobriu 96 linhas em nove páginas. |
| Windows e SmartScreen | **Impedidos/não executados.** Único computador autorizado e conectado: Linux x64, sem uma VM Windows acessível. Não observamos nenhum alerta real. Não foi possível testar a instalação, atalhos, abertura/saída, funcionamento offline do aplicativo instalado, diálogos, backup/restauração no desktop, atualização ou desinstalação nativa. Não alteramos proteções e não iniciamos serviços, cadastros, compras ou publicações. |

### Onde fazer a validação nativa

Use o roteiro curto [em português](VALIDACAO-WINDOWS-EDUARDO.md) em uma VM Windows 11 x64 limpa e autorizada. [Windows Sandbox](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-install/) é outra opção se já estiver disponível no host: mantenha todo o ciclo na mesma sessão descartável. O [Windows 11 Enterprise Evaluation](https://www.microsoft.com/pt-br/evalcenter/evaluate-windows-11-enterprise) é uma opção oficial de avaliação para preparar uma VM, mas exige cadastro/ambiente compatível e não estava disponível aqui. Um runner de terceiros não foi usado: não havia runner Windows privado autorizado, e nenhum pacote privado poderia ser publicado ou enviado a um serviço novo para contornar o bloqueio. Registre o comportamento real do [SmartScreen](https://learn.microsoft.com/pt-br/windows/apps/package-and-deploy/smartscreen-reputation), sem desativar proteções.

## Previous 1.0.0 audit and detailed validation matrix

Use a disposable Windows 11 x64 VM or a separate, authorized standard-user
profile. Restore the VM snapshot at the end. No customer data is needed. Do not
disable OS protection or use an administrator session to work around it.

## Resumo para aprovação comercial

**Não liberado para venda.** A regressão de domínio e armazenamento passou em 15 de 15 verificações. No Chromium Headless Shell, passaram o fluxo com valores de cobrança e recebimento, o retorno offline, a restauração em perfil limpo, a comparação dos bytes do anexo e os seis relatórios. No Firefox oficial para Linux, passaram o fluxo básico, a persistência e a navegação offline testada. As versões completas de Chrome e Edge não iniciaram no ambiente disponível.

A compilação do instalador comprova que o runtime está no pacote, não que o Windows o executa. Ainda faltam a instalação e atualização em Windows limpo, a confirmação dos diálogos e atalhos, a persistência após reabertura e os navegadores completos. O roteiro abaixo usa somente dados fictícios, sem alterar proteções do Windows.

## Observed regression results (Linux cloud)

| Check | Observed status and boundary |
|---|---|
| Financial and storage tests | PASS: all 15 including real IndexedDB conflict and recovery checks. |
| Chrome for Testing **Headless Shell** 159.0.8154.59 | PASS: demo isolation, UI customer/project/order lifecycle, approved $100.00, billed $60.00, $15.00 received, $40.00 unbilled, $45.00 outstanding; byte-for-byte attachment restore; rejection of corrupted backup with original workspace unchanged; correct CSV; offline navigation and 320/390px layout. This is not full Google Chrome on Windows. |
| Chrome Headless Shell print engine | PASS: six report variants; stress fixture covered first/last of 96 rows, repeated table headings across nine pages, and no horizontal overflow at 360px. |
| Official stock Firefox ESR 128.13.0, GeckoDriver 0.36.0, Linux | PASS for tested scope: demo and report preview, add customer and project, create order, calculate $80 plus 25% to $100, persist order after online reload and then navigate with the loopback launcher stopped. WebDriver's cache-bypassing forced refresh with launcher stopped failed; ordinary Service Worker navigation succeeded. No claim of native Firefox on Windows. |
| Full Chrome for Testing 159.0.8154.59 and official Microsoft Edge 159.0.4402.55, Linux | BLOCKED before page startup: Chromium's ProcessSingleton socket was not permitted by the cloud runtime. This is an environment restriction, not an observed UI regression. |
| Packaged Linux Electron window | BLOCKED: the temporary Xvfb could not bind its local display socket in this environment, so no real app window or native dialogs were exercised. `tests/desktop.e2e.cjs` is a separate reproducible harness for an authorized Linux display; it is not a passing result or a substitute for Windows. |
| Windows Chrome, Edge, Firefox; Windows desktop installer/shortcuts/quit and SmartScreen | NOT EXECUTED: no authorized Windows environment was listed. Linux browser results do not satisfy these gates. |

## Reproduce the browser tests in Windows

The desktop app already embeds a browser engine and does not need external
Chrome, Edge or Firefox for customers. Test the standalone browser fallback
and preview separately using the source distribution, not the desktop custom
protocol. A free Node.js installation and Playwright are test dependencies only.

In PowerShell from the source directory, install Playwright into a scratch
directory and set `PLAYWRIGHT_MODULE` to that installation. With official
Chrome and Edge installed, run the same suite per full browser with visible UI:

```powershell
$env:PLAYWRIGHT_MODULE = 'C:\qa\node_modules\playwright'
$env:HEADED = '1'
$env:BROWSER_CHANNEL = 'chrome'
node --test tests/app.e2e.cjs
$env:BROWSER_CHANNEL = 'msedge'
node --test tests/app.e2e.cjs
```

For official Firefox, use the included GeckoDriver harness in a fresh temporary
profile (Python and GeckoDriver are QA dependencies only). Set
`FIREFOX_BINARY` and `GECKODRIVER` to their binary paths; run
`python tests/firefox.e2e.py`. Repeat the fuller workflow below by hand in the
ordinary Firefox window. If testing browser PWA installation in a supported
browser, install via its UI, air-gap the VM and open from its icon. Record
"Not supported by this browser/edition" only if confirmed. The desktop installer
does not use a browser PWA.

## Native Windows pass/fail checklist

Record each step as PASS, FAIL, or NOT RUN; retain Windows build, browser version,
installer SHA-256, timestamps, errors and non-sensitive screenshots. Run on a
clean Windows x64 user with no Node.js, initially offline to verify the offline
installer. Observing SmartScreen's Internet reputation may require a separate
normal connected test on the downloaded installer: preserve Mark of the Web
where present. If organizational policy blocks running an unsigned installer,
record the blocker and use an approved audit environment, not a bypass.

1. **Authenticity**: Before opening, compare PowerShell `Get-FileHash -Algorithm SHA256 -LiteralPath <installer>` to the release list. Record `Get-AuthenticodeSignature -LiteralPath <installer>` and any SmartScreen, Defender or enterprise prompt exactly. The generated setup is not expected to be signed. Do not relax protection or mark its behavior as universally safe/accepted.
2. **Usability / no runtime setup**: Ask a tester who has not used the app to follow only the bundled PDF. Record clicks/prompts, helper requests and time. Confirm a normal user can install, launch, find the Start menu shortcut, see a desktop shortcut when supplied, and open without Node.js, CMD, a URL, network, or unexpected elevation. Test the installed icon and installer launch option, if offered. Confirm no user files copied into install folder.
3. **Fixture through interface**: Create customer `Audit Fixture`, a project and a change order with two units at $40.00 and 25% markup. Submit, manually approve and complete; add a $60.00 bill and $15.00 receipt with unique references. Expect $100.00 approved, $40.00 unbilled, $45.00 outstanding. Separately choose 20% margin on an $80.00 draft and verify the same $100.00 without editing approved figures. Check filters, status history, duplicate references and overbilling rejection.
4. **Offline and exit**: Set airplane mode or disconnect VM adapter (after preserving the intended downloaded installer prompt evidence). Attach a harmless text/PNG fixture. Quit the app via menu or close window; confirm the process ends in Task Manager and a second click would not open a parallel workspace. Reboot/disconnect, launch from Start and verify the change order, attachment preview/download and all totals are preserved. The app should be usable without an Internet connection.
5. **Backups and native dialogs**: Save the JSON and CSV to an external VM location. Check file contents and exact fixture bytes after download. Cancel save once and confirm no file. Change one character in a duplicate backup; it must fail verification without changing current data. Restore the unmodified JSON in a fresh disposable Windows user profile, not another real workspace; verify attachment bytes, history, identifiers and all monetary values. Reopen and recheck.
6. **Reports**: Export all six report types to PDFs using the actual desktop save dialog. Open resulting files in a local viewer and inspect title, paper size, pagination, sorting, no clipped data, and fixture totals where relevant. Cancel one export and confirm no file. In the separate browser tests repeat native print/save for at least financial summary and order report.
7. **Update distinct builds**: Make a JSON backup in the installed version, quit and run the next higher version's installer with the same product ID. Verify that Windows displays the new version and that the existing record, exact attachment bytes and ledger are intact without restore. Test launch during installation only on a disposable snapshot. Reinstalling the same release does not satisfy this gate. If relevant, uninstall/reinstall and verify the documented data retention behavior in a disposable profile; do not use as your only backup.
8. **Legacy preview migration**: Export full JSON from the old browser preview and import into the desktop app; verify by comparison. Browser and desktop profiles are separate by design. Neither install nor update should silently consume, erase or overwrite old browser data.

Do not approve launch if installation, correct operation offline, backup/restore,
or data retention in an actual upgrade cannot be observed on Windows.

## Candidate installer identity

- File: `Prisma-ChangeOrder-1.0.0-Setup-x64.exe`, 108,360,512 bytes (103.34 MiB).
- SHA-256: `a083a971129d37943aeaa768c48f9daacf81d9e536df477323625ebd67cd54bd`.
- Build completed on Linux using pinned Electron and NSIS. The NSIS launcher is PE32 and contains a Windows x64 Electron application. This describes what was built, not a Windows installation result.
- The packaged installer is unsigned by Prisma Digital. Actual Windows prompts are not recorded.
- The separately delivered guide and the PDF inside the Windows ZIP are byte-identical.
- Installer archive integrity checked with 7-Zip. All 36 extracted runtime files (324,662,611 bytes) matched the staging directory SHA-256 byte for byte, including runtime and setup license notices. The PE certificates table is absent in both Setup and the x64 app. NSIS compiled the uninstaller code; execution of the uninstaller on Windows remains untested.

## Identificação e verificação estática da revisão 1.0.1

- Setup `Prisma-ChangeOrder-1.0.1-Setup-x64.exe`: 108.467.978 bytes. SHA-256 `a267289f1959a9f40d7909ad6600441e888faf0e247ec814cd79e70bc211893f`.
- Setup antigo 1.0.0 preservado: SHA-256 `a083a971129d37943aeaa768c48f9daacf81d9e536df477323625ebd67cd54bd`.
- Teste 7-Zip íntegro: 38 arquivos extraídos da 1.0.1, total de 324.775.017 bytes, conferidos por SHA-256 contra o aplicativo empacotado. Metadados internos indicam 1.0.1. Confirmada a presença do armazenamento revisado e da versão nova do cache web.
- O compilador produziu o instalador e o código do desinstalador. Tanto o instalador quanto o aplicativo interno não têm tabela Authenticode. Isso não informa se o Windows mostrará um aviso nem se o desinstalador executa corretamente.
