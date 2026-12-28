import type { TxReport } from "../types";
import { decodeTransaction, type RawTransaction } from "./decode";
import { InvalidHashError, RpcUnreachableError } from "./errors";
import { snapshots } from "./snapshots";

const DEFAULT_RPC = "https://soroban-testnet.stellar.org";

async function fetchTransaction(hash: string): Promise<RawTransaction> {
  try {
    const response = await fetch(process.env.STELLAR_RPC_URL || DEFAULT_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: { hash } }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    if (!body.result) throw new Error(body.error?.message ?? "No result");
    return body.result;
  } catch (cause) {
    throw new RpcUnreachableError("Could not reach Stellar RPC", { cause });
  }
}

/** Live RPC first; a saved snapshot if RPC is down or no longer has the hash. */
export async function getTxReport(hash: string): Promise<TxReport> {
  if (!/^[0-9a-fA-F]{64}$/.test(hash)) {
    throw new InvalidHashError("Expected 64 hex characters");
  }
  const id = hash.toLowerCase();
  const saved = Object.hasOwn(snapshots, id) ? snapshots[id] : undefined;

  let live: RawTransaction | undefined;
  try {
    live = await fetchTransaction(id);
  } catch (error) {
    if (!saved) throw error;
  }

  if (live && live.status !== "NOT_FOUND") return decodeTransaction(id, live, "rpc");
  if (saved) return decodeTransaction(id, saved, "snapshot");
  return { hash: id, network: "testnet", status: "unavailable", source: "rpc", steps: [], evidence: [] };
}
