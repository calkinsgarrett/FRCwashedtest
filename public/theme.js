'use strict';

const themeKey = 'frc-washed-theme';

function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#161b17' : '#eeefe8';
  document.getElementById('theme-toggle')?.setAttribute('aria-checked', String(dark));
}

try {
  applyTheme(localStorage.getItem(themeKey) === 'dark');
} catch {
  applyTheme(false);
}

document.addEventListener('DOMContentLoaded', () => {
  const dark = () => document.documentElement.dataset.theme === 'dark';
  applyTheme(dark());
  document.getElementById('theme-toggle').addEventListener('click', () => {
    applyTheme(!dark());
    try {
      localStorage.setItem(themeKey, dark() ? 'dark' : 'light');
    } catch {
      // The theme can still be changed when browser storage is unavailable.
    }
  });
});
