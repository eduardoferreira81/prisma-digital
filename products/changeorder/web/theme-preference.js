/* UI-only preference: scoped to this browser/Electron profile, never a backup. */
(() => {
  const key = 'prisma-changeorder:appearance:v1';
  const modes = new Set(['system', 'light', 'dark']);
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let mode = 'system';
  try {
    const saved = localStorage.getItem(key);
    if (modes.has(saved)) mode = saved;
  } catch {}
  function apply() {
    const scheme = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
    document.documentElement.dataset.theme = scheme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = scheme === 'dark' ? '#081326' : '#edf2f6';
  }
  window.changeOrderAppearance = Object.freeze({
    get mode() { return mode; },
    set(next) {
      if (!modes.has(next)) return false;
      mode = next;
      apply();
      syncDesktop();
      try { localStorage.setItem(key, next); return true; } catch { return false; }
    },
  });
  function syncDesktop() { window.prismaDesktop?.applyTheme?.(mode).catch(() => {}); }
  media.addEventListener('change', () => { if (mode === 'system') apply(); });
  addEventListener('storage', event => {
    if ((event.key === key || event.key === null) && (!event.newValue || modes.has(event.newValue))) {
      mode = event.newValue || 'system';
      apply();
      syncDesktop();
      const select = document.getElementById('appearance-theme');
      if (select) select.value = mode;
    }
  });
  apply();
  syncDesktop();
})();
