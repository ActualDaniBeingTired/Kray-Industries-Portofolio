export class Project {
  constructor(raw) {
    this.id = raw.id;
    this.domain = raw.domain;
    this.domainLabel = raw.domainLabel;
    this.period = raw.period;
    this.title = raw.title;
    this.image = raw.image || '';
    this.summary = raw.summary;
    this.metrics = raw.metrics || [];
    this.stack = raw.stack || [];
    this.details = raw.details || [];
    this.schema = raw.schema || null;
    this.sqlSample = raw.sqlSample || null;
    this.links = raw.links || [];
  }

  matchesDomain(domainFilter) {
    if (!domainFilter || domainFilter === 'ALL') return true;
    return this.domain === domainFilter;
  }

  hasSchema() {
    return Boolean(this.schema && this.schema.fact);
  }

  hasSql() {
    return Boolean(this.sqlSample);
  }

  formatStackSummary() {
    return this.stack.join(' • ');
  }
}
