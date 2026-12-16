; Shared Modern UI 2 presentation. Product scripts retain install/rollback logic.
!include "MUI2.nsh"
!define MUI_ICON "${PROJECT_DIR}\build\icon.ico"
!define MUI_UNICON "${PROJECT_DIR}\build\icon.ico"
!define PRISMA_UI "${PROJECT_DIR}\..\..\..\shared\prisma-installer"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${PRISMA_UI}\header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "${PRISMA_UI}\header.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${PRISMA_UI}\wizard.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${PRISMA_UI}\wizard.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
BrandingText "Prisma Digital"
ShowInstDetails hide
ShowUninstDetails hide

!define MUI_WELCOMEPAGE_TITLE "Set up ${PRISMA_PRODUCT}"
!define MUI_WELCOMEPAGE_TEXT "Version ${APP_VERSION}$\r$\n$\r$\nThis offline setup installs for your Windows account. It does not need administrator access or an internet connection.$\r$\n$\r$\nClose the application before continuing. Setup does not remove your workspace data."
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_HEADER_TEXT "Installing ${PRISMA_PRODUCT}"
!define MUI_PAGE_HEADER_SUBTEXT "Preparing version ${APP_VERSION} for your Windows account."
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Setup complete"
!define MUI_FINISHPAGE_TEXT "${PRISMA_PRODUCT} ${APP_VERSION} is installed. You can open it now or use its Start menu or desktop shortcut later."
!define MUI_FINISHPAGE_RUN "$INSTDIR\app\${PRISMA_PRODUCT}.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open ${PRISMA_PRODUCT}"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!insertmacro MUI_PAGE_FINISH

!define MUI_PAGE_HEADER_TEXT "Remove ${PRISMA_PRODUCT}"
!define MUI_PAGE_HEADER_SUBTEXT "Version ${APP_VERSION}"
!define MUI_UNCONFIRMPAGE_TEXT_TOP "This removes the app and its shortcuts, not your workspace data.$\r$\n$\r$\nTo back up first, cancel, open the app, and export a verified backup from Settings. Save it outside the installation folder and note where you saved it."
!insertmacro MUI_UNPAGE_CONFIRM
!define MUI_PAGE_HEADER_TEXT "Removing ${PRISMA_PRODUCT}"
!define MUI_PAGE_HEADER_SUBTEXT "Removing application files and shortcuts."
!insertmacro MUI_UNPAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Removal complete"
!define MUI_FINISHPAGE_TEXT "${PRISMA_PRODUCT} was removed from your Windows account. Your workspace data was not deleted by the uninstaller."
!insertmacro MUI_UNPAGE_FINISH

!insertmacro MUI_LANGUAGE "English"
