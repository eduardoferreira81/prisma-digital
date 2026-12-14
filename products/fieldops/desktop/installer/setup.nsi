; Offline current-user installer. Never read or delete the user's workspace.
Unicode True
ManifestSupportedOS all
ManifestDPIAware True
RequestExecutionLevel user
SetCompressor zlib
Name "Prisma FieldOps 0.4.1 QA"
Caption "Prisma FieldOps 0.4.1 QA Setup"
InstallDir "$LOCALAPPDATA\Programs\Prisma FieldOps 0.4.1 QA"
OutFile "${OUTPUT}"
Icon "${PROJECT_DIR}\build\icon.ico"
UninstallIcon "${PROJECT_DIR}\build\icon.ico"
ShowInstDetails show
ShowUninstDetails show
VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductName" "Prisma FieldOps 0.4.1 QA"
VIAddVersionKey /LANG=1033 "CompanyName" "Prisma Digital"
VIAddVersionKey /LANG=1033 "FileDescription" "Prisma FieldOps 0.4.1 QA Offline Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "${APP_VERSION}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${APP_VERSION}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Prisma Digital"

!include "LogicLib.nsh"
!include "x64.nsh"
!define BASE "$LOCALAPPDATA\Programs\Prisma FieldOps 0.4.1 QA"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrismaFieldOpsQA041"
!define MARKER "PrismaFieldOpsQA041.install-marker"

Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

!macro Preflight
  SetShellVarContext current
  SetRegView 64
  ; Ignore a supplied /D path. Setup and uninstall have exactly one target.
  StrCpy $INSTDIR "${BASE}"
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\PrismaFieldOpsQA041Setup") p .r0 ?e'
  Pop $1
  ${If} $0 == 0
  ${OrIf} $1 == 183
    MessageBox MB_OK|MB_ICONEXCLAMATION "Close the other Prisma FieldOps 0.4.1 QA setup window and try again." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  FindWindow $0 "Chrome_WidgetWin_1" "Prisma FieldOps 0.4.1 QA"
  ${If} $0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "Close Prisma FieldOps 0.4.1 QA before continuing. No workspace files were changed." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
!macroend

Function .onInit
  ${IfNot} ${IsNativeAMD64}
    MessageBox MB_OK|MB_ICONEXCLAMATION "This edition requires a 64-bit Intel or AMD version of Windows." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  !insertmacro Preflight
FunctionEnd

Function un.onInit
  !insertmacro Preflight
FunctionEnd

Section "Install Prisma FieldOps 0.4.1 QA"
  ; Do not recurse through unknown directories. Recover the prior usable app
  ; if a previous interrupted upgrade was parked before the final rename.
  IfFileExists "$INSTDIR\.previous\${MARKER}" 0 stage
  IfFileExists "$INSTDIR\app\${MARKER}" clean_previous 0
  Rename "$INSTDIR\.previous" "$INSTDIR\app"
  IfErrors install_failed
  Goto stage
clean_previous:
  RMDir /r "$INSTDIR\.previous"
stage:
  IfFileExists "$INSTDIR\.staging\${MARKER}" 0 +2
  RMDir /r "$INSTDIR\.staging"
  IfFileExists "$INSTDIR\.staging\*.*" install_failed
  IfFileExists "$INSTDIR\.previous\*.*" install_failed
  ClearErrors
  SetOutPath "$INSTDIR\.staging"
  File "/oname=${MARKER}" "${PROJECT_DIR}\installer\install-marker.txt"
  File /r "${PAYLOAD}\*.*"
  IfErrors cleanup_staging
  SetOutPath "$INSTDIR"
  FindWindow $0 "Chrome_WidgetWin_1" "Prisma FieldOps 0.4.1 QA"
  ${If} $0 != 0
    Goto cleanup_staging
  ${EndIf}
  IfFileExists "$INSTDIR\app\${MARKER}" park_current 0
  IfFileExists "$INSTDIR\app\*.*" cleanup_staging
  Goto swap
park_current:
  ClearErrors
  Rename "$INSTDIR\app" "$INSTDIR\.previous"
  IfErrors cleanup_staging
swap:
  ClearErrors
  Rename "$INSTDIR\.staging" "$INSTDIR\app"
  IfErrors rollback
  ClearErrors
  WriteUninstaller "$INSTDIR\Uninstall Prisma FieldOps 0.4.1 QA.exe"
  IfErrors finish_failed
  CreateShortCut "$SMPROGRAMS\Prisma FieldOps 0.4.1 QA.lnk" "$INSTDIR\app\Prisma FieldOps 0.4.1 QA.exe"
  CreateShortCut "$DESKTOP\Prisma FieldOps 0.4.1 QA.lnk" "$INSTDIR\app\Prisma FieldOps 0.4.1 QA.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Prisma FieldOps 0.4.1 QA"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Prisma Digital"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\app\Prisma FieldOps 0.4.1 QA.exe"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '$\"$INSTDIR\Uninstall Prisma FieldOps 0.4.1 QA.exe$\"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
  IfErrors finish_failed
  IfFileExists "$INSTDIR\.previous\${MARKER}" 0 +2
  RMDir /r "$INSTDIR\.previous"
  IfSilent done
  ExecShell "open" "$INSTDIR\app\Prisma FieldOps 0.4.1 QA.exe"
  IfErrors 0 done
  MessageBox MB_OK|MB_ICONEXCLAMATION "Installed. Open Prisma FieldOps 0.4.1 QA from the Start menu or desktop shortcut."
  Goto done
rollback:
  IfFileExists "$INSTDIR\.previous\${MARKER}" 0 cleanup_staging
  Rename "$INSTDIR\.previous" "$INSTDIR\app"
cleanup_staging:
  SetOutPath "$INSTDIR"
  IfFileExists "$INSTDIR\.staging\${MARKER}" 0 install_failed
  RMDir /r "$INSTDIR\.staging"
install_failed:
  MessageBox MB_OK|MB_ICONEXCLAMATION "Setup could not replace the program files. Close Prisma FieldOps 0.4.1 QA, check available disk space, and run setup again. Your workspace was not changed." /SD IDOK
  SetErrorLevel 1
  Abort
finish_failed:
  MessageBox MB_OK|MB_ICONEXCLAMATION "The application files were copied but Windows could not finish adding shortcuts or uninstall information. Run setup again. Your workspace was not changed." /SD IDOK
  SetErrorLevel 1
  Abort
done:
SectionEnd

Section "Uninstall"
  FindWindow $0 "Chrome_WidgetWin_1" "Prisma FieldOps 0.4.1 QA"
  ${If} $0 != 0
    Goto uninstall_failed
  ${EndIf}
  SetOutPath "$LOCALAPPDATA"
  IfFileExists "$INSTDIR\app\${MARKER}" 0 uninstall_staging
  ClearErrors
  RMDir /r "$INSTDIR\app"
  IfErrors uninstall_failed
uninstall_staging:
  IfFileExists "$INSTDIR\.staging\${MARKER}" 0 uninstall_previous
  RMDir /r "$INSTDIR\.staging"
uninstall_previous:
  IfFileExists "$INSTDIR\.previous\${MARKER}" 0 +2
  RMDir /r "$INSTDIR\.previous"
  Delete "$SMPROGRAMS\Prisma FieldOps 0.4.1 QA.lnk"
  Delete "$DESKTOP\Prisma FieldOps 0.4.1 QA.lnk"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$INSTDIR\Uninstall Prisma FieldOps 0.4.1 QA.exe"
  RMDir "$INSTDIR"
  Goto uninstall_done
uninstall_failed:
  MessageBox MB_OK|MB_ICONEXCLAMATION "Close all Prisma FieldOps 0.4.1 QA windows and try uninstalling again. Your workspace was not changed." /SD IDOK
  SetErrorLevel 1
  Abort
uninstall_done:
SectionEnd
