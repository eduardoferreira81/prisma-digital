# Shared Prisma setup shell (QA)

Three products use one presentation include built with [NSIS Modern UI 2](https://nsis.sourceforge.io/Docs/Modern%20UI%202/Readme.html). There is no additional installed dependency. The source-app icon is used for Setup and Uninstall. The supplied Prisma Digital logo is unchanged; the installer bitmaps place a uniformly scaled copy on two Midnight Premium surfaces. Their source is `branding/prisma-digital-original.png`, not a recreated logo. To regenerate the 24-bit bitmaps, run `python shared/prisma-installer/render-brand-bitmaps.py` using Pillow 13.0.0.

| UI | Behavior |
| --- | --- |
| Welcome | Product, version, current-user/offline scope, workspace notice. |
| Progress | Native Windows progress with details collapsed but available. |
| Finish | Launch checkbox is off by default. Silent setup does not launch the app. |
| Uninstall | Confirmation, progress, and completion use the same visual shell. |

Distribution is still per-user, offline and unsigned. Keep the approved previous installers and use the disposable Windows verification checklist. Verify the welcome, progress, finish and uninstall screens on Windows at 100%, 125% and 150%; this design does not claim a native DPI pass or change the Electron IPC, sandbox or runtime. These QA candidates retain the existing English presentation; production localization and approval are not implied.
