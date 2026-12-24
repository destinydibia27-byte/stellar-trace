export type Json =
  | string | number | boolean | null
  | Json[] | { [key: string]: Json };

export interface Evidence {
  id: string;
  kind: "tx" | "event" | "diagnostic" | "return" | "fee" | "error";
  text: string;
  raw: Json;
}

export interface TraceStep {
  id: string;
  depth: number;
  contractId: string;
  fn: string;
  args: Json[];
  status: "ok" | "failed" | "unknown";
  evidenceIds: string[];
}

export interface TxReport {
  hash: string;
  network: "testnet";
  status: "success" | "failed" | "unavailable";
  source: "rpc" | "snapshot";
  ledger?: number;
  time?: string; // ISO 8601
  fee?: string; // stroops, decimal string
  steps: TraceStep[]; // call order; steps[0] is the root call
  evidence: Evidence[];
  failureStepId?: string; // absent if the data can't establish it
}

export interface Claim {
  text: string;
  evidenceIds: string[];
}

export interface Explanation {
  happened: Claim;
  likelyCause: Claim;
  nextCheck: Claim;
  insufficientEvidence: boolean;
}
