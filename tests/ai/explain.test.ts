import { describe, expect, it, vi } from "vitest";
import { handleExplain } from "../../lib/ai/handler";
import { InvalidExplanationError, validateExplanation } from "../../lib/ai/validate";
import { toMarkdown } from "../../lib/report/markdown";
import type { TxReport } from "../../lib/types";
import { mockFailedReport as report } from "../mocks/txReport";

const claim = (text = "The call to increment failed.", evidenceIds = ["error-1"]) => ({ text, evidenceIds });
const output = (over: object = {}) =>
  JSON.stringify({ happened: claim(), likelyCause: claim(), nextCheck: claim(), insufficientEvidence: false, ...over });
const request = (hash: string) =>
  new Request("http://test/api/explain", { method: "POST", body: JSON.stringify({ hash }) });

describe("validateExplanation", () => {
  it("accepts claims backed by cited evidence", () => {
    expect(validateExplanation(output(), report).happened.evidenceIds).toEqual(["error-1"]);
  });

  it.each([
    ["non-JSON", "not json"],
    ["a missing field", JSON.stringify({ happened: claim() })],
    ["a missing evidence ID", output({ likelyCause: claim("It failed.", ["nope-9"]) })],
    ["no citation", output({ happened: claim("It failed.", []) })],
    ["an invented error code", output({ likelyCause: claim("Contract error #7.") })],
    ["an invented function", output({ happened: claim("`withdraw` failed.") })],
    ["an invented contract", output({ nextCheck: claim(`Inspect C${"A".repeat(55)}.`) })],
  ])("rejects %s", (_, bad) => {
    expect(() => validateExplanation(bad, report)).toThrow(InvalidExplanationError);
  });

  it("replaces model text when evidence is insufficient", () => {
    const result = validateExplanation(output({ insufficientEvidence: true }), report);
    expect(result.likelyCause.evidenceIds).toEqual([]);
    expect(result.likelyCause.text).toContain("cannot be determined");
  });
});

describe("handleExplain", () => {
  const getReport = async () => report;

  it("returns 502 after two rejected answers", async () => {
    const complete = vi.fn(async () => output({ happened: claim("x", ["nope"]) }));
    const response = await handleExplain(request(report.hash), { getReport, complete });
    expect(response.status).toBe(502);
    expect(complete).toHaveBeenCalledTimes(2);
    expect(await response.json()).toHaveProperty("error");
  });

  it("does not call the AI for an unavailable transaction", async () => {
    const complete = vi.fn(async () => output());
    const unavailable: TxReport = { ...report, status: "unavailable", steps: [], evidence: [] };
    const response = await handleExplain(request(report.hash), { getReport: async () => unavailable, complete });
    expect((await response.json()).insufficientEvidence).toBe(true);
    expect(complete).not.toHaveBeenCalled();
  });

  it.each([
    [400, "bad", { getReport }],
    [502, report.hash, { getReport: async () => Promise.reject(new Error("down")) }],
    [503, report.hash, { getReport }],
    [429, report.hash, { getReport, complete: async () => Promise.reject({ status: 429 }) }],
  ])("returns %i", async (status, hash, deps) => {
    expect((await handleExplain(request(hash), deps)).status).toBe(status);
  });
});

describe("toMarkdown", () => {
  it("marks the failure point and neutralises hostile strings", () => {
    const hostile = { ...report, evidence: [{ ...report.evidence[0], text: "<img>\n# [x](y)" }] };
    const markdown = toMarkdown(hostile);
    expect(markdown).toContain("failure point");
    expect(markdown).not.toContain("<img>\n");
    expect(markdown).not.toContain("\n# [x]");
  });

  it("never calls an unavailable transaction failed", () => {
    const markdown = toMarkdown({ ...report, status: "unavailable" });
    expect(markdown).toContain("not available from RPC");
    expect(markdown).not.toMatch(/failed/i);
  });
});
