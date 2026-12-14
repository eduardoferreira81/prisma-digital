# Local and minimized alerts — 0.4 QA

Open **Local alerts → Notification settings** in a Live workspace. Both opt-ins are off by default.

1. **Native notification** enables a generic local notification attempt if there is an alert due now.
2. **Minimized tray alerts** runs a local, read-only check when the Live window is minimized. It requires native alerts to be enabled as well. The tray icon appears while minimized, checks immediately then at 15-minute intervals, and offers **Open Prisma FieldOps** and **Quit Prisma FieldOps**. Clicking the window's normal Close button still closes the app; this is not close-to-tray, a background service, or start-at-login.

No attempt is made in Demo. Opening the window, changing workspace or disabling consent removes the tray watcher; closing or quitting ends it. Each running desktop session shares the same foreground/minimized limit of one generic notice per workspace calendar day. The notice never includes customer, job, dollar amounts, or counts. The watcher only reads saved records and cannot write anything, schedule jobs, place orders, or make network requests.

The implementation uses Electron's [tray API](https://www.electronjs.org/docs/latest/tutorial/tray) and [notification API](https://www.electronjs.org/docs/latest/api/notification). On platforms without a usable tray, minimizing still uses the ordinary desktop/taskbar. This release has **not** been tested with native Windows notification presentation. Under Windows QA, check the notification area (including hidden icons), Start-menu/AppUserModelID registration, quiet hours, focus restoration, normal close, explicit Quit, and no notices when minimized after opt-out or in Demo. Chromium tests substitute the notification bridge; Node tests fake the OS UI/clock.
