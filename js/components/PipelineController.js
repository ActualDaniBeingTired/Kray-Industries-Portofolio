export class PipelineController {
  constructor(canvasId, readoutId, simBtnId, stages = [], audioEngine = null) {
    this.canvas = document.getElementById(canvasId);
    this.readout = document.getElementById(readoutId);
    this.simBtn = document.getElementById(simBtnId);
    this.stages = stages;
    this.audio = audioEngine;
    this.activeIndex = 0;
    this.isSimulating = false;
  }

  render() {
    if (!this.canvas || !this.stages.length) return;

    const svgConnector = `
      <svg class="zigzag-svg" viewBox="0 0 1000 288" preserveAspectRatio="none">
        <polyline points="100,88 300,200 500,88 700,200 900,88"
                  fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="2.5" />
        <polyline points="100,88 300,200 500,88 700,200 900,88"
                  fill="none" stroke="#F97316" stroke-width="3" class="pipeline-flow-line" />
        <circle cx="100" cy="88" r="4" fill="#F97316" />
        <circle cx="300" cy="200" r="4" fill="#F97316" />
        <circle cx="500" cy="88" r="4" fill="#F97316" />
        <circle cx="700" cy="200" r="4" fill="#F97316" />
        <circle cx="900" cy="88" r="4" fill="#F97316" />
      </svg>
    `;

    const nodesHtml = this.stages.map((stage, idx) => {
      const posClass = stage.position === 'down' ? 'pos-down' : 'pos-up';
      const isActive = idx === this.activeIndex ? 'is-active' : '';
      return `
        <div class="zigzag-node-slot ${posClass}">
          <button type="button" data-stage-idx="${idx}" class="node-circle-btn ${isActive}" aria-label="${stage.name}">
            <span class="font-mono" style="font-size:10px; opacity:0.75;">0${idx + 1}</span>
            <span class="font-display font-bold" style="font-size:11px; letter-spacing:0.06em;">NODE</span>
          </button>
          <div class="node-label-badge">
            <div class="font-mono font-bold" style="font-size:11px;">${stage.name}</div>
            <div class="font-mono" style="font-size:9px; opacity:0.65;">${stage.tools}</div>
          </div>
        </div>
      `;
    }).join('');

    this.canvas.innerHTML = svgConnector + nodesHtml;

    this.canvas.querySelectorAll('.node-circle-btn').forEach(btn => {
      btn.addEventListener('mouseenter', () => {
        if (this.audio) this.audio.playHover();
      });
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.stageIdx);
        if (this.audio) this.audio.playNodeSelect(idx);
        this.selectStage(idx);
      });
    });

    if (this.simBtn) {
      this.simBtn.addEventListener('click', () => this.runSimulation());
    }

    this.updateReadout();
  }

  runSimulation() {
    if (this.isSimulating) return;
    this.isSimulating = true;
    if (this.simBtn) this.simBtn.textContent = '[ EXECUTING_BATCH_TRACE... ]';

    let step = 0;
    const advance = () => {
      if (this.audio) this.audio.playNodeSelect(step);
      this.selectStage(step);
      step += 1;
      if (step < this.stages.length) {
        setTimeout(advance, 520);
      } else {
        setTimeout(() => {
          this.isSimulating = false;
          if (this.simBtn) this.simBtn.textContent = '[ ▶ EXECUTE BATCH TRACE ]';
        }, 450);
      }
    };
    advance();
  }

  selectStage(index) {
    this.activeIndex = index;
    this.canvas.querySelectorAll('.node-circle-btn').forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === index);
    });
    this.updateReadout();
  }

  updateReadout() {
    if (!this.readout || !this.stages[this.activeIndex]) return;
    const s = this.stages[this.activeIndex];
    this.readout.innerHTML = `
      <div class="reveal-panel" style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px;">
          <span class="font-bold accent-text">${s.header}</span>
          <span class="opacity-65">[ACTIVE_NODE: 0${this.activeIndex + 1}/0${this.stages.length}]</span>
        </div>
        <p class="opacity-85" style="margin:0; line-height:1.58;">${s.summary}</p>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px;">
          <div class="surface-card" style="padding:10px 12px;">
            <div style="font-size:9px; opacity:0.6;">INPUT_FEED</div>
            <div class="font-bold" style="font-size:11px; margin-top:2px;">${s.io.input}</div>
          </div>
          <div class="surface-card" style="padding:10px 12px;">
            <div style="font-size:9px; opacity:0.6;">TRANSFORM_OP</div>
            <div class="font-bold" style="font-size:11px; margin-top:2px;">${s.io.process}</div>
          </div>
          <div class="surface-card" style="padding:10px 12px;">
            <div style="font-size:9px; opacity:0.6;">TARGET_OUTPUT</div>
            <div class="font-bold accent-text" style="font-size:11px; margin-top:2px;">${s.io.output}</div>
          </div>
        </div>
        <ul style="margin:0; padding-left:18px; opacity:0.85; line-height:1.55;">
          ${s.bullets.map(b => `<li>${b}</li>`).join('')}
        </ul>
        <pre style="margin:0; padding:12px 14px; background:#121417; color:#F5F5F3; border:1px solid #2B3039; overflow-x:auto; font-size:11px;"><code>${s.snippet}</code></pre>
      </div>
    `;
  }
}
