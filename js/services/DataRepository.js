import { Project } from '../models/Project.js';

export class DataRepository {
  constructor(jsonPath = './data/portfolio-data.json') {
    this.jsonPath = jsonPath;
    this.rawData = null;
    this.projects = [];
  }

  async load() {
    const response = await fetch(this.jsonPath);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: Failed to load ${this.jsonPath}`);
    }
    this.rawData = await response.json();
    this.projects = (this.rawData.projects || []).map(item => new Project(item));
    return this.rawData;
  }

  getOperator() {
    return this.rawData?.operator || {};
  }

  getSkillsTable() {
    return this.rawData?.skillsTable || [];
  }

  getPipelineStages() {
    return this.rawData?.pipelineStages || [];
  }

  getProjectsByDomain(domain = 'ALL') {
    return this.projects.filter(p => p.matchesDomain(domain));
  }

  findProjectById(id) {
    return this.projects.find(p => p.id === id) || null;
  }

  getEducation() {
    return this.rawData?.education || [];
  }

  getExperience() {
    return this.rawData?.experience || [];
  }

  getSqlExperience() {
    return this.rawData?.sqlExperience || this.getExperience();
  }
}
