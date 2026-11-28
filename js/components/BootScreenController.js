export class BootScreenController {
  constructor(overlayId, progressBarId, logElId, enterBtnId, audioEngine) {
    this.overlay = document.getElementById(overlayId);
    this.progressBar = document.getElementById(progressBarId);
    this.logEl = document.getElementById(logElId);
    this.enterBtn = document.getElementById(enterBtnId);
    this.audio = audioEngine;
    this.isDismissed = false;
  }

  dismiss(withAudio = true) {
    if (this.isDismissed || !this.overlay) return;
    this.isDismissed = true;
    if (withAudio && this.audio) {
      this.audio.playClick();
      this.audio.startBgm();
    }
    this.overlay.classList.add('is-hidden');
  }

  run() {
    if (!this.overlay) return;

    const params = new URLSearchParams(window.location.search);
    if (params.get('skip') === '1') {
      this.dismiss(false);
      return;
    }

    const steps = [
      { pct: 25, msg: '[01/04] INITIALIZING KRAY_ENTERPRISE KERNEL...' },
      { pct: 55, msg: '[02/04] MOUNTING POSTGRESQL & 3D OLAP TELEMETRY...' },
      { pct: 85, msg: '[03/04] SYNCING GITHUB REPOSITORIES [ActualDaniBeingTired]...' },
      { pct: 100, msg: '[04/04] SYSTEM READY // VITA NON SEMPER VACUA EST.' }
    ];

    let idx = 0;
    const timer = setInterval(() => {
      if (this.isDismissed) {
        clearInterval(timer);
        return;
      }
      if (idx < steps.length) {
        if (this.progressBar) this.progressBar.style.width = `${steps[idx].pct}%`;
        if (this.logEl) this.logEl.textContent = steps[idx].msg;
        idx += 1;
      } else {
        clearInterval(timer);
        if (this.enterBtn) {
          this.enterBtn.textContent = '[ ENTER TERMINAL // INITIALIZE ]';
        }
      }
    }, 180);

    if (this.enterBtn) {
      this.enterBtn.disabled = false;
      this.enterBtn.addEventListener('click', () => this.dismiss(true));
    }

    window.addEventListener('keydown', (e) => {
      if (!this.isDismissed && (e.key === 'Escape' || e.key === 'Enter')) {
        this.dismiss(true);
      }
    });
  }
}
