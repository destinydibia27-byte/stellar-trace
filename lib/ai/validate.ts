import { z } from "zod";
import type { Claim, Explanation, TxReport } from "../types";

const claim = z.strictObject({ text: z.string().trim().min(1).max(800), evidenceIds: z.array(z.string()) });
const explanation = z.strictObject({
  happened: claim,
  likelyCause: claim,
  nextCheck: claim,
  insufficientEvidence: z.boolean(),
});

export class InvalidExplanationError extends Error {}

export const insufficient = (): Explanation => ({
  happened: { text: "There is not enough on-chain evidence to explain this transaction.", evidenceIds: [] },
  likelyCause: { text: "The cause cannot be determined from the available evidence.", evidenceIds: [] },
  nextCheck: { text: "Check the hash and network, or inspect the transaction with another source.", evidenceIds: [] },
  insufficientEvidence: true,
});

const CONTRACT_ID = /\bC[A-Z2-7]{55}\b/g;
const NUMBER = /\d+/g;
const IDENTIFIER = /`([^`]+)`|\b([A-Za-z]+(?:_[A-Za-z0-9]+)+)\b/g;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (haystack: string, word: string) =>
  new RegExp(`(?<![A-Za-z0-9_])${escapeRegex(word)}(?![A-Za-z0-9_])`).test(haystack);
const ungroupDigits = (s: string) => s.replace(/(?<=\d),(?=\d{3})/g, "");

/** Everything the cited evidence says, including the trace steps built from it. */
function citedText(report: TxReport, ids: string[]): string {
  const evidence = report.evidence.filter((e) => ids.includes(e.id));
  const steps = report.steps.filter((s) => s.evidenceIds.some((id) => ids.includes(id)));
  return JSON.stringify([
    evidence.map((e) => [e.text, e.raw]),
    steps.map((s) => [s.contractId, s.fn, s.args]),
  ]);
}

/**
 * Checks that citations exist and that specific values in the text occur in them.
 * It cannot prove that the evidence supports the reasoning.
 */
function checkClaim(name: keyof Explanation, { text, evidenceIds }: Claim, report: TxReport) {
  const fail = (why: string) => {
    throw new InvalidExplanationError(`${name}: ${why}`);
  };
  if (evidenceIds.length === 0) fail("cites no evidence");
  const known = new Set(report.evidence.map((e) => e.id));
  const missing = evidenceIds.find((id) => !known.has(id));
  if (missing !== undefined) fail(`cites missing evidence ID ${missing}`);

  const source = ungroupDigits(citedText(report, evidenceIds));
  const plain = ungroupDigits(text);
  const values: string[] = [...(plain.match(CONTRACT_ID) ?? []), ...(plain.match(NUMBER) ?? [])];
  // nextCheck is advice, so it may name things the evidence does not.
  if (name !== "nextCheck") {
    for (const m of plain.matchAll(IDENTIFIER)) values.push(m[1] ?? m[2]);
    for (const { fn } of report.steps) if (fn.length > 3 && hasWord(plain, fn)) values.push(fn);
  }
  // Digits may sit inside a string such as "#3", so match them on digit boundaries.
  const unsupported = values.find((v) =>
    /^\d+$/.test(v) ? !new RegExp(`(?<!\\d)${v}(?!\\d)`).test(source) : !source.includes(v),
  );
  if (unsupported !== undefined) fail(`"${unsupported}" is not in the cited evidence`);
}

/** Parses model output. Throws InvalidExplanationError rather than returning anything unchecked. */
export function validateExplanation(output: string, report: TxReport): Explanation {
  let json: unknown;
  try {
    json = JSON.parse(output);
  } catch {
    throw new InvalidExplanationError("output is not JSON");
  }
  const parsed = explanation.safeParse(json);
  if (!parsed.success) throw new InvalidExplanationError("output does not match the schema");
  if (parsed.data.insufficientEvidence) return insufficient();
  for (const name of ["happened", "likelyCause", "nextCheck"] as const) {
    checkClaim(name, parsed.data[name], report);
  }
  return parsed.data;
}
