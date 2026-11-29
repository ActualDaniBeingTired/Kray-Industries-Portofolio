export class BootWarningSwitch {
  /**
   * Standalone System Options & Boot Advisory Matrix.
   * Functions both on initial boot AND whenever the user re-opens the System Options / Boot screen from the header.
   */
  constructor(container, options = {}) {
    if (!container) return;
    this.container = container;
    this.storageKey = 'kray_system_feature_ticks_v1';

    this.onChangeFeature = typeof options.onChangeFeature === 'function' ? options.onChangeFeature : null;
    this.onToggleAll = typeof options.onToggleAll === 'function' ? options.onToggleAll : null;
    this.onToggleTheme = typeof options.onToggleTheme === 'function' ? options.onToggleTheme : null;
    this.getThemeLabel = typeof options.getThemeLabel === 'function' ? options.getThemeLabel : null;
    this.onContinue = typeof options.onContinue === 'function' ? options.onContinue : null;

    this.features = this._loadState();
    this.render();
    this._emitAll();
  }

  _defaultState() {
    return {
      bootHud: true,      // Radar/LiDAR canvas, hex streams, cursor HUD on boot screen
      animations: true,   // Ship/sonar motion, marquee ticker, card tilt/sheen (180° card flip always stays!)
      bgm: true,          // YouTube ambient background music
      sfx: true,          // Web Audio UI clicks & node select chimes
      webgl3d: true       // 3D WebGL viewport (models.glb / OLAP cube)
    };
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return this._defaultState();
      const parsed = JSON.parse(raw);
      return { ...this._defaultState(), ...parsed };
    } catch {
      return this._defaultState();
    }
  }

  _saveState() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.features));
    } catch {
      // ignore storage errors
    }
  }

  setFeature(key, value) {
    if (!(key in this.features)) return;
    this.features[key] = Boolean(value);
    this._saveState();
    if (this.onChangeFeature) {
      this.onChangeFeature(key, this.features[key], { ...this.features });
    }
    this.render();
  }

  setAll(enabled) {
    const val = Boolean(enabled);
    Object.keys(this.features).forEach((k) => {
      this.features[k] = val;
    });
    this._saveState();
    this._emitAll();
    this.render();
  }

  _emitAll() {
    if (this.onToggleAll) {
      this.onToggleAll({ ...this.features });
    } else if (this.onChangeFeature) {
      Object.entries(this.features).forEach(([k, v]) => {
        this.onChangeFeature(k, v, { ...this.features });
      });
    }
  }

  _currentThemeText() {
    if (this.getThemeLabel) return this.getThemeLabel();
    return document.documentElement.classList.contains('dark') ? 'KRAY_DARK' : 'KRAY_LIGHT';
  }

  render() {
    const themeText = this._currentThemeText();
    const allEnabled = Object.values(this.features).every(Boolean);
    const anyEnabled = Object.values(this.features).some(Boolean);

    const items = [
      {
        key: 'bootHud',
        label: 'BOOT RADAR & HUD OVERLAY',
        desc: 'LiDAR terrain grid, azimuth radar & hex streams'
      },
      {
        key: 'animations',
        label: 'MOTION & AMBIENT FX',
        desc: 'Ship/sonar sweep, marquee & card tilt (180° flip stays)'
      },
      {
        key: 'bgm',
        label: 'BACKGROUND MUSIC (BGM)',
        desc: 'Ambient YouTube synth audio track'
      },
      {
        key: 'sfx',
        label: 'TELEMETRY SFX',
        desc: 'Synthesized button clicks & SQL node cues'
      },
      {
        key: 'webgl3d',
        label: '3D WEBGL VIEWPORT',
        desc: 'Interactive OLAP cube & models.glb (~20.3 MB)'
      }
    ];

    const ticksHtml = items
      .map(
        (item) => `
          <label class="boot-tick-row" for="optTick_${item.key}">
            <input
              id="optTick_${item.key}"
              type="checkbox"
              class="boot-tick-input"
              data-feature-key="${item.key}"
              ${this.features[item.key] ? 'checked' : ''}
            />
            <span class="boot-tick-box" aria-hidden="true">${this.features[item.key] ? '✓' : ''}</span>
            <span class="boot-tick-info">
              <span class="boot-tick-title">${item.label}</span>
              <span class="boot-tick-desc">${item.desc}</span>
            </span>
            <span class="boot-tick-state ${this.features[item.key] ? 'is-on' : 'is-off'}">
              ${this.features[item.key] ? 'ON' : 'OFF'}
            </span>
          </label>
        `
      )
      .join('');

    this.container.innerHTML = `
      <div class="boot-advisory" data-any-enabled="${anyEnabled ? 'true' : 'false'}">
        <div class="boot-advisory__top">
          <span class="boot-advisory__title" style="margin:0;">SYSTEM OPTIONS &amp; TELEMETRY CONTROL</span>
          <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
            <button type="button" class="boot-mini-btn" data-action="enable-all" ${allEnabled ? 'disabled' : ''}>
              ALL ON
            </button>
            <button type="button" class="boot-mini-btn" data-action="disable-all" ${!anyEnabled ? 'disabled' : ''}>
              ALL OFF
            </button>
            <button type="button" class="boot-theme-btn" data-action="toggle-boot-theme" title="Switch Light / Dark Surface">
              <span class="beacon-dot"></span>
              <span>${themeText}</span>
            </button>
          </div>
        </div>

        <div class="boot-tick-grid" role="group" aria-label="Website Feature Toggles">
          ${ticksHtml}
        </div>

        <button type="button" class="boot-continue-btn" data-action="continue-boot" style="width:100%; justify-content:center;">
          [ APPLY OPTIONS &amp; ENTER TERMINAL ]
        </button>
      </div>
    `;

    this.container.querySelectorAll('.boot-tick-input[data-feature-key]').forEach((checkbox) => {
      checkbox.addEventListener('change', (e) => {
        const key = checkbox.getAttribute('data-feature-key');
        this.setFeature(key, e.target.checked);
      });
    });

    const enableAllBtn = this.container.querySelector('[data-action="enable-all"]');
    if (enableAllBtn) {
      enableAllBtn.addEventListener('click', () => this.setAll(true));
    }

    const disableAllBtn = this.container.querySelector('[data-action="disable-all"]');
    if (disableAllBtn) {
      disableAllBtn.addEventListener('click', () => this.setAll(false));
    }

    const themeBtn = this.container.querySelector('[data-action="toggle-boot-theme"]');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        if (this.onToggleTheme) {
          this.onToggleTheme();
        } else {
          const isDark = document.documentElement.classList.toggle('dark');
          document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
          localStorage.setItem('kray_enterprise_theme', isDark ? 'dark' : 'light');
          const headerLabel = document.getElementById('modeLabel');
          if (headerLabel) headerLabel.textContent = isDark ? 'KRAY_DARK' : 'KRAY_LIGHT';
        }
        this.render();
      });
    }

    const continueBtn = this.container.querySelector('[data-action="continue-boot"]');
    if (continueBtn && this.onContinue) {
      continueBtn.addEventListener('click', () => {
        this.onContinue({ ...this.features });
      });
    }
  }
}
