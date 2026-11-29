import { DataRepository } from './services/DataRepository.js';
import { AudioEngine } from './services/AudioEngine.js';
import { GitHubTelemetry } from './services/GitHubTelemetry.js';
import { BootScreenController } from './components/BootScreenController.js';
import { ThemeController } from './components/ThemeController.js';
import { OperatorCardController } from './components/OperatorCardController.js';
import { PipelineController } from './components/PipelineController.js';
import { LiveSqlWorkbench } from './components/LiveSqlWorkbench.js';
import { WebGlOlapCube } from './components/WebGlOlapCube.js';
import { ProjectGridView } from './components/ProjectGridView.js';
import { ArchitectureDrawer } from './components/ArchitectureDrawer.js';
import { TransmissionController } from './components/TransmissionController.js';
import { MediaGuard } from './components/MediaGuard.js';
import { PortfolioLivelyBg } from './components/PortfolioLivelyBg.js';

class PortfolioApp {
  constructor() {
    this.audio = new AudioEngine();
    this.repository = new DataRepository('./data/portfolio-data.json');
    this.themeController = new ThemeController('themeToggle', 'modeLabel', this.audio);
    this.bootScreen = new BootScreenController('bootOverlay', 'bootProgressBar', 'bootLogText', 'bootEnterBtn', this.audio, this.themeController);
    this.operatorCard = new OperatorCardController('operatorIdCard', 'operatorIdSheen', 'flipOperatorCardBtn', this.audio);
    this.drawer = new ArchitectureDrawer('drawerOverlay', 'projectDrawer', 'drawerIndex', 'drawerContent', 'closeDrawerBtn', this.audio);
    this.transmission = new TransmissionController('transmissionForm', 'satriodaniel03@gmail.com', this.audio);
  }

  async init() {
    new MediaGuard().init();
    this.livelyBg = new PortfolioLivelyBg('krayPortfolioLivelyBg', this.audio);
    this.livelyBg.init();
    this.themeController.init();
    this.bootScreen.run();
    this.operatorCard.init();
    this.drawer.init();
    this.transmission.init();
    this.bindAudioToggles();
    this.bindBootOptionsButton();
    this.bindClipboard();
    this.bindScrollReveal();

    // 3D viewport: loads the CAD model; the OLAP wireframe cube shows while it downloads (or if it fails).
    // Wrapped so a WebGL problem can never stop the rest of the page from initializing.
    try {
      const statusEl = document.getElementById('webglModelStatus');
      const defaultStatus = statusEl ? statusEl.textContent : '';
      window.__krayViewer = this.viewer = new WebGlOlapCube(document.getElementById('webglOlapViewport'), {
        modelPath: './assets/models/models.glb',
        onProgress: (pct) => { if (statusEl) statusEl.textContent = `LOADING MODEL // ${pct}%`; },
        onLoadComplete: (model) => { if (statusEl) statusEl.textContent = model ? 'MODEL: models.glb // LOADED' : defaultStatus; }
      });
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', () => { fn(); if (this.audio) this.audio.playClick(); });
      };
      const wireBtn = document.getElementById('webglWireframeToggle');
      if (wireBtn && this.viewer) {
        wireBtn.addEventListener('click', () => {
          const active = this.viewer.toggleWireframe();
          wireBtn.textContent = active ? 'W*' : 'W';
          wireBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
          wireBtn.classList.toggle('is-active', active);
          if (this.audio && this.audio.sfxEnabled) this.audio.playClick();
        });
      }
      bind('webglZoomIn', () => this.viewer.zoomIn());
      bind('webglZoomOut', () => this.viewer.zoomOut());
      bind('webglZoomReset', () => this.viewer.resetZoom());
    } catch (err) {
      console.error('WebGL viewport failed to start:', err);
    }
    new GitHubTelemetry('ActualDaniBeingTired', 'githubLiveBar').load();

    try {
      await this.repository.load();

      new PipelineController(
        'zigzagPipelineCanvas',
        'stageReadout',
        'simulateRunBtn',
        this.repository.getPipelineStages(),
        this.audio
      ).render();

      new LiveSqlWorkbench(
        'sqlCommandInput',
        'sqlRunBtn',
        'sqlPresetBar',
        'sqlExecStatus',
        'sqlResultTableWrap',
        this.repository,
        this.audio
      ).init();

      new ProjectGridView(
        'projectGrid',
        'sqlFilterBar',
        this.repository,
        (id) => this.drawer.open(this.repository.findProjectById(id)),
        this.audio
      ).init();

      this.renderAuditLogs();
    } catch (err) {
      console.error('Portfolio initialization error:', err);
    }
  }

  bindScrollReveal() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
        }
      });
    }, { threshold: 0.08 });

    document.querySelectorAll('.scroll-reveal').forEach(el => observer.observe(el));
  }

  bindAudioToggles() {
    const bgmBtn = document.getElementById('bgmToggle');
    const bgmLabel = document.getElementById('bgmLabel');
    const sfxBtn = document.getElementById('sfxToggle');
    const sfxLabel = document.getElementById('sfxLabel');

    if (bgmBtn && bgmLabel) {
      bgmBtn.addEventListener('click', () => {
        const active = this.audio.toggleBgm();
        bgmLabel.textContent = active ? 'ON' : 'OFF';
        if (active) this.audio.playClick();
        if (this.bootScreen) this.bootScreen.syncFromExternalAudio();
      });
    }

    if (sfxBtn && sfxLabel) {
      sfxBtn.addEventListener('click', () => {
        const active = this.audio.toggleSfx();
        sfxLabel.textContent = active ? 'ON' : 'OFF';
        if (this.bootScreen) this.bootScreen.syncFromExternalAudio();
      });
    }
  }

  renderAuditLogs() {
    const eduContainer = document.getElementById('educationList');
    const expContainer = document.getElementById('experienceList');

    if (eduContainer) {
      eduContainer.innerHTML = this.repository.getEducation().map(edu => `
        <div style="padding-left:14px; border-left:2px solid ${edu.highlight ? 'var(--accent-orange)' : 'var(--border-subtle)'};">
          <div class="font-mono" style="font-size:11px; opacity:0.65;">${edu.period}</div>
          <h3 class="font-display" style="margin:2px 0; font-size:1.05rem; font-weight:700;">${edu.institution}</h3>
          <div class="font-mono font-bold ${edu.highlight ? 'accent-text' : ''}" style="font-size:11px;">${edu.program}</div>
          <p style="margin:6px 0 0 0; font-size:0.84rem; opacity:0.82; line-height:1.55;">${edu.notes}</p>
        </div>
      `).join('');
    }

    if (expContainer) {
      expContainer.innerHTML = this.repository.getExperience().map(exp => `
        <div style="padding-left:14px; border-left:2px solid ${exp.highlight ? 'var(--accent-orange)' : 'var(--border-subtle)'};">
          <div class="font-mono" style="font-size:11px; opacity:0.65;">${exp.period}</div>
          <h3 class="font-display" style="margin:2px 0; font-size:1.05rem; font-weight:700;">${exp.organization}</h3>
          <div class="font-mono font-bold ${exp.highlight ? 'accent-text' : ''}" style="font-size:11px;">${exp.role}</div>
          <p style="margin:6px 0 0 0; font-size:0.84rem; opacity:0.82; line-height:1.55;">${exp.notes}</p>
        </div>
      `).join('');
    }
  }


  bindBootOptionsButton() {
    const openBtn = document.getElementById('openBootOptionsBtn');
    if (openBtn && this.bootScreen) {
      openBtn.addEventListener('click', () => {
        this.bootScreen.reopen();
      });
    }
  }

  bindClipboard() {
    const copyBtn = document.getElementById('copyEmailBtn');
    const statusEl = document.getElementById('copyStatus');
    if (!copyBtn || !statusEl) return;

    copyBtn.addEventListener('click', () => {
      if (this.audio) this.audio.playClick();
      const email = this.repository.getOperator().email || 'satriodaniel03@gmail.com';
      navigator.clipboard.writeText(email);
      statusEl.textContent = '[COPIED ✓]';
      setTimeout(() => { statusEl.textContent = '[COPY]'; }, 2000);
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PortfolioApp().init();
});
