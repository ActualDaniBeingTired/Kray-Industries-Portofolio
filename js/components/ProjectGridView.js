export class ProjectGridView {
  constructor(gridContainerId, filterBarId, repository, onSelectProject, audioEngine = null) {
    this.gridContainer = document.getElementById(gridContainerId);
    this.filterBar = document.getElementById(filterBarId);
    this.repository = repository;
    this.onSelectProject = onSelectProject;
    this.audio = audioEngine;
    this.activeFilter = 'ALL';
  }

  init() {
    if (this.filterBar) {
      this.filterBar.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('mouseenter', () => {
          if (this.audio) this.audio.playHover();
        });
        btn.addEventListener('click', () => {
          if (this.audio) this.audio.playClick();
          this.setFilter(btn.dataset.filter);
        });
      });
    }
    this.render();
  }

  setFilter(domain) {
    this.activeFilter = domain;
    if (this.filterBar) {
      this.filterBar.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.filter === domain);
      });
    }
    this.render();
  }

  render() {
    if (!this.gridContainer) return;
    const projects = this.repository.getProjectsByDomain(this.activeFilter);

    this.gridContainer.innerHTML = projects.map(p => `
      <article data-project-id="${p.id}" class="surface-card crosshair-box project-card reveal-panel">
        <div class="project-card-body">
          <div style="display:flex; align-items:center; justify-content:space-between; font-family:var(--font-mono); font-size:10px;">
            <span class="readout-box font-bold" style="padding:2px 8px;">${p.id} // ${p.domainLabel}</span>
            <span style="opacity:0.6;">${p.period}</span>
          </div>

          <div class="project-thumb-frame">
            <img src="${p.image}" alt="${p.title}" loading="lazy"
                 onerror="this.style.display='none'; this.parentElement.insertAdjacentHTML('beforeend', '<div style=\'height:100%;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:11px;opacity:0.6;\'>[CANVA_SLIDE_${p.id}]</div>');" />
            <div class="project-thumb-scanline"></div>
            <span class="project-thumb-tag">SLIDE_PREVIEW // ${p.id}</span>
          </div>

          <h3 class="project-title-fixed">${p.title}</h3>

          <p class="project-summary-fixed">${p.summary}</p>

          <div class="project-metrics-row">
            ${p.metrics.map(m => `
              <span class="font-mono" style="font-size:10px; padding:2px 7px; font-weight:600; background-color:var(--accent-dim); border:1px solid rgba(249,115,22,0.45);">
                ${m}
              </span>
            `).join('')}
          </div>
        </div>

        <div class="section-divider-top" style="padding-top:10px; display:flex; align-items:center; justify-content:space-between;">
          <div class="font-mono" style="font-size:10px; opacity:0.65; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:68%;">
            ${p.formatStackSummary()}
          </div>
          <span class="font-mono font-bold accent-text" style="font-size:11px;">INSPECT →</span>
        </div>
      </article>
    `).join('');

    this.gridContainer.querySelectorAll('article[data-project-id]').forEach(card => {
      card.addEventListener('mouseenter', () => {
        if (this.audio) this.audio.playHover();
      });
      card.addEventListener('click', () => {
        if (this.audio) this.audio.playClick();
        if (typeof this.onSelectProject === 'function') {
          this.onSelectProject(card.dataset.projectId);
        }
      });
    });
  }
}
