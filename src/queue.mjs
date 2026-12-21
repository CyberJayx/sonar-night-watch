// Triage policy: security first, and only a narrow allowlist is auto-fixable.
// Anything security-sensitive or ambiguous goes to the human list, never to Tirion.
const SEVERITY_RANK = { BLOCKER: 0, CRITICAL: 1, HIGH: 1, MAJOR: 2, MEDIUM: 3, MINOR: 4, LOW: 4, INFO: 5 };
// Rules with mechanical, low-risk fixes. Deliberately conservative.
export const SAFE_FIX_RULES = new Set([
  "javascript:S1481", "typescript:S1481", // unused local variable
  "javascript:S1854", "typescript:S1854", // useless assignment
  "javascript:S1128", "typescript:S1128", // unused import
  "javascript:S3863", "typescript:S3863", // duplicate import
  "javascript:S6606", "typescript:S6606", // prefer nullish coalescing
  "javascript:S6582", "typescript:S6582", // prefer optional chain
  "javascript:S3504", "typescript:S3504"  // var -> let/const
]);
export function triage(issues) {
  const sorted = [...issues].sort((a, b) =>
    (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9) ||
    String(a.key).localeCompare(String(b.key)));
  const queue = [], human = [];
  for (const issue of sorted) {
    if (issue.type === "SECURITY_HOTSPOT" || issue.type === "VULNERABILITY") {
      human.push({ ...issue, reason: "security finding: human review required, never auto-fixed" });
    } else if (SAFE_FIX_RULES.has(issue.rule)) {
      queue.push({ ...issue, reason: "allowlisted mechanical fix" });
    } else {
      human.push({ ...issue, reason: "not on the safe-fix allowlist" });
    }
  }
  return { queue, human };
}
