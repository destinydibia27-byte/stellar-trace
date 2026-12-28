import {
  Address, Networks, StrKey, TransactionBuilder, scValToNative, xdr,
} from "@stellar/stellar-sdk";
import type { Evidence, Json, TraceStep, TxReport } from "../types";

/** The parts of a raw getTransaction RPC result that the decoder reads. */
export interface RawTransaction {
  status: string;
  ledger?: number;
  createdAt?: string | number;
  envelopeXdr?: string;
  resultXdr?: string;
  resultMetaXdr?: string;
  diagnosticEventsXdr?: string[];
  events?: {
    contractEventsXdr?: string[][];
    diagnosticEventsXdr?: string[];
    transactionEventsXdr?: string[];
  };
}

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");

function toJson(v: unknown): Json {
  if (v === null || v === undefined) return null;
  if (typeof v === "bigint") return v.toString();
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  if (v instanceof Uint8Array) return hex(v);
  if (Array.isArray(v)) return v.map(toJson);
  if (v instanceof Map) return Object.fromEntries([...v].map(([k, x]) => [String(k), toJson(x)]));
  return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, toJson(x)]));
}

function native(value: xdr.ScVal): unknown {
  try {
    return scValToNative(value);
  } catch {
    return { undecodedXdr: value.toXDR("base64") };
  }
}

const show = (v: Json) => (typeof v === "string" ? v : JSON.stringify(v));
const list = (args: Json[]) => args.map((a) => JSON.stringify(a)).join(", ");

function errorLabel(v: Json): string | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return;
  if (v.type === "contract") return `Contract error #${v.code}`;
  if (v.type === "system") {
    return `Host error ${String(v.errorType).replace(/^sce/, "")}: ${String(v.value).replace(/^scec/, "")}`;
  }
}

interface Event {
  contractId: string | null;
  type: string;
  topics: Json[];
  data: Json;
  inSuccessfulContractCall?: boolean;
}

function readEvent(e: xdr.ContractEvent): Event {
  const body = e.body.v0;
  const id = e.contractId as unknown as { value: Uint8Array } | null;
  return {
    contractId: id ? StrKey.encodeContract(Buffer.from(id.value)) : null,
    type: e.type.name,
    topics: body.topics.map((t) => toJson(native(t))),
    data: toJson(native(body.data)),
  };
}

function rootCall(envelopeXdr: string) {
  let tx = TransactionBuilder.fromXDR(envelopeXdr, Networks.TESTNET);
  if ("innerTransaction" in tx) tx = tx.innerTransaction;
  const op = tx.operations[0];
  const maxFee = tx.fee;
  if (op?.type !== "invokeHostFunction" || op.func.type !== "hostFunctionTypeInvokeContract") {
    return { maxFee, operation: op?.type ?? "none" };
  }
  const call = op.func.invokeContract;
  return {
    maxFee,
    operation: op.type as string,
    call: {
      contractId: Address.fromScAddress(call.contractAddress).toString(),
      fn: call.functionName.toString(),
      args: call.args.map((a) => toJson(native(a))),
    },
  };
}

export function decodeTransaction(
  hash: string,
  raw: RawTransaction,
  source: TxReport["source"],
): TxReport {
  const success = raw.status === "SUCCESS";
  const evidence: Evidence[] = [];
  const counts: Record<string, number> = {};
  const add = (kind: Evidence["kind"], text: string, value: unknown) => {
    counts[kind] = (counts[kind] ?? 0) + 1;
    const id = `${kind}-${counts[kind]}`;
    evidence.push({ id, kind, text, raw: toJson(value) });
    return id;
  };

  const steps: TraceStep[] = [];
  const newStep = (depth: number, contractId: string, fn: string, args: Json[]) => {
    const step: TraceStep = {
      id: `step-${steps.length + 1}`,
      depth, contractId, fn, args, status: "unknown", evidenceIds: [],
    };
    steps.push(step);
    return step;
  };

  const root = raw.envelopeXdr ? rootCall(raw.envelopeXdr) : undefined;
  if (root?.call) {
    const { contractId, fn, args } = root.call;
    const step = newStep(0, contractId, fn, args);
    step.evidenceIds.push(
      add("tx", `Invoked ${fn} on contract ${contractId} with arguments [${list(args)}]`, root.call),
    );
  }

  let fee: string | undefined;
  let trapped = false;
  if (raw.resultXdr) {
    const result = xdr.TransactionResult.fromXDR(raw.resultXdr, "base64");
    fee = result.feeCharged.toString();
    const codes: string[] = [result.result.type];
    const operations = "results" in result.result ? result.result.results : [];
    for (const op of operations) {
      if (op.type !== "opInner") codes.push(op.type);
      else if (op.tr.type === "invokeHostFunction") codes.push(op.tr.invokeHostFunctionResult.type);
    }
    trapped = codes.includes("invokeHostFunctionTrapped");
    add("tx", `Transaction ${success ? "succeeded" : "failed"} with result ${codes.join(", ")}`, { codes });
    add("fee", `Fee charged: ${fee} stroops${root ? ` (maximum ${root.maxFee})` : ""}`, {
      feeCharged: fee, maxFee: root?.maxFee ?? null,
    });
  }

  if (raw.resultMetaXdr) {
    const meta = xdr.TransactionMeta.fromXDR(raw.resultMetaXdr, "base64");
    const soroban =
      meta.type === "v3" ? meta.v3.sorobanMeta : meta.type === "v4" ? meta.v4.sorobanMeta : null;
    if (soroban?.ext.type === "v1") {
      const f = soroban.ext.v1;
      const charged = {
        nonRefundable: f.totalNonRefundableResourceFeeCharged.toString(),
        refundable: f.totalRefundableResourceFeeCharged.toString(),
        rent: f.rentFeeCharged.toString(),
      };
      add("fee", `Resource fees in stroops: non-refundable ${charged.nonRefundable}, refundable ${charged.refundable}, of which rent ${charged.rent}`, charged);
    }
    if (success && soroban?.returnValue) {
      const value = toJson(native(soroban.returnValue));
      const id = add("return", `Return value: ${JSON.stringify(value)}`, value);
      steps[0]?.evidenceIds.push(id);
    }
  }

  const stack: TraceStep[] = [];
  const returned = new Set<TraceStep>();
  const errors: TraceStep[] = [];
  let rootSeen = false;

  const diagnostics = raw.diagnosticEventsXdr ?? raw.events?.diagnosticEventsXdr ?? [];
  for (const encoded of diagnostics) {
    const d = xdr.DiagnosticEvent.fromXDR(encoded, "base64");
    const e: Event = { ...readEvent(d.event), inSuccessfulContractCall: d.inSuccessfulContractCall };
    const [name, second, third] = e.topics;
    if (name === "core_metrics") continue;
    const from = e.contractId ? ` from contract ${e.contractId}` : "";

    if (e.type === "diagnostic" && name === "fn_call" && typeof second === "string") {
      const target = StrKey.encodeContract(Buffer.from(second, "hex"));
      const fn = String(third);
      // Several arguments arrive as a vector; one vector argument looks the same.
      const args = e.data === null ? [] : Array.isArray(e.data) ? e.data : [e.data];
      // Frames above the caller never returned, so they failed and were caught.
      while (stack.length && e.contractId && stack[stack.length - 1].contractId !== e.contractId) stack.pop();
      const step = !rootSeen && steps[0] ? steps[0] : newStep(stack.length, target, fn, args);
      rootSeen = true;
      stack.push(step);
      step.evidenceIds.push(
        add("diagnostic", `Call to ${fn} on contract ${target} with arguments [${list(step.args)}]`, e),
      );
    } else if (e.type === "diagnostic" && name === "fn_return") {
      let step = stack.pop();
      while (step && (step.fn !== second || step.contractId !== e.contractId)) step = stack.pop();
      const id = add("diagnostic", `${String(second)} returned ${JSON.stringify(e.data)}${from}`, e);
      if (step) {
        returned.add(step);
        step.evidenceIds.push(id);
      }
    } else if (name === "error" || name === "host_fn_failed") {
      const detail = e.data === null ? "" : `: ${show(e.data)}`;
      const id = add("error", `${errorLabel(second) ?? show(second ?? null)}${from}${detail}`, e);
      const step = [...stack].reverse().find((s) => s.contractId === e.contractId);
      if (step) {
        step.evidenceIds.push(id);
        errors.push(step);
      }
    } else if (!(success && e.type === "contract")) {
      const note = e.type === "contract" ? "Event from a failed transaction (not applied)" : "Diagnostic";
      add("diagnostic", `${note}${from}: topics ${JSON.stringify(e.topics)}, data ${JSON.stringify(e.data)}`, e);
    }
  }

  for (const encoded of success ? (raw.events?.contractEventsXdr ?? []).flat() : []) {
    const e = readEvent(xdr.ContractEvent.fromXDR(encoded, "base64"));
    const id = add("event", `Event ${e.topics.map(show).join(", ")} from contract ${e.contractId}: ${JSON.stringify(e.data)}`, e);
    [...steps].reverse().find((s) => s.contractId === e.contractId)?.evidenceIds.push(id);
  }

  for (const step of steps) {
    if (returned.has(step)) step.status = "ok";
    else if (rootSeen) step.status = "failed";
    else step.status = success ? "ok" : trapped ? "failed" : "unknown";
  }

  return {
    hash,
    network: "testnet",
    status: success ? "success" : "failed",
    source,
    ledger: raw.ledger,
    time: raw.createdAt ? new Date(Number(raw.createdAt) * 1000).toISOString() : undefined,
    fee,
    steps,
    evidence,
    failureStepId: success ? undefined : errors.find((s) => s.status === "failed")?.id,
  };
}
