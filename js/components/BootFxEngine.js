export class BootFxEngine {
  /**
   * Tactical sci-fi boot sequence FX (no blast doors):
   * 1. Procedural HTML5 Canvas LiDAR terrain wireframe + multi-axis azimuth radar + telemetry HUD
   * 2. Kinetic glyph-scramble decryption on boot headers + continuously looping scrambled left/right streams
   * 3. Interactive cursor coordinate reticle + subtle 3D terminal tilt parallax
   * 4. Chromatic glitch pulse on step milestones
   */
  constructor(overlayEl, audioEngine = null) {
    this.overlay = overlayEl;
    this.audio = audioEngine;
    this.canvas = null;
    this.ctx = null;
    this.rafId = null;
    this.streamTimer = null;
    this.enabled = true;
    this.progress = 0;
    this.mouse = { x: 0.5, y: 0.5, px: 0, py: 0, active: false };
    this.time = 0;
    this._leftSourceLines = [];
    this._rightSourceLines = [];
    this._onResize = () => this._resize();
    this._onMouseMove = (e) => this._handleMouseMove(e);
  }

  mount() {
    if (!this.overlay || this.overlay.querySelector('.boot-tactical-canvas')) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'boot-tactical-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.overlay.insertBefore(canvas, this.overlay.firstChild);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    const leftStream = document.createElement('div');
    leftStream.className = 'boot-telemetry-stream boot-telemetry-stream--left';
    leftStream.setAttribute('aria-hidden', 'true');
    this.overlay.appendChild(leftStream);
    this.leftStream = leftStream;

    const rightStream = document.createElement('div');
    rightStream.className = 'boot-telemetry-stream boot-telemetry-stream--right';
    rightStream.setAttribute('aria-hidden', 'true');
    this.overlay.appendChild(rightStream);
    this.rightStream = rightStream;

    const isMobile = typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    this.isMobile = isMobile;

    if (!isMobile) {
      const cursorHud = document.createElement('div');
      cursorHud.className = 'boot-cursor-hud';
      cursorHud.setAttribute('aria-hidden', 'true');
      cursorHud.textContent = 'TRK // X:0000 Y:0000';
      this.overlay.appendChild(cursorHud);
      this.cursorHud = cursorHud;
    } else {
      this.cursorHud = null;
    }

    this._populateStreams();
    this._resize();

    window.addEventListener('resize', this._onResize);
    if (!isMobile) {
      this.overlay.addEventListener('mousemove', this._onMouseMove);
    }

    const titleEl = this.overlay.querySelector('h2');
    if (titleEl) {
      this.scrambleText(titleEl, titleEl.textContent.trim(), 750);
    }

    this._startLoop();
    this._startStreamScrambleLoop();
  }

  _populateStreams() {
    this._leftSourceLines = [
      '0x004F1A // KERNEL_INIT_OK',
      '0x004F2E // MOUNT /dev/nvme0n1',
      '0x005011 // KRAY_ENTERPRISE_SYS',
      '0x005104 // ALLOC_OLAP_BUFFER 20.3MB',
      '0x0052A8 // GLSL_PIPELINE_READY',
      '0x0053C0 // SQL_ENGINE_SYNC [OK]',
      '0x0054E2 // ARIUS_NODE_08 HANDSHAKE',
      '0x005599 // TELEMETRY_BUS_LOCKED',
      '0x0056B1 // VERIFY_CHECKSUM 0xF97316',
      '0x0057D4 // RADAR_SWEEP_CALIBRATED'
    ];
    this._rightSourceLines = [
      'SELECT * FROM projects; -- 0.4ms',
      'JOIN skills ON core = TRUE;',
      'INDEX_SCAN idx_domain_hash',
      'VECTOR_GRID [32x32] SYNCED',
      'SONAR_PING_FREQ 920Hz->1180Hz',
      'LATENCY_BUDGET: 16.6ms [60FPS]',
      'AUTH_TOKEN: DANIBEINGTIRED',
      'ARCHIVE_STATUS: VERIFIED',
      'TELEMETRY_HUD: ONLINE',
      'VITA NON SEMPER VACUA EST.'
    ];

    const buildSpans = (lines, prefix) =>
      lines
        .map((txt, idx) => `<div class="boot-stream-line" data-stream="${prefix}" data-idx="${idx}">${txt}</div>`)
        .join('');

    if (this.leftStream) {
      this.leftStream.innerHTML = buildSpans(this._leftSourceLines, 'L') + buildSpans(this._leftSourceLines, 'L');
    }
    if (this.rightStream) {
      this.rightStream.innerHTML = buildSpans(this._rightSourceLines, 'R') + buildSpans(this._rightSourceLines, 'R');
    }
  }

  _scrambleLineValue(text, phase = 0.5) {
    const glyphs = '0123456789ABCDEF#/*<>[]_+-=';
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === ' ') {
        out += ' ';
      } else if (((i * 37 + Math.floor(phase * 19)) % 5) < 2) {
        out += glyphs[Math.floor(Math.random() * glyphs.length)];
      } else {
        out += ch;
      }
    }
    return out;
  }

  _startStreamScrambleLoop() {
    if (this.streamTimer) {
      clearInterval(this.streamTimer);
      this.streamTimer = null;
    }
    let tick = 0;
    this.streamTimer = setInterval(() => {
      if (!this.enabled || !this.overlay) return;
      tick = (tick + 1) % 10000;
      const phase = (tick % 20) / 20;

      if (this.leftStream) {
        const els = this.leftStream.querySelectorAll('.boot-stream-line');
        els.forEach((el) => {
          const idx = Number(el.getAttribute('data-idx')) || 0;
          const base = this._leftSourceLines[idx % this._leftSourceLines.length] || '';
          el.textContent = this._scrambleLineValue(base, phase + idx * 0.13);
        });
      }
      if (this.rightStream) {
        const els = this.rightStream.querySelectorAll('.boot-stream-line');
        els.forEach((el) => {
          const idx = Number(el.getAttribute('data-idx')) || 0;
          const base = this._rightSourceLines[idx % this._rightSourceLines.length] || '';
          el.textContent = this._scrambleLineValue(base, phase + idx * 0.17);
        });
      }
    }, 110);
  }

  _stopStreamScrambleLoop() {
    if (this.streamTimer) {
      clearInterval(this.streamTimer);
      this.streamTimer = null;
    }
    if (this.leftStream) {
      this.leftStream.querySelectorAll('.boot-stream-line').forEach((el) => {
        const idx = Number(el.getAttribute('data-idx')) || 0;
        el.textContent = this._leftSourceLines[idx % this._leftSourceLines.length] || '';
      });
    }
    if (this.rightStream) {
      this.rightStream.querySelectorAll('.boot-stream-line').forEach((el) => {
        const idx = Number(el.getAttribute('data-idx')) || 0;
        el.textContent = this._rightSourceLines[idx % this._rightSourceLines.length] || '';
      });
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this._stopLoop();
      this._stopStreamScrambleLoop();
      if (this.ctx && this.canvas) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
      const term = this.overlay ? this.overlay.querySelector('.boot-terminal') : null;
      if (term) term.style.transform = '';
    } else if (this.canvas) {
      if (!this.rafId) this._startLoop();
      if (!this.streamTimer) this._startStreamScrambleLoop();
    }
  }

  setProgress(pct) {
    this.progress = Math.max(0, Math.min(100, Number(pct) || 0));
    if (this.enabled) {
      this.triggerGlitchPulse();
    }
  }

  triggerGlitchPulse() {
    if (!this.enabled || !this.overlay) return;
    const term = this.overlay.querySelector('.boot-terminal');
    if (!term) return;
    term.classList.remove('is-glitching');
    void term.offsetWidth;
    term.classList.add('is-glitching');
    setTimeout(() => term.classList.remove('is-glitching'), 190);
  }

  scrambleText(el, finalText, durationMs = 650) {
    if (!el) return;
    if (!this.enabled) {
      el.textContent = finalText;
      return;
    }
    const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*_<>[]';
    const start = performance.now();
    const len = finalText.length;

    const step = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      const lockedCount = Math.floor(t * len);
      let out = '';
      for (let i = 0; i < len; i++) {
        const ch = finalText[i];
        if (ch === ' ' || i < lockedCount) {
          out += ch;
        } else {
          out += glyphs[Math.floor(Math.random() * glyphs.length)];
        }
      }
      el.textContent = out;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = finalText;
      }
    };
    requestAnimationFrame(step);
  }

  _computeAzimuthDegrees(nx, ny = 0.5) {
    const dx = nx - 0.5;
    const dy = 0.5 - ny;
    const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
    return Math.round((deg + 360) % 360);
  }

  _updateAzimuthHud(clientX, clientY, nx, ny = 0.5) {
    if (!this.cursorHud) return;
    const gx = String(Math.round(clientX)).padStart(4, '0');
    const gy = String(Math.round(clientY)).padStart(4, '0');
    const azm = this._computeAzimuthDegrees(nx, ny);
    this.cursorHud.textContent = `TRK // X:${gx} Y:${gy} // AZM:${azm}°`;
  }

  _handleMouseMove(e) {
    if (!this.enabled || !this.overlay) return;
    const rect = this.overlay.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    this.mouse = { x: nx, y: ny, px: e.clientX, py: e.clientY, active: true };

    this._updateAzimuthHud(e.clientX, e.clientY, nx, ny);

    const term = this.overlay.querySelector('.boot-terminal');
    if (term) {
      const rx = (0.5 - ny) * 4.0;
      const ry = (nx - 0.5) * 5.0;
      term.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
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

  _startLoop() {
    if (this.rafId) return;
    const renderFrame = (now) => {
      if (!this.enabled) {
        this.rafId = null;
        return;
      }
      this.time = now * 0.001;
      this._draw();
      this.rafId = requestAnimationFrame(renderFrame);
    };
    this.rafId = requestAnimationFrame(renderFrame);
  }

  _stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _draw() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isDark = document.documentElement.classList.contains('dark');

    ctx.clearRect(0, 0, w, h);

    const accent = isDark ? '#F97316' : '#EA580C';
    const subtleStroke = isDark ? 'rgba(249, 115, 22, 0.22)' : 'rgba(234, 88, 12, 0.48)';
    const gridStroke = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(18, 20, 23, 0.22)';
    const sweepStart = isDark ? 'rgba(249, 115, 22, 0.24)' : 'rgba(234, 88, 12, 0.34)';
    const crosshairStroke = isDark ? 'rgba(249, 115, 22, 0.28)' : 'rgba(234, 88, 12, 0.52)';

    const horizonY = h * 0.62;
    const cols = 22;
    const rows = 12;
    const terrainHeight = h - horizonY;

    ctx.save();
    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      const persp = Math.pow(v, 1.65);
      const yBase = horizonY + persp * terrainHeight;
      const spread = 0.48 + persp * 0.72;

      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const u = c / cols - 0.5;
        const x = w * 0.5 + u * w * spread + (this.mouse.x - 0.5) * 28 * persp;
        const wave =
          Math.sin(u * 9 + this.time * 1.4 + r * 0.55) * 14 * persp +
          Math.cos(u * 15 - this.time * 0.9) * 7 * persp;
        const y = yBase - Math.max(0, wave);
        if (c === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = r % 3 === 0 ? subtleStroke : gridStroke;
      ctx.lineWidth = r % 3 === 0 ? (isDark ? 1.2 : 1.5) : (isDark ? 1 : 1.2);
      ctx.stroke();
    }
    ctx.restore();

    const cx = w * 0.5 + (this.mouse.x - 0.5) * -18;
    const cy = h * 0.48 + (this.mouse.y - 0.5) * -14;
    const maxR = Math.min(w, h) * 0.38;

    ctx.save();
    ctx.translate(cx, cy);

    ctx.save();
    ctx.rotate(this.time * 0.18);
    ctx.beginPath();
    ctx.arc(0, 0, maxR, 0, Math.PI * 2);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = subtleStroke;
    ctx.lineWidth = isDark ? 1.5 : 2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-this.time * 0.32);
    const innerR = maxR * 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.strokeStyle = gridStroke;
    ctx.lineWidth = isDark ? 1 : 1.35;
    ctx.stroke();

    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const tickLen = i % 6 === 0 ? 11 : 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * (innerR - tickLen), Math.sin(ang) * (innerR - tickLen));
      ctx.lineTo(Math.cos(ang) * innerR, Math.sin(ang) * innerR);
      ctx.strokeStyle = i % 6 === 0 ? accent : subtleStroke;
      ctx.lineWidth = i % 6 === 0 ? 1.8 : 1.2;
      ctx.stroke();
    }
    ctx.restore();

    const sweepAngle = this.time * 1.35;
    ctx.save();
    ctx.rotate(sweepAngle);
    const grad = ctx.createLinearGradient(0, 0, maxR, 0);
    grad.addColorStop(0, sweepStart);
    grad.addColorStop(1, 'rgba(249, 115, 22, 0.0)');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR, -0.22, 0.22);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    const barCount = 14;
    const hudX = -w * 0.46;
    const hudY = h * 0.44;
    const audioBoost = this.audio && this.audio.isBgmPlaying ? 1.45 : 0.75;
    for (let b = 0; b < barCount; b++) {
      const mag =
        (0.3 + 0.7 * Math.abs(Math.sin(this.time * 4.2 + b * 0.65))) *
        audioBoost *
        (0.4 + (this.progress / 100) * 0.6);
      const bh = Math.max(4, mag * 22);
      ctx.fillStyle = b % 4 === 0 ? accent : subtleStroke;
      ctx.fillRect(hudX + b * 7, hudY - bh, 4, bh);
    }

    ctx.restore();

    if (this.mouse.active) {
      ctx.save();
      ctx.strokeStyle = crosshairStroke;
      ctx.lineWidth = isDark ? 1 : 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(this.mouse.px, 0);
      ctx.lineTo(this.mouse.px, h);
      ctx.moveTo(0, this.mouse.py);
      ctx.lineTo(w, this.mouse.py);
      ctx.stroke();
      ctx.restore();
    }
  }

  cleanup() {
    this._stopLoop();
    this._stopStreamScrambleLoop();
    window.removeEventListener('resize', this._onResize);
    if (this.overlay) {
      this.overlay.removeEventListener('mousemove', this._onMouseMove);
    }
  }
}
