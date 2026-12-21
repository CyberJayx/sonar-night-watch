// SonarQube Cloud / Server Web API client. Token comes from env only, never logged.
export class SonarClient {
  constructor({ baseUrl = "https://sonarcloud.io", token = "", organization = "", fetchImpl = fetch } = {}) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.token = token;
    this.organization = organization;
    this.fetch = fetchImpl;
  }
  async get(path, params = {}) {
    const url = new URL(`${this.baseUrl}/api/${path}`);
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    const headers = { Accept: "application/json" };
    if (this.token) headers.Authorization = `Basic ${Buffer.from(`${this.token}:`).toString("base64")}`;
    const res = await this.fetch(url, { headers });
    if (!res.ok) throw new Error(`SonarQube ${path} HTTP ${res.status}`);
    return res.json();
  }
  async issues(projectKey, branch = "main") {
    const data = await this.get("issues/search", {
      componentKeys: projectKey, branch, resolved: "false",
      types: "BUG,VULNERABILITY,CODE_SMELL", ps: 200, p: 1,
      organization: this.organization || undefined
    });
    return (data.issues ?? []).map(normalizeIssue);
  }
  async hotspots(projectKey, branch = "main") {
    const data = await this.get("hotspots/search", {
      projectKey, branch, status: "TO_REVIEW", ps: 200, p: 1,
      organization: this.organization || undefined
    });
    return (data.hotspots ?? []).map((h) => ({
      key: h.key, rule: h.ruleKey, severity: h.vulnerabilityProbability ?? "MEDIUM",
      type: "SECURITY_HOTSPOT", message: h.message, component: h.component,
      line: h.line ?? null, effort: null, status: h.status
    }));
  }
  async qualityGate(projectKey, branch = "main") {
    const data = await this.get("qualitygates/project_status", {
      projectKey, branch, organization: this.organization || undefined
    });
    return data.projectStatus ?? { status: "NONE", conditions: [] };
  }
}
export function normalizeIssue(i) {
  return {
    key: i.key, rule: i.rule, severity: i.severity, type: i.type,
    message: i.message, component: i.component, line: i.line ?? null,
    effort: i.effort ?? null, status: i.status
  };
}
