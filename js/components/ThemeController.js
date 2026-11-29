export class ThemeController {
  constructor(toggleBtnId, labelId, audioEngine) {
    this.toggleBtn = document.getElementById(toggleBtnId);
    this.labelEl = document.getElementById(labelId);
    this.audio = audioEngine;
    this.storageKey = 'kray_enterprise_theme';
  }

  init() {
    const saved = localStorage.getItem(this.storageKey);
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.dataset.theme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.dataset.theme = 'light';
    }
    this.syncLabel();
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', () => {
        if (this.audio && this.audio.sfxEnabled) this.audio.playClick();
        this.toggle();
      });
    }
  }

  toggle() {
    const isDark = document.documentElement.classList.toggle('dark');
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    localStorage.setItem(this.storageKey, isDark ? 'dark' : 'light');
    this.syncLabel();
  }

  syncLabel() {
    if (!this.labelEl) return;
    const isDark = document.documentElement.classList.contains('dark');
    this.labelEl.textContent = isDark ? 'KRAY_DARK' : 'KRAY_LIGHT';
  }
}
