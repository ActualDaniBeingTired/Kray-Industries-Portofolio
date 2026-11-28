export class ThemeController {
  constructor(toggleBtnId, labelId, audioEngine) {
    this.toggleBtn = document.getElementById(toggleBtnId);
    this.labelEl = document.getElementById(labelId);
    this.audio = audioEngine;
    this.storageKey = 'kray_enterprise_theme';
  }

  init() {
    if (localStorage.getItem(this.storageKey) === 'dark') {
      document.documentElement.classList.add('dark');
    }
    this.syncLabel();
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', () => {
        if (this.audio) this.audio.playClick();
        this.toggle();
      });
    }
  }

  toggle() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem(this.storageKey, isDark ? 'dark' : 'light');
    this.syncLabel();
  }

  syncLabel() {
    if (!this.labelEl) return;
    this.labelEl.textContent = document.documentElement.classList.contains('dark')
      ? 'KRAY_DARK'
      : 'KRAY_LIGHT';
  }
}
