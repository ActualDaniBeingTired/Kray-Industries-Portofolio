export class PortfolioLivelyBg {
  /**
   * Loading-screen-inspired background layer for the portfolio page:
   * - Randomly spawning sonar rings across the background, capped at 3 simultaneous pings
   * - Gentle lower topographic contour lines (lower-left equalizer bars removed)
   * - Respects kray-effects-disabled, tab visibility, and low-power motion
   */
  constructor(canvasId, audioEngine = null) {
    this.canvas = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.audio = audioEngine;
    this.rafId = null;
    this.enabled = true;
    this.time = 0;
    this.lastTime = 0;
    this.sonars = []; // Max 3 active sonar pings at any moment
    this.maxSonars = 3;
    this.nextSpawnCooldown = 0.45;
    this._onResize = () => this._resize();
    window.__krayPortfolioLivelyBg = this;
  }

  init() {
    if (!this.canvas || !this.ctx) return;
    this._resize();
    this._spawnSonar();
    window.addEventListener('resize', this._onResize);
    if (this.enabled) {
      this._start();
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this._stop();
      if (this.ctx && this.canvas) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    } else if (this.canvas && !this.rafId) {
      this._start();
    }
  }

  _resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  _spawnSonar() {
    if (this.sonars.length >= this.maxSonars) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 800;
    const marginX = Math.min(90, w * 0.12);
    const marginY = Math.min(110, h * 0.15);

    this.sonars.push({
      x: marginX + Math.random() * Math.max(40, w - marginX * 2),
      y: marginY + Math.random() * Math.max(40, h - marginY * 2),
      age: 0,
      duration: 2.8 + Math.random() * 1.1,
      maxRadius: Math.min(135, Math.max(75, Math.min(w, h) * 0.16))
    });
  }

  _start() {
    if (this.rafId) return;
    this.lastTime = performance.now();
    const frame = (now) => {
      if (!this.enabled || document.hidden || document.documentElement.classList.contains('kray-effects-disabled')) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) * 0.001));
      this.lastTime = now;
      this.time = now * 0.001;
      this._update(dt);
      this._draw();
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  _stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _update(dt) {
    for (let i = this.sonars.length - 1; i >= 0; i--) {
      this.sonars[i].age += dt;
      if (this.sonars[i].age >= this.sonars[i].duration) {
        this.sonars.splice(i, 1);
      }
    }

    this.nextSpawnCooldown -= dt;
    if (this.sonars.length < this.maxSonars && this.nextSpawnCooldown <= 0) {
      this._spawnSonar();
      this.nextSpawnCooldown = 1.0 + Math.random() * 1.4;
    }
  }

  _draw() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isDark = document.documentElement.classList.contains('dark');

    ctx.clearRect(0, 0, w, h);

    const waveStroke = isDark ? 'rgba(249, 115, 22, 0.12)' : 'rgba(18, 20, 23, 0.11)';

    // 1. Random Sonar Pings (Strictly capped at 3 active on screen)
    for (const s of this.sonars) {
      const t = Math.min(1, s.age / s.duration);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const alpha = (1 - t) * (isDark ? 0.32 : 0.36);

      ctx.save();
      ctx.translate(s.x, s.y);

      // Center beacon dot + crosshair ticks
      ctx.fillStyle = isDark
        ? `rgba(249, 115, 22, ${(alpha * 1.4).toFixed(3)})`
        : `rgba(234, 88, 12, ${(alpha * 1.5).toFixed(3)})`;
      ctx.fillRect(-2, -2, 4, 4);

      ctx.strokeStyle = isDark
        ? `rgba(249, 115, 22, ${alpha.toFixed(3)})`
        : `rgba(234, 88, 12, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-4, 0);
      ctx.moveTo(4, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(0, -10);
      ctx.lineTo(0, -4);
      ctx.moveTo(0, 4);
      ctx.lineTo(0, 10);
      ctx.stroke();

      // Primary expanding sonar ring
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, s.maxRadius * ease), 0, Math.PI * 2);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Secondary trailing ring
      if (t > 0.18) {
        const t2 = (t - 0.18) / 0.82;
        const ease2 = 1 - Math.pow(1 - t2, 2);
        ctx.strokeStyle = isDark
          ? `rgba(249, 115, 22, ${(alpha * 0.55).toFixed(3)})`
          : `rgba(234, 88, 12, ${(alpha * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(6, s.maxRadius * 0.72 * ease2), 0, Math.PI * 2);
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
    }

    // 2. Gentle Topographic Contour Ribbons across Lower Canvas
    ctx.save();
    for (let row = 0; row < 2; row++) {
      const ribbonY = h - (44 + row * 22);
      ctx.beginPath();
      const step = 28;
      for (let x = 0; x <= w + step; x += step) {
        const u = x / Math.max(1, w);
        const y =
          ribbonY +
          Math.sin(u * Math.PI * 3 + this.time * (0.8 + row * 0.25) + row) * 6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = waveStroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }
}
