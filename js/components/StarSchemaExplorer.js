export class StarSchemaExplorer {
  /**
   * @param {HTMLElement} container
   * @param {Object} options - { onSelectQuery?: (sql: string) => void }
   */
  constructor(container, options = {}) {
    if (!container) {
      throw new Error('StarSchemaExplorer: container element is required.');
    }

    this.container = container;
    this.onSelectQuery = typeof options.onSelectQuery === 'function' ? options.onSelectQuery : null;

    // Aligned 1:1 with LiveSqlWorkbench tables & columns so clicking any node or query runs directly in SQL!
    this.schema = {
      fact: {
        id: 'projects',
        label: 'projects (FACT)',
        sqlTable: 'projects',
        badge: 'LIVE FACT · FROM projects',
        description: 'Core portfolio deployments & ETL/ML/3D builds queried by LiveSqlWorkbench.',
        columns: [
          { name: 'id', type: 'TEXT PK', note: 'Project identifier (e.g., 01-pharma-etl)' },
          { name: 'domain', type: 'TEXT FK', note: 'DATA_ENG, ML_RESEARCH, 3D_SIM, etc.' },
          { name: 'title', type: 'TEXT', note: 'Project or system name' },
          { name: 'period', type: 'TEXT', note: 'Timeline / build window' },
          { name: 'primary_metric', type: 'TEXT', note: 'Key benchmark or pipeline outcome' },
          { name: 'stack', type: 'TEXT', note: 'Top stack tools (comma-separated)' }
        ],
        sampleQuery: `SELECT id, domain, title, primary_metric, stack FROM projects;`
      },
      dimensions: [
        {
          id: 'skills',
          label: 'skills (DIM)',
          sqlTable: 'skills',
          joinKey: 'skills.applied_in LIKE projects.title',
          alias: 'sk',
          summary: 'Technical capabilities, proficiency levels, and core engineering flags.',
          columns: [
            { name: 'skill', type: 'TEXT PK', note: 'Language, database, or framework' },
            { name: 'category', type: 'TEXT', note: 'Domain / layer category' },
            { name: 'proficiency', type: 'TEXT', note: 'Skill rating or tier' },
            { name: 'applied_in', type: 'TEXT', note: 'Linked project / system reference' },
            { name: 'core', type: 'BOOL', note: 'TRUE for core Data Engineering stack' }
          ],
          sampleQuery: `SELECT skill, category, proficiency, applied_in FROM skills WHERE core = TRUE;`
        },
        {
          id: 'operator',
          label: 'operator (DIM)',
          sqlTable: 'operator',
          joinKey: 'operator.callsign = projects.owner',
          alias: 'op',
          summary: 'Operator identity, academic stream, GPA, and active deployment status.',
          columns: [
            { name: 'callsign', type: 'TEXT PK', note: 'Operator callsign (DANIBEINGTIRED)' },
            { name: 'full_name', type: 'TEXT', note: 'Daniel Satrio Pamungkas' },
            { name: 'university', type: 'TEXT', note: 'BINUS University' },
            { name: 'stream', type: 'TEXT', note: 'Database Technology / Data Engineering' },
            { name: 'gpa', type: 'NUMBER', note: 'Academic GPA metric' },
            { name: 'status', type: 'TEXT', note: 'Current availability / status' }
          ],
          sampleQuery: `SELECT callsign, full_name, university, stream, gpa, status FROM operator;`
        },
        {
          id: 'experience',
          label: 'experience (DIM)',
          sqlTable: 'experience',
          joinKey: 'experience.period = projects.period',
          alias: 'ex',
          summary: 'Organizational, club (BGDC), and engineering timeline entries.',
          columns: [
            { name: 'period', type: 'TEXT', note: 'Date range or academic period' },
            { name: 'organization', type: 'TEXT', note: 'Organization or club name' },
            { name: 'role', type: 'TEXT', note: 'Role or responsibility' }
          ],
          sampleQuery: `SELECT period, organization, role FROM experience;`
        },
        {
          id: 'projects_de',
          label: 'projects [DATA_ENG]',
          sqlTable: 'projects',
          joinKey: "WHERE domain = 'DATA_ENG'",
          alias: 'pr',
          summary: 'Filtered slice of projects table where domain equals DATA_ENG.',
          columns: [
            { name: 'id', type: 'TEXT PK', note: 'Pipeline / project ID' },
            { name: 'domain', type: 'TEXT', note: "Filtered to 'DATA_ENG'" },
            { name: 'title', type: 'TEXT', note: 'ETL / warehouse project title' },
            { name: 'primary_metric', type: 'TEXT', note: 'Pipeline throughput / benchmark' },
            { name: 'stack', type: 'TEXT', note: 'Data stack summary' }
          ],
          sampleQuery: `SELECT id, domain, title, primary_metric, stack FROM projects WHERE domain = 'DATA_ENG';`
        }
      ]
    };

    this.activeTableId = this.schema.fact.id;
    this.render();
  }

  _getTableById(id) {
    if (id === this.schema.fact.id) return this.schema.fact;
    return this.schema.dimensions.find((d) => d.id === id) || this.schema.fact;
  }

  selectTable(id) {
    this.activeTableId = id;
    this.render();
  }

  _buildConnectorSvg() {
    const activeId = this.activeTableId;
    const factX = 300;
    const factY = 90;
    const leftX = 110;
    const rightX = 490;
    const yPositions = [38, 142];

    const dims = this.schema.dimensions;
    const leftDims = dims.slice(0, 2);
    const rightDims = dims.slice(2, 4);

    const lines = [];
    leftDims.forEach((dim, idx) => {
      const y = yPositions[idx] || 90;
      const isHi = activeId === dim.id;
      lines.push(
        `<line x1="${leftX}" y1="${y}" x2="${factX}" y2="${factY}" class="star-line ${isHi ? 'is-highlighted' : ''}" />`
      );
    });
    rightDims.forEach((dim, idx) => {
      const y = yPositions[idx] || 90;
      const isHi = activeId === dim.id;
      lines.push(
        `<line x1="${rightX}" y1="${y}" x2="${factX}" y2="${factY}" class="star-line ${isHi ? 'is-highlighted' : ''}" />`
      );
    });

    return `
      <svg class="star-connector-svg" viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">
        ${lines.join('')}
        <circle cx="${factX}" cy="${factY}" r="5" class="star-hub-dot" />
      </svg>
    `;
  }

  render() {
    const active = this._getTableById(this.activeTableId);
    const isFactSelected = active.id === this.schema.fact.id;

    const half = Math.ceil(this.schema.dimensions.length / 2);
    const renderDimBtn = (dim) => {
      const selected = this.activeTableId === dim.id;
      return `
        <button
          type="button"
          class="star-node star-node--dim ${selected ? 'is-selected' : ''}"
          data-table-id="${dim.id}"
          aria-pressed="${selected}"
        >
          <span class="star-node__tag">TABLE: ${dim.sqlTable}</span>
          <strong class="star-node__name">${dim.label}</strong>
          <span class="star-node__join">${dim.joinKey}</span>
        </button>
      `;
    };

    const leftDimsHtml = this.schema.dimensions.slice(0, half).map(renderDimBtn).join('');
    const rightDimsHtml = this.schema.dimensions.slice(half).map(renderDimBtn).join('');

    const colNames = active.columns.map((c) => c.name).join(', ');
    const fullSelectAll = `SELECT * FROM ${active.sqlTable};`;

    const columnsRowsHtml = active.columns
      .map(
        (col) => `
          <tr>
            <td><button type="button" class="schema-col-chip" data-col="${col.name}" title="Insert ${col.name} into SELECT"><code>${col.name}</code></button></td>
            <td><span class="schema-type">${col.type}</span></td>
            <td>${col.note}</td>
          </tr>
        `
      )
      .join('');

    this.container.innerHTML = `
      <div class="star-schema">
        <div class="star-schema__header">
          <div>
            <span class="star-schema__eyebrow">LIVE SQL SCHEMA · TABLES: operator, skills, projects, experience</span>
            <h4 class="star-schema__title">Interactive Schema &amp; Query Guide</h4>
          </div>
          <span class="star-schema__hint">Click a table or column to build &amp; run live SQL</span>
        </div>

        <div class="star-map-wrapper">
          ${this._buildConnectorSvg()}
          <div class="star-map" role="group" aria-label="Live SQL Schema Nodes">
            <div class="star-map__dims">${leftDimsHtml}</div>

            <button
              type="button"
              class="star-node star-node--fact ${isFactSelected ? 'is-selected' : ''}"
              data-table-id="${this.schema.fact.id}"
              aria-pressed="${isFactSelected}"
            >
              <span class="star-node__tag">${this.schema.fact.badge}</span>
              <strong class="star-node__name">${this.schema.fact.label}</strong>
              <span class="star-node__join">Queryable via SQL Workbench</span>
            </button>

            <div class="star-map__dims">${rightDimsHtml}</div>
          </div>
        </div>

        <div class="star-inspector">
          <div class="star-inspector__meta">
            <div>
              <strong>Table: <code>${active.sqlTable}</code></strong>
              <p>${active.description || active.summary}</p>
            </div>
            <code class="star-join-pill">${fullSelectAll}</code>
          </div>

          <div class="star-inspector__table-wrap">
            <table class="star-columns-table">
              <thead>
                <tr>
                  <th>Column (click to query)</th>
                  <th>Type / Key</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>${columnsRowsHtml}</tbody>
            </table>
          </div>

          <div class="star-inspector__actions">
            <button type="button" class="star-btn star-btn--primary" data-action="load-sql">
              Run Recommended Query
            </button>
            <button type="button" class="star-btn" data-action="run-select-all">
              SELECT * FROM ${active.sqlTable}
            </button>
            <button type="button" class="star-btn" data-action="copy-cols">
              Copy Columns (${colNames.split(', ').length})
            </button>
            <span class="star-feedback" role="status" aria-live="polite"></span>
          </div>
        </div>
      </div>
    `;

    this._bindEvents(active, colNames, fullSelectAll);
  }

  _bindEvents(activeTable, colNames, fullSelectAll) {
    this.container.querySelectorAll('.star-node[data-table-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-table-id');
        this.selectTable(id);
        const target = this._getTableById(id);
        if (this.onSelectQuery && target.sampleQuery) {
          this.onSelectQuery(target.sampleQuery.trim());
        }
      });
    });

    const feedbackEl = this.container.querySelector('.star-feedback');
    const loadSqlBtn = this.container.querySelector('[data-action="load-sql"]');
    const selectAllBtn = this.container.querySelector('[data-action="run-select-all"]');
    const copyColsBtn = this.container.querySelector('[data-action="copy-cols"]');

    this.container.querySelectorAll('.schema-col-chip[data-col]').forEach((colBtn) => {
      colBtn.addEventListener('click', () => {
        const colName = colBtn.getAttribute('data-col');
        const query = `SELECT ${colName} FROM ${activeTable.sqlTable};`;
        if (this.onSelectQuery) {
          this.onSelectQuery(query);
        }
        if (feedbackEl) {
          feedbackEl.textContent = `Ran: ${query}`;
        }
      });
    });

    if (loadSqlBtn && activeTable.sampleQuery) {
      loadSqlBtn.addEventListener('click', () => {
        const q = activeTable.sampleQuery.trim();
        if (this.onSelectQuery) {
          this.onSelectQuery(q);
        }
        if (feedbackEl) {
          feedbackEl.textContent = `Ran: ${q}`;
        }
      });
    }

    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', () => {
        if (this.onSelectQuery) {
          this.onSelectQuery(fullSelectAll);
        }
        if (feedbackEl) {
          feedbackEl.textContent = `Ran: ${fullSelectAll}`;
        }
      });
    }

    if (copyColsBtn) {
      copyColsBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard?.writeText(colNames);
          if (feedbackEl) feedbackEl.textContent = `Copied columns: ${colNames}`;
        } catch {
          if (feedbackEl) feedbackEl.textContent = colNames;
        }
      });
    }
  }
}
