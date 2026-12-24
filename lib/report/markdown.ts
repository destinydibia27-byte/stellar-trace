import type { Claim, Explanation, TxReport } from "../types";

/** On-chain and model strings are untrusted: keep them on one line and inert. */
const safe = (s: string) => s.replace(/\s+/g, " ").replace(/[\\`*_[\]<>#|!~&]/g, "\\$&");

const cites = (ids: string[]) => (ids.length ? ` (cites ${ids.map(safe).join(", ")})` : "");

export function toMarkdown(report: TxReport, explanation?: Explanation): string {
  const lines = ["# Stellar Trace report", "", `- Hash: ${safe(report.hash)}`, `- Network: ${report.network}`];
  if (report.status === "unavailable") {
    return [...lines, "- Status: not available from RPC", ""].join("\n");
  }
  lines.push(
    `- Status: ${report.status}`,
    `- Source: ${report.source === "snapshot" ? "saved RPC snapshot" : "live RPC"}`,
  );
  if (report.ledger !== undefined) lines.push(`- Ledger: ${report.ledger}`);
  if (report.time) lines.push(`- Time: ${safe(report.time)}`);
  if (report.fee) lines.push(`- Fee: ${safe(report.fee)} stroops`);

  if (explanation) {
    const item = (title: string, c: Claim) => `**${title}:** ${safe(c.text)}${cites(c.evidenceIds)}`;
    lines.push("", "## AI explanation", "", item("What happened", explanation.happened));
    lines.push("", item("Likely cause", explanation.likelyCause));
    lines.push("", item("Next check", explanation.nextCheck));
  }

  lines.push("", "## Call trace", "");
  if (report.steps.length === 0) lines.push("No calls recorded.");
  for (const step of report.steps) {
    const failurePoint = step.id === report.failureStepId ? " ← failure point" : "";
    lines.push(
      `${"  ".repeat(step.depth)}- ${safe(step.fn)}(${safe(step.args.map((a) => JSON.stringify(a)).join(", "))}) ` +
        `on ${safe(step.contractId)}: ${step.status}${failurePoint}${cites(step.evidenceIds)}`,
    );
  }

  lines.push("", "## Evidence", "");
  for (const e of report.evidence) lines.push(`- ${safe(e.id)} [${e.kind}]: ${safe(e.text)}`);
  return [...lines, ""].join("\n");
}
