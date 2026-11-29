import { StarSchemaExplorer } from './StarSchemaExplorer.js';

export class LiveSqlWorkbench {
  constructor(inputId, runBtnId, presetBarId, statusId, tableWrapId, repository, audioEngine = null) {
    this.input = document.getElementById(inputId);
    this.runBtn = document.getElementById(runBtnId);
    this.presetBar = document.getElementById(presetBarId);
    this.statusEl = document.getElementById(statusId);
    this.tableWrap = document.getElementById(tableWrapId);
    this.repo = repository;
    this.audio = audioEngine;
  }

  init() {
    if (!this.input || !this.tableWrap) return;

    const schemaMount = document.getElementById('starSchemaMount');
    if (schemaMount) {
      new StarSchemaExplorer(schemaMount, {
        onSelectQuery: (sql) => {
          if (this.audio) this.audio.playClick();
          this.input.value = sql;
          this.runWithAnimation(this.input.value);
        }
      });
    }

    if (this.presetBar) {
      this.presetBar.querySelectorAll('.sql-preset-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          if (this.audio) this.audio.playClick();
          this.input.value = btn.dataset.sql;
          this.runWithAnimation(this.input.value);
        });
      });
    }

    if (this.runBtn) {
      this.runBtn.addEventListener('click', () => {
        if (this.audio) this.audio.playClick();
        this.runWithAnimation(this.input.value);
      });
    }

    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (this.audio) this.audio.playClick();
        this.runWithAnimation(this.input.value);
      }
    });

    this.execute(this.input.value, false);
  }

  runWithAnimation(rawQuery) {
    this._triggerRunAnimation();
    this.execute(rawQuery, true);
  }

  _triggerRunAnimation() {
    if (this.runBtn) {
      const origLabel = this.runBtn.dataset.origLabel || this.runBtn.textContent.trim();
      this.runBtn.dataset.origLabel = origLabel;
      this.runBtn.classList.remove('is-executing');
      void this.runBtn.offsetWidth;
      this.runBtn.classList.add('is-executing');
      this.runBtn.textContent = 'EXECUTING...';
      clearTimeout(this._btnTimer);
      this._btnTimer = setTimeout(() => {
        if (this.runBtn) {
          this.runBtn.classList.remove('is-executing');
          this.runBtn.textContent = origLabel;
        }
      }, 360);
    }

    if (this.input) {
      this.input.classList.remove('sql-input-flash');
      void this.input.offsetWidth;
      this.input.classList.add('sql-input-flash');
      clearTimeout(this._inputTimer);
      this._inputTimer = setTimeout(() => {
        if (this.input) this.input.classList.remove('sql-input-flash');
      }, 420);
    }

    if (this.tableWrap) {
      this.tableWrap.classList.remove('sql-result-flash');
      void this.tableWrap.offsetWidth;
      this.tableWrap.classList.add('sql-result-flash');
      clearTimeout(this._wrapTimer);
      this._wrapTimer = setTimeout(() => {
        if (this.tableWrap) this.tableWrap.classList.remove('sql-result-flash');
      }, 480);
    }

    if (this.statusEl) {
      this.statusEl.classList.remove('sql-status-pop');
      void this.statusEl.offsetWidth;
      this.statusEl.classList.add('sql-status-pop');
    }
  }

  getTables() {
    const op = this.repo.getOperator();
    return {
      operator: [{
        callsign: op.callsign,
        full_name: op.name,
        university: op.affiliation,
        stream: op.major,
        gpa: 3.77,
        status: op.status
      }],
      skills: this.repo.getSkillsTable(),
      projects: this.repo.projects.map(p => ({
        id: p.id,
        domain: p.domain,
        title: p.title,
        period: p.period,
        primary_metric: p.metrics[0] || '',
        stack: p.stack.slice(0, 3).join(', ')
      })),
      experience: this.repo
        .getSqlExperience()
        .filter(item => item && (item.period || item.organization || item.role))
        .map(item => ({
          period: item.period ?? '',
          organization: item.organization ?? '',
          role: item.role ?? ''
        }))
    };
  }

  execute(rawQuery, animateRows = false) {
    const t0 = performance.now();
    const query = (rawQuery || '').trim().replace(/;+$/, '');
    const tables = this.getTables();

    const match = query.match(/^SELECT\s+(.+?)\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+([a-zA-Z0-9_]+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i);

    if (!match) {
      this.renderError('SYNTAX_ERROR: Supported format -> SELECT <cols|*> FROM <operator|skills|projects|experience> [WHERE col = val] [ORDER BY col] [LIMIT n]');
      return;
    }

    const [, colsPart, tableNameRaw, whereClause, orderCol, orderDir, limitStr] = match;
    const tableName = tableNameRaw.toLowerCase();

    if (!tables[tableName]) {
      this.renderError(`UNKNOWN_TABLE '${tableNameRaw}'. Available tables: operator, skills, projects, experience.`);
      return;
    }

    let rows = [...tables[tableName]];

    if (whereClause) {
      const condMatch = whereClause.match(/^([a-zA-Z0-9_]+)\s*(=|!=|>|<|>=|<=|LIKE)\s*['"]?(.+?)['"]?$/i);
      if (!condMatch) {
        this.renderError(`INVALID_WHERE_CLAUSE '${whereClause}'. Example: WHERE domain = 'DATA_ENG' or WHERE core = TRUE`);
        return;
      }
      const [, col, op, valRaw] = condMatch;
      rows = rows.filter(row => {
        if (!(col in row)) return false;
        const cell = row[col];
        const val = valRaw.toUpperCase() === 'TRUE' ? true : valRaw.toUpperCase() === 'FALSE' ? false : valRaw;
        if (op.toUpperCase() === 'LIKE') {
          const pattern = String(val).replace(/%/g, '').toLowerCase();
          return String(cell).toLowerCase().includes(pattern);
        }
        if (typeof cell === 'number') {
          const numVal = Number(val);
          if (op === '=') return cell === numVal;
          if (op === '!=') return cell !== numVal;
          if (op === '>') return cell > numVal;
          if (op === '<') return cell < numVal;
          if (op === '>=') return cell >= numVal;
          if (op === '<=') return cell <= numVal;
        }
        if (typeof cell === 'boolean') {
          return op === '=' ? cell === Boolean(val) : cell !== Boolean(val);
        }
        const a = String(cell).toLowerCase();
        const b = String(val).toLowerCase();
        return op === '=' ? a === b : a !== b;
      });
    }

    if (orderCol && rows.length && (orderCol in rows[0])) {
      const dir = (orderDir || 'ASC').toUpperCase() === 'DESC' ? -1 : 1;
      rows.sort((a, b) => (a[orderCol] > b[orderCol] ? 1 : a[orderCol] < b[orderCol] ? -1 : 0) * dir);
    }

    if (limitStr) {
      rows = rows.slice(0, Number(limitStr));
    }

    const allCols = rows.length ? Object.keys(rows[0]) : Object.keys(tables[tableName][0] || {});
    const selectedCols = colsPart.trim() === '*'
      ? allCols
      : colsPart.split(',').map(c => c.trim()).filter(c => allCols.includes(c));

    if (!selectedCols.length) {
      this.renderError(`INVALID_COLUMN_LIST '${colsPart}'. Available columns: ${allCols.join(', ')}`);
      return;
    }

    const elapsed = Math.max(0.14, (performance.now() - t0)).toFixed(2);
    if (this.statusEl) {
      this.statusEl.textContent = `[OK // ${rows.length} ROW(S) RETURNED IN ${elapsed} ms]`;
      this.statusEl.style.color = '#22C55E';
    }

    if (!rows.length) {
      this.tableWrap.innerHTML = `<div class="font-mono" style="padding:14px; font-size:11px; opacity:0.75;">0 rows matched query predicate.</div>`;
      return;
    }

    this.tableWrap.innerHTML = `
      <table class="sql-result-table">
        <thead>
          <tr>${selectedCols.map(c => `<th>${c}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows.map((r, idx) => `
            <tr class="${animateRows ? 'sql-row-enter' : ''}" style="${animateRows ? `animation-delay:${Math.min(idx * 28, 280)}ms;` : ''}">
              ${selectedCols.map(c => `<td>${r[c] ?? '—'}</td>`).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  renderError(msg) {
    if (this.statusEl) {
      this.statusEl.textContent = '[QUERY_ABORTED]';
      this.statusEl.style.color = '#EF4444';
    }
    this.tableWrap.innerHTML = `<div class="font-mono sql-row-enter" style="padding:14px; font-size:11px; color:#FCA5A5;">${msg}</div>`;
  }
}
