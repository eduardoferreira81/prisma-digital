# Workspace preservation and recovery

This policy applies to installation, update, removal, import and restore.
It does not authorize access to personal profiles or automatic deletion.

| App | Back up before removal | Inspect or restore |
| --- | --- | --- |
| FieldOps (internal codename) | Settings & backup → Export backup; keep the .pfbak and its password separately. | Inspect & restore in a separate QA workspace. |
| ChangeOrder | Settings & backup → Download verified backup; keep the .pcobak private. The backup is not encrypted. | Verify and restore in a disposable profile. |
| Billable | Settings & Backup → Back up with password; keep the password separately from the file. A plain full backup is not encrypted. | Use a disposable profile and compare rows, totals and receipt hashes. |

**English:** Before uninstalling, cancel Setup and open the app to export a backup. Save it outside the install folder and record the exact path. Verify it by restoring a copy in a disposable profile. Uninstall removes the program, not the workspace. Reinstalling is not a backup or a migration.

**Português:** Antes de desinstalar, cancele o assistente e abra o aplicativo para exportar um backup. Salve fora da pasta de instalação e anote o caminho exato. Verifique a cópia restaurando-a em perfil descartável. A desinstalação remove o programa, não a área de trabalho. Reinstalar não equivale a fazer backup ou migrar dados.

**Español:** Antes de desinstalar, cancela el asistente y abre la aplicación para exportar una copia de seguridad. Guárdala fuera de la carpeta de instalación y anota la ruta exacta. Verifica la copia restaurándola en un perfil desechable. La desinstalación quita el programa, no el espacio de trabajo. Reinstalar no equivale a hacer una copia de seguridad ni a migrar datos.

## Acceptance and support

1. Use two disposable profiles and fictional records with attachments. Verify source/installer hash, launch path and profile; never use a personal workspace during QA.
2. Confirm the remove dialog explains retention and offers the backup procedure by cancelling. Back up to a separate destination; reopen the archive and compare known records and attachment hashes after restore. Do not send backups, passwords or customer data to support.
3. Only after recording the backup result, uninstall, inventory program files/shortcuts, verify workspace bytes, then reinstall and reopen. Tests should detect unknown leftovers without automatically removing them. Record exit codes and hashes. If an operation cannot verify a requested checkpoint, report failure without replacing user data.
4. Before import/restore, show the destination, replacement scope, rollback limits and explicit confirmation. CSV is an export, not a recovery archive. Retention differs from a claim that live workspaces are encrypted. An OS or app crash is not evidence of successful recovery.
5. Stop on unexpected profile, unsafe path or unverifiable package. Request sanitized details only: product/version, OS, command or UI action, error text, and whether the affected record is a dummy record.
