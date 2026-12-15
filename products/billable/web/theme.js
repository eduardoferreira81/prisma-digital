'use strict';
// UI-only preference: separate from Billable's financial data and backups.
(() => {
 const key = 'prisma.billable.appearance.v1';
 const modes = new Set(['system','light','dark']);
 const prefersDark = matchMedia('(prefers-color-scheme: dark)');
 let current = 'system';
 try {
  const stored = localStorage.getItem(key);
  if (modes.has(stored)) current = stored;
 } catch { /* The UI still works if persistence is unavailable. */ }
 const apply = () => {
  document.documentElement.dataset.theme = current === 'system'
   ? (prefersDark.matches ? 'dark' : 'light') : current;
 };
 const syncNative = () => {
  // Browser edition has no native bridge. Renderer colors do not depend on IPC.
  globalThis.prismaDesktop?.setAppearance?.(current)?.catch(() => {});
 };
 prefersDark.addEventListener('change', apply);
 addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return;
  current = modes.has(event.newValue) ? event.newValue : 'system';
  apply();
  syncNative();
  dispatchEvent(new Event('billable-appearance-change'));
 });
 apply();
 syncNative();
 Object.defineProperty(globalThis, 'billableAppearance', {value: Object.freeze({
  get mode() { return current; },
  set(mode) {
   if (!modes.has(mode)) return false;
   current = mode;
   apply();
   syncNative();
   try { localStorage.setItem(key, mode); return true; } catch { return false; }
  }
 })});
})();
