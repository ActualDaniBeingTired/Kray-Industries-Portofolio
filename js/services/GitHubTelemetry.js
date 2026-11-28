export class GitHubTelemetry {
  constructor(username, containerId) {
    this.username = username;
    this.container = document.getElementById(containerId);
  }

  async load() {
    if (!this.container) return;
    try {
      const res = await fetch(`https://api.github.com/users/${this.username}/repos?sort=pushed&per_page=3`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const repos = await res.json();

      if (!Array.isArray(repos) || !repos.length) {
        this.renderFallback();
        return;
      }

      const latest = repos[0];
      const pushedDate = new Date(latest.pushed_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });

      const badgesHtml = repos.map(r => `
        <a href="${r.html_url}" target="_blank" rel="noopener noreferrer" class="id-github-chip">
          <span class="accent-text">▸</span>
          <span class="id-github-repo-name">${r.name}</span>
          ${r.language ? `<span style="opacity:0.55;">[${r.language}]</span>` : ''}
        </a>
      `).join('');

      this.container.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%;">
          <div style="display:flex; align-items:center; gap:6px;">
            <span class="beacon-dot"></span>
            <span class="accent-text font-bold">LIVE_GITHUB</span>
          </div>
          <span style="opacity:0.65; font-size:9.5px;">SYNCED: ${pushedDate}</span>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:5px; width:100%;">
          ${badgesHtml}
        </div>
      `;

      this.container.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', (e) => e.stopPropagation());
      });
    } catch (_) {
      this.renderFallback();
    }
  }

  renderFallback() {
    if (!this.container) return;
    this.container.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%;">
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="beacon-dot"></span>
          <span class="accent-text font-bold">GITHUB // @${this.username}</span>
        </div>
        <a href="https://github.com/${this.username}" target="_blank" rel="noopener noreferrer"
           style="color:#FB923C; text-decoration:none; font-weight:700; font-size:10px;">
          REPOS ↗
        </a>
      </div>
    `;
    this.container.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', (e) => e.stopPropagation());
    });
  }
}
