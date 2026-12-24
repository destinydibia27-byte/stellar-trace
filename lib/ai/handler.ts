import type { TxReport } from "../types";
import { explainReport, type Complete } from "./explain";
import { InvalidExplanationError } from "./validate";

export interface Deps {
  getReport: (hash: string) => Promise<TxReport>;
  complete?: Complete; // undefined when no API key is configured
}

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function handleExplain(request: Request, { getReport, complete }: Deps): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  const hash = (body as { hash?: unknown } | null)?.hash;
  if (typeof hash !== "string" || !/^[0-9a-fA-F]{64}$/.test(hash)) {
    return fail(400, "Expected a JSON body with a 64-character hex hash.");
  }

  let report: TxReport;
  try {
    report = await getReport(hash);
  } catch {
    return fail(502, "Could not reach Stellar RPC.");
  }

  const canExplain = report.status !== "unavailable" && report.evidence.length > 0;
  if (canExplain && !complete) return fail(503, "AI explanation is not configured.");

  try {
    return Response.json(await explainReport(report, complete ?? (async () => "")));
  } catch (error) {
    if (error instanceof InvalidExplanationError) {
      console.warn("Rejected AI output:", error.message);
      return fail(502, "The AI answer failed the evidence check, so it is not shown.");
    }
    if ((error as { status?: number }).status === 429) {
      return fail(429, "AI rate limit reached. Try again shortly.");
    }
    console.error("AI request failed:", error);
    return fail(503, "AI service is unavailable.");
  }
}
