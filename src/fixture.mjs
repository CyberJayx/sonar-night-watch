// Clearly-labelled fixture data for the offline demo/tests ONLY.
// A real night run reads SonarQube; it never uses this.
export const FIXTURE_ISSUES = [
  { key: "FIX-1", rule: "javascript:S1481", severity: "MINOR", type: "CODE_SMELL", message: "Remove the unused local variable 'tmp'.", component: "src/example.mjs", line: 4, effort: "5min", status: "OPEN" },
  { key: "FIX-2", rule: "javascript:S2077", severity: "CRITICAL", type: "VULNERABILITY", message: "Make sure using a dynamically formatted SQL query is safe here.", component: "src/example.mjs", line: 9, effort: "30min", status: "OPEN" },
  { key: "FIX-3", rule: "javascript:S2068", severity: "HIGH", type: "SECURITY_HOTSPOT", message: "Make sure this hard-coded credential is not a real secret.", component: "src/example.mjs", line: 2, effort: null, status: "TO_REVIEW" },
  { key: "FIX-4", rule: "javascript:S3776", severity: "CRITICAL", type: "CODE_SMELL", message: "Refactor this function to reduce its Cognitive Complexity.", component: "src/example.mjs", line: 12, effort: "1h", status: "OPEN" }
];
export const FIXTURE_GATE = { status: "ERROR", conditions: [{ metricKey: "new_vulnerabilities", status: "ERROR", actualValue: "1" }] };
