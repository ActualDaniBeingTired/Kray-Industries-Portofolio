export class ArchitectureDrawer {
  constructor(overlayId, panelId, indexLabelId, contentId, closeBtnId, audioEngine = null) {
    this.overlay = document.getElementById(overlayId);
    this.panel = document.getElementById(panelId);
    this.indexLabel = document.getElementById(indexLabelId);
    this.content = document.getElementById(contentId);
    this.closeBtn = document.getElementById(closeBtnId);
    this.audio = audioEngine;
  }

  init() {
    if (this.overlay) this.overlay.addEventListener('click', () => this.close());
    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => {
        if (this.audio && this.audio.sfxEnabled) this.audio.playClick();
        this.close();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  open(project) {
    if (!project || !this.panel || !this.content) return;
    if (this.indexLabel) {
      this.indexLabel.textContent = `KRAY_SPEC // ${project.id} [${project.domainLabel}]`;
    }

    this.content.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:8px;">
        <div class="font-mono" style="font-size:11px; opacity:0.65;">${project.period}</div>
        <h3 class="font-display" style="margin:0; font-size:1.65rem; font-weight:700;">${project.title}</h3>
        <div style="display:flex; flex-wrap:wrap; gap:6px; padding-top:4px;">
          ${project.stack.map(s => `<span class="font-mono surface-card" style="font-size:11px; padding:2px 8px;">${s}</span>`).join('')}
        </div>
      </div>

      ${project.image ? `
        <div class="project-thumb-frame" style="border:1px solid var(--accent-orange);">
          <img src="${project.image}" alt="${project.title} Slide Preview" />
          <span class="project-thumb-tag">CANVA_DECK_ARCHIVE // PAGE_${Number(project.id) + 5}</span>
        </div>
      ` : ''}

      <div style="display:flex; flex-direction:column; gap:8px;">
        <div class="font-mono font-bold" style="font-size:11px; opacity:0.7;">ENGINEERING_EXECUTION_LOG</div>
        <ul style="margin:0; padding:0; list-style:none; display:flex; flex-direction:column; gap:10px; font-size:0.88rem; line-height:1.55;">
          ${project.details.map(d => `
            <li style="display:flex; gap:10px;">
              <span class="font-mono accent-text">▸</span>
              <span>${d}</span>
            </li>
          `).join('')}
        </ul>
      </div>

      ${project.hasSchema() ? this.renderStarSchema(project.schema) : ''}
      ${project.hasSql() ? this.renderSqlSnippet(project.sqlSample) : ''}
      ${project.links.length ? this.renderLinks(project.links) : ''}
    `;

    this.overlay.classList.add('is-open');
    this.panel.classList.add('is-open');
  }

  renderStarSchema(schema) {
    return `
      <div class="surface-card" style="padding:16px; display:flex; flex-direction:column; gap:12px;">
        <div class="font-mono font-bold accent-text" style="font-size:11px; display:flex; justify-content:space-between;">
          <span>DIMENSIONAL_STAR_SCHEMA // ERD</span>
          <span>OLAP_READY</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px; font-family:var(--font-mono); font-size:11px;">
          <div style="padding:12px; border:2px solid var(--accent-orange); background-color:var(--accent-dim);">
            <div class="font-bold" style="padding-bottom:4px; margin-bottom:6px; border-bottom:1px solid rgba(249,115,22,0.45);">${schema.fact.name}</div>
            <ul style="margin:0; padding-left:16px; opacity:0.9;">
              ${schema.fact.cols.map(c => `<li>${c}</li>`).join('')}
            </ul>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${schema.dims.map(d => `
              <div class="readout-box" style="padding:10px;">
                <div class="font-bold section-divider" style="padding-bottom:3px; margin-bottom:4px;">${d.name}</div>
                <div style="opacity:0.8;">${d.cols.join(', ')}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  renderSqlSnippet(sql) {
    return `
      <div style="display:flex; flex-direction:column; gap:6px;">
        <div class="font-mono font-bold" style="font-size:11px; opacity:0.7;">SAMPLE_WAREHOUSE_QUERY.SQL</div>
        <pre style="margin:0; padding:14px; background:#121417; color:#F5F5F3; font-family:var(--font-mono); font-size:11px; overflow-x:auto; border:1px solid #2B3039;"><code>${sql}</code></pre>
      </div>
    `;
  }

  renderLinks(links) {
    return `
      <div style="display:flex; flex-wrap:wrap; gap:10px; padding-top:6px;">
        ${links.map(l => `
          <a href="${l.url}" target="_blank" rel="noopener noreferrer" class="btn-primary font-mono font-bold" style="padding:10px 16px; font-size:11px;">
            ${l.label}
          </a>
        `).join('')}
      </div>
    `;
  }

  close() {
    if (this.overlay) this.overlay.classList.remove('is-open');
    if (this.panel) this.panel.classList.remove('is-open');
  }
}
