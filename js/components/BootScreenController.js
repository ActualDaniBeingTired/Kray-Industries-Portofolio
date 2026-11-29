import { BootWarningSwitch } from './BootWarningSwitch.js';
import { BootFxEngine } from './BootFxEngine.js';

export class BootScreenController {
  constructor(overlayId, progressBarId, logElId, enterBtnId, audioEngine, themeController = null) {
    this.overlay = document.getElementById(overlayId);
    this.progressBar = document.getElementById(progressBarId);
    this.logEl = document.getElementById(logElId);
    this.enterBtn = document.getElementById(enterBtnId);
    this.warningMount = this.overlay
      ? this.overlay.querySelector('#bootWarningMount')
      : document.getElementById('bootWarningMount');
    this.audio = audioEngine;
    this.themeController = themeController;
    this.isDismissed = false;
    this._timer = null;
    this._boundEvents = false;
    this.warningSwitch = null;
    this.features = {
      bootHud: true,
      animations: true,
      bgm: true,
      sfx: true,
      webgl3d: true
    };
    this.fxEngine = this.overlay ? new BootFxEngine(this.overlay, this.audio) : null;
  }

  _setBootLock(locked) {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('kray-boot-open', Boolean(locked));
    if (document.body) {
      document.body.classList.toggle('kray-boot-open', Boolean(locked));
    }
  }

  applyFeatures(features) {
    this.features = { ...this.features, ...features };

    // 1. Boot Radar & HUD overlay
    if (this.fxEngine) {
      this.fxEngine.setEnabled(this.features.bootHud);
    }
    if (this.overlay) {
      this.overlay.classList.toggle('kray-boot-hud-off', !this.features.bootHud);
      this.overlay.classList.toggle('kray-boot-fx-off', !this.features.animations);
    }

    // 2. Motion & Ambient Animations (keeps 180° card flip intact!)
    document.documentElement.classList.toggle('kray-effects-disabled', !this.features.animations);
    if (window.__krayPortfolioLivelyBg) {
      window.__krayPortfolioLivelyBg.setEnabled(Boolean(this.features.animations && this.features.bootHud));
    }

    // 3. Background Music (BGM)
    if (this.audio) {
      this.audio.bgmEnabled = Boolean(this.features.bgm);
      if (!this.features.bgm) {
        if (typeof this.audio.stopBgm === 'function') this.audio.stopBgm();
      } else if (this.isDismissed && !this.audio.isBgmPlaying) {
        this.audio.startBgm();
      }
      this._syncHeaderToggle('bgmToggle', 'bgmLabel', this.audio.bgmEnabled);
    }

    // 4. Sound Effects (SFX)
    if (this.audio) {
      this.audio.sfxEnabled = Boolean(this.features.sfx);
      this._syncHeaderToggle('sfxToggle', 'sfxLabel', this.audio.sfxEnabled);
    }

    // 5. 3D WebGL Viewport
    document.documentElement.classList.toggle('kray-webgl-disabled', !this.features.webgl3d);
    const webglBox = document.getElementById('webglOlapViewport');
    if (webglBox) {
      webglBox.style.display = this.features.webgl3d ? '' : 'none';
    }
  }

  _syncHeaderToggle(btnId, labelId, isOn) {
    const btn = document.getElementById(btnId);
    const label = document.getElementById(labelId);
    if (btn) btn.dataset.active = isOn ? 'true' : 'false';
    if (label) label.textContent = isOn ? 'ON' : 'OFF';
  }

  syncFromExternalAudio() {
    if (!this.audio || !this.warningSwitch) return;
    this.features.bgm = Boolean(this.audio.bgmEnabled);
    this.features.sfx = Boolean(this.audio.sfxEnabled);
    this.warningSwitch.features.bgm = this.features.bgm;
    this.warningSwitch.features.sfx = this.features.sfx;
    this.warningSwitch._saveState();
    this.warningSwitch.render();
  }

  mountWarningSwitch() {
    if (!this.warningMount) return;
    this.warningSwitch = new BootWarningSwitch(this.warningMount, {
      onChangeFeature: (key, val, allFeatures) => {
        this.applyFeatures(allFeatures);
        if (this.audio && this.audio.sfxEnabled && key !== 'sfx') {
          this.audio.playClick();
        }
      },
      onToggleAll: (allFeatures) => {
        this.applyFeatures(allFeatures);
      },
      onToggleTheme: () => {
        if (this.themeController && typeof this.themeController.toggle === 'function') {
          this.themeController.toggle();
        } else {
          const isDark = document.documentElement.classList.toggle('dark');
          document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
          localStorage.setItem('kray_enterprise_theme', isDark ? 'dark' : 'light');
        }
        return document.documentElement.classList.contains('dark') ? 'KRAY_DARK' : 'KRAY_LIGHT';
      },
      getThemeLabel: () => {
        return document.documentElement.classList.contains('dark') ? 'KRAY_DARK' : 'KRAY_LIGHT';
      },
      onContinue: (allFeatures) => {
        this.applyFeatures(allFeatures);
        this.dismiss();
      }
    });
  }

  reopen() {
    if (!this.overlay) return;
    this.isDismissed = false;
    this._setBootLock(true);
    this.overlay.classList.remove('is-hidden');
    this.overlay.scrollTop = 0;

    if (this.progressBar) this.progressBar.style.width = '100%';
    if (this.logEl) {
      this.logEl.textContent = '[SYSTEM_MENU] LIVE OPTIONS ACTIVE // ADJUST TICKS OR RETURN TO TERMINAL';
    }
    if (this.enterBtn) {
      this.enterBtn.textContent = '[ RETURN TO TERMINAL ]';
    }

    if (this.audio) {
      this.features.bgm = Boolean(this.audio.bgmEnabled);
      this.features.sfx = Boolean(this.audio.sfxEnabled);
      if (this.audio.sfxEnabled) this.audio.playClick();
    }

    if (this.warningSwitch) {
      this.warningSwitch.features = { ...this.warningSwitch.features, ...this.features };
      this.warningSwitch.render();
    }

    if (this.fxEngine) {
      this.fxEngine.mount();
      this.fxEngine.setEnabled(this.features.bootHud);
      this.fxEngine.setProgress(100);
    }
  }

  dismiss() {
    if (this.isDismissed || !this.overlay) return;
    this.isDismissed = true;
    this._setBootLock(false);
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }

    if (this.audio) {
      if (this.features.sfx) {
        this.audio.playClick();
      }
      if (this.features.bgm) {
        this.audio.bgmEnabled = true;
        this.audio.startBgm();
      } else if (typeof this.audio.stopBgm === 'function') {
        this.audio.bgmEnabled = false;
        this.audio.stopBgm();
      }
    }

    if (this.fxEngine) {
      this.fxEngine.setEnabled(false);
    }

    this.overlay.classList.add('is-hidden');
    if (window.__krayViewer && typeof window.__krayViewer.forceResize === 'function') {
      requestAnimationFrame(() => window.__krayViewer.forceResize());
    }
  }

  run() {
    if (!this.overlay) return;
    this._setBootLock(true);
    if (this.fxEngine) {
      this.fxEngine.mount();
    }
    this.mountWarningSwitch();

    const params = new URLSearchParams(window.location.search);
    if (params.get('skip') === '1') {
      this.dismiss();
      return;
    }

    const steps = [
      { pct: 25, msg: '[01/04] INITIALIZING KRAY_ENTERPRISE KERNEL...' },
      { pct: 55, msg: '[02/04] MOUNTING POSTGRESQL & 3D OLAP TELEMETRY...' },
      { pct: 85, msg: '[03/04] SYNCING GITHUB REPOSITORIES [ActualDaniBeingTired]...' },
      { pct: 100, msg: '[04/04] SYSTEM READY // VITA NON SEMPER VACUA EST.' }
    ];

    let idx = 0;
    this._timer = setInterval(() => {
      if (this.isDismissed) {
        clearInterval(this._timer);
        this._timer = null;
        return;
      }
      if (idx < steps.length) {
        const step = steps[idx];
        if (this.progressBar) this.progressBar.style.width = `${step.pct}%`;
        if (this.logEl) {
          if (this.fxEngine && this.features.bootHud) {
            this.fxEngine.scrambleText(this.logEl, step.msg, 220);
          } else {
            this.logEl.textContent = step.msg;
          }
        }
        if (this.fxEngine) {
          this.fxEngine.setProgress(step.pct);
        }
        idx += 1;
      } else {
        clearInterval(this._timer);
        this._timer = null;
        if (this.enterBtn) {
          this.enterBtn.textContent = '[ ENTER TERMINAL // INITIALIZE ]';
        }
      }
    }, 220);

    if (!this._boundEvents) {
      this._boundEvents = true;
      if (this.enterBtn) {
        this.enterBtn.disabled = false;
        this.enterBtn.addEventListener('click', () => this.dismiss());
      }

      window.addEventListener('keydown', (e) => {
        if (!this.isDismissed && (e.key === 'Escape' || e.key === 'Enter')) {
          this.dismiss();
        }
      });
    }
  }
}
