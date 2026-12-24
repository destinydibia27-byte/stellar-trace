import type { TxReport } from "../../lib/types";

// MOCK DATA: not a real transaction. Never show it as real.
export const mockFailedReport: TxReport = {
  hash: "0".repeat(64),
  network: "testnet",
  status: "failed",
  source: "snapshot",
  steps: [
    {
      id: "step-1",
      depth: 0,
      contractId: "MOCK_CONTRACT",
      fn: "increment",
      args: [],
      status: "failed",
      evidenceIds: ["error-1"],
    },
  ],
  evidence: [
    { id: "error-1", kind: "error", text: "Mock contract error", raw: null },
  ],
  failureStepId: "step-1",
};
