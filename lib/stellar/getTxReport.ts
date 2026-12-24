import type { TxReport } from "../types";
import { InvalidHashError } from "./errors";

// Placeholder until the RPC lookup is built.
export async function getTxReport(hash: string): Promise<TxReport> {
  if (!/^[0-9a-fA-F]{64}$/.test(hash)) {
    throw new InvalidHashError("Expected 64 hex characters");
  }
  return {
    hash: hash.toLowerCase(),
    network: "testnet",
    status: "unavailable",
    source: "rpc",
    steps: [],
    evidence: [],
  };
}
