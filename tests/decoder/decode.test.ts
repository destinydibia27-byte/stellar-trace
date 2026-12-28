import { afterEach, describe, expect, it, vi } from "vitest";
import { validateExplanation } from "../../lib/ai/validate";
import { InvalidHashError, RpcUnreachableError } from "../../lib/stellar/errors";
import { getTxReport } from "../../lib/stellar/getTxReport";
import { snapshots } from "../../lib/stellar/snapshots";

const OK = "0c5d82c5e34bd2db13514e15f2aa3995c81c3948043dfe338006da218fc2f637";
const LIMIT = "9b3f99864d761de40e1dab1e2c83320653e78409ff9a87c7112221ff34e72615";
const AUTH = "3305fa1fa95178f8792e9a5f2fd72763597437aa0daa484ae755e3b5cdc304b7";
const CONTRACT = "CBIVYXTHZMERWOZJLKUO2PVSIIXL7JTNPWUVH2FK4JXEMYPKC3UILAGF";

const offline = () => vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
const reply = (result: unknown) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ result })));

afterEach(() => vi.unstubAllGlobals());

describe("snapshots", () => {
  it("decodes the success", async () => {
    offline();
    const r = await getTxReport(OK);
    expect(r).toMatchObject({ status: "success", source: "snapshot", ledger: 6424623 });
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0]).toMatchObject({ contractId: CONTRACT, fn: "increment", args: [5], status: "ok" });
    expect(r.failureStepId).toBeUndefined();
    expect(r.evidence.find((e) => e.kind === "return")?.raw).toBe(5);
    expect(r.evidence.find((e) => e.kind === "event")?.text).toContain("incremented");
    expect(r.evidence.some((e) => e.kind === "error")).toBe(false);
  });

  it.each([
    [LIMIT, "increment", "Contract error #1"],
    [AUTH, "reset", "Host error Auth: InvalidAction"],
  ])("marks the failure point", async (hash, fn, label) => {
    offline();
    const r = await getTxReport(hash);
    expect(r.status).toBe("failed");
    expect(r.steps[0]).toMatchObject({ fn, status: "failed" });
    expect(r.failureStepId).toBe("step-1");
    const error = r.evidence.find((e) => e.kind === "error");
    expect(error?.text).toContain(label);
    expect(r.steps[0].evidenceIds).toContain(error?.id);
  });

  it("gives evidence that C's validator accepts", async () => {
    offline();
    const r = await getTxReport(LIMIT);
    const ids = r.steps[0].evidenceIds;
    const claim = { text: `increment on ${CONTRACT} with 1000 returned contract error 1.`, evidenceIds: ids };
    const output = { happened: claim, likelyCause: claim, nextCheck: claim, insufficientEvidence: false };
    expect(() => validateExplanation(JSON.stringify(output), r)).not.toThrow();
  });
});

describe("lookup", () => {
  it("has the same evidence from RPC and snapshot", async () => {
    reply(snapshots[LIMIT]);
    const live = await getTxReport(LIMIT);
    reply({ status: "NOT_FOUND" });
    const saved = await getTxReport(LIMIT);
    expect(live.source).toBe("rpc");
    expect(saved).toEqual({ ...live, source: "snapshot" });
  });

  it("says unavailable for an unknown hash", async () => {
    reply({ status: "NOT_FOUND" });
    expect(await getTxReport("a".repeat(64))).toMatchObject({ status: "unavailable", steps: [], evidence: [] });
  });

  it("throws the documented errors", async () => {
    offline();
    await expect(getTxReport("nope")).rejects.toThrow(InvalidHashError);
    await expect(getTxReport("a".repeat(64))).rejects.toThrow(RpcUnreachableError);
  });
});
