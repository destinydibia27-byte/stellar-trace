import type { Explanation, TxReport } from "../types";
import { SYSTEM_PROMPT, trimReport, userPrompt } from "./prompt";
import { insufficient, InvalidExplanationError, validateExplanation } from "./validate";

export type Complete = (system: string, user: string) => Promise<string>;

/** One retry: the model is told why its first answer was rejected. */
export async function explainReport(report: TxReport, complete: Complete): Promise<Explanation> {
  if (report.status === "unavailable" || report.evidence.length === 0) return insufficient();
  const seen = trimReport(report);
  const user = userPrompt(seen);
  try {
    return validateExplanation(await complete(SYSTEM_PROMPT, user), seen);
  } catch (error) {
    if (!(error instanceof InvalidExplanationError)) throw error;
    const retry = `${SYSTEM_PROMPT}\nYour previous answer was rejected. Fix this: ${JSON.stringify(error.message)}`;
    return validateExplanation(await complete(retry, user), seen);
  }
}
