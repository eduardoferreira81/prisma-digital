# Local alerts | FieldOps 0.3.0 QA

Open **Local alerts** from the Workspace group. Select a category and date horizon. **Review** opens the underlying record or its workspace. The list is read-only; it does not create jobs, send messages, place orders, or modify records. The first 200 prioritized rows are visible; change category and horizon to focus the work.

- **Maintenance:** latest computed due service for each active maintenance plan, including a generated pending service if it precedes the next recurrence. A cancelled or paused plan is excluded.
- **Stock:** on-hand less held quantity at each storage location, flagged at or below the material minimum. Outstanding issued order quantity is shown but not added to available stock. Archived materials are excluded.
- **Warranty & agreements:** recorded expiry or the last recorded agreement term ending within the horizon. These are records for review, not warranty coverage decisions or automatic renewals.
- **Pending activities:** due follow-ups for open requests and unassigned scheduled visits linked to open orders. Dates use the workspace time zone. Historical overdue items remain visible after changing the upcoming horizon.

**Optional OS reminder:** Off by default. If enabled in a live workspace, reviewing/refreshing an open app with items due now allows a generic local notification attempt, once per workspace calendar day within the running desktop session. The OS preview never contains customer, job, amount, or count. Demo never requests a real toast. OS preferences and deployment registration determine delivery; the feature does not run while closed. No Windows notification was executed in this audit. Browser tests use a substituted bridge and Node tests substitute the OS notifier. Verify actual Start Menu notification registration, visibility and opt-out in the Windows QA environment.

The adapter uses Electron’s documented [Notification](https://www.electronjs.org/docs/latest/api/notification) interface. The schedule/stock/maintenance rules remain in the existing local domain modules. Enable or disable alerts only in the isolated workspaces used for this candidate.
